package repositories

import (
	"fitcha/internal/models"
	"strings"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type IPartyRepository interface {
	Create(party models.WorkoutParty, hostMember models.WorkoutPartyMember) (models.WorkoutParty, error)
	FindByID(partyID string) (models.WorkoutParty, error)
	FindByCode(code string) (models.WorkoutParty, error)
	FindActiveByUserID(userID uint) (*models.WorkoutParty, error)
	Update(party models.WorkoutParty) (models.WorkoutParty, error)
	FindMember(partyID string, userID uint) (models.WorkoutPartyMember, error)
	UpsertMember(member models.WorkoutPartyMember) (models.WorkoutPartyMember, error)
	UpdateMember(member models.WorkoutPartyMember) (models.WorkoutPartyMember, error)
	UpdateMembersStatusByPartyID(partyID string, fromStatus string, toStatus string) error
	CreateInvite(invite models.WorkoutPartyInvite) (models.WorkoutPartyInvite, error)
	FindInviteByID(inviteID string) (models.WorkoutPartyInvite, error)
	FindPendingInvite(partyID string, inviteeUserID uint, now time.Time) (*models.WorkoutPartyInvite, error)
	ListPendingInvitesByUserID(userID uint, now time.Time) ([]models.WorkoutPartyInvite, error)
	UpdateInviteStatus(inviteID string, status string) error
	ExpireInvitesByPartyID(partyID string) error
	ExpireStaleParties(now time.Time) ([]string, error)
}

type partyRepository struct {
	db *gorm.DB
}

func NewPartyRepository(db *gorm.DB) IPartyRepository {
	return &partyRepository{db: db}
}

func (r *partyRepository) preloadParty(query *gorm.DB) *gorm.DB {
	return query.
		Preload("HostUser").
		Preload("Members", func(db *gorm.DB) *gorm.DB {
			return db.Order("joined_at asc, id asc")
		}).
		Preload("Members.User")
}

func (r *partyRepository) Create(party models.WorkoutParty, hostMember models.WorkoutPartyMember) (models.WorkoutParty, error) {
	err := r.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Create(&party).Error; err != nil {
			return err
		}
		if err := tx.Create(&hostMember).Error; err != nil {
			return err
		}
		return nil
	})
	if err != nil {
		return models.WorkoutParty{}, err
	}

	return r.FindByID(party.ID)
}

func (r *partyRepository) FindByID(partyID string) (models.WorkoutParty, error) {
	var party models.WorkoutParty
	err := r.preloadParty(r.db).
		Where("id = ?", strings.TrimSpace(partyID)).
		First(&party).
		Error
	if err != nil {
		return models.WorkoutParty{}, err
	}

	return party, nil
}

func (r *partyRepository) FindByCode(code string) (models.WorkoutParty, error) {
	var party models.WorkoutParty
	err := r.preloadParty(r.db).
		Where("UPPER(code) = ?", strings.ToUpper(strings.TrimSpace(code))).
		First(&party).
		Error
	if err != nil {
		return models.WorkoutParty{}, err
	}

	return party, nil
}

func (r *partyRepository) FindActiveByUserID(userID uint) (*models.WorkoutParty, error) {
	var partyID string
	err := r.db.
		Table("tb_workout_party_members AS m").
		Select("m.party_id").
		Joins("JOIN tb_workout_parties AS p ON p.id = m.party_id").
		Where("m.user_id = ?", userID).
		Where("m.status IN ?", []string{models.PartyMemberStatusJoined, models.PartyMemberStatusTraining}).
		Where("p.status IN ?", []string{models.PartyStatusLobby, models.PartyStatusActive}).
		Where("p.expires_at > ?", time.Now().UTC()).
		Order("p.created_at desc").
		Limit(1).
		Take(&partyID).
		Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}

	party, err := r.FindByID(partyID)
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}

	return &party, nil
}

func (r *partyRepository) Update(party models.WorkoutParty) (models.WorkoutParty, error) {
	if err := r.db.Omit("HostUser", "Members", "Invites").Save(&party).Error; err != nil {
		return models.WorkoutParty{}, err
	}

	return r.FindByID(party.ID)
}

func (r *partyRepository) FindMember(partyID string, userID uint) (models.WorkoutPartyMember, error) {
	var member models.WorkoutPartyMember
	err := r.db.
		Preload("User").
		Where("party_id = ? AND user_id = ?", partyID, userID).
		First(&member).
		Error
	if err != nil {
		return models.WorkoutPartyMember{}, err
	}

	return member, nil
}

func (r *partyRepository) UpsertMember(member models.WorkoutPartyMember) (models.WorkoutPartyMember, error) {
	err := r.db.Clauses(clause.OnConflict{
		Columns: []clause.Column{{Name: "party_id"}, {Name: "user_id"}},
		DoUpdates: clause.AssignmentColumns([]string{
			"role",
			"status",
			"joined_at",
			"finished_at",
			"left_at",
			"summary_volume",
			"summary_sets",
			"summary_duration_seconds",
			"updated_at",
		}),
	}).Create(&member).Error
	if err != nil {
		return models.WorkoutPartyMember{}, err
	}

	return r.FindMember(member.PartyID, member.UserID)
}

func (r *partyRepository) UpdateMember(member models.WorkoutPartyMember) (models.WorkoutPartyMember, error) {
	if err := r.db.Omit("User").Save(&member).Error; err != nil {
		return models.WorkoutPartyMember{}, err
	}

	return r.FindMember(member.PartyID, member.UserID)
}

func (r *partyRepository) UpdateMembersStatusByPartyID(partyID string, fromStatus string, toStatus string) error {
	return r.db.Model(&models.WorkoutPartyMember{}).
		Where("party_id = ? AND status = ?", partyID, fromStatus).
		Updates(map[string]any{
			"status":     toStatus,
			"updated_at": time.Now().UTC(),
		}).Error
}

func (r *partyRepository) CreateInvite(invite models.WorkoutPartyInvite) (models.WorkoutPartyInvite, error) {
	if err := r.db.Create(&invite).Error; err != nil {
		return models.WorkoutPartyInvite{}, err
	}

	return r.FindInviteByID(invite.ID)
}

func (r *partyRepository) FindInviteByID(inviteID string) (models.WorkoutPartyInvite, error) {
	var invite models.WorkoutPartyInvite
	err := r.db.
		Preload("Party").
		Preload("Party.HostUser").
		Preload("Party.Members").
		Preload("InviterUser").
		Preload("InviteeUser").
		Where("id = ?", strings.TrimSpace(inviteID)).
		First(&invite).
		Error
	if err != nil {
		return models.WorkoutPartyInvite{}, err
	}

	return invite, nil
}

func (r *partyRepository) FindPendingInvite(partyID string, inviteeUserID uint, now time.Time) (*models.WorkoutPartyInvite, error) {
	var invite models.WorkoutPartyInvite
	err := r.db.
		Where("party_id = ? AND invitee_user_id = ? AND status = ? AND expires_at > ?",
			partyID, inviteeUserID, models.PartyInviteStatusPending, now).
		Order("created_at desc").
		First(&invite).
		Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return nil, nil
		}
		return nil, err
	}

	return &invite, nil
}

func (r *partyRepository) ListPendingInvitesByUserID(userID uint, now time.Time) ([]models.WorkoutPartyInvite, error) {
	var invites []models.WorkoutPartyInvite
	err := r.db.
		Joins("JOIN tb_workout_parties AS p ON p.id = tb_workout_party_invites.party_id").
		Where("tb_workout_party_invites.invitee_user_id = ?", userID).
		Where("tb_workout_party_invites.status = ?", models.PartyInviteStatusPending).
		Where("tb_workout_party_invites.expires_at > ?", now).
		Where("p.status IN ?", []string{models.PartyStatusLobby, models.PartyStatusActive}).
		Where("p.expires_at > ?", now).
		Preload("Party").
		Preload("Party.HostUser").
		Preload("Party.Members").
		Preload("InviterUser").
		Order("tb_workout_party_invites.created_at desc").
		Find(&invites).
		Error
	if err != nil {
		return []models.WorkoutPartyInvite{}, err
	}

	return invites, nil
}

func (r *partyRepository) UpdateInviteStatus(inviteID string, status string) error {
	return r.db.Model(&models.WorkoutPartyInvite{}).
		Where("id = ?", inviteID).
		Updates(map[string]any{
			"status":     status,
			"updated_at": time.Now().UTC(),
		}).Error
}

func (r *partyRepository) ExpireInvitesByPartyID(partyID string) error {
	return r.db.Model(&models.WorkoutPartyInvite{}).
		Where("party_id = ? AND status = ?", partyID, models.PartyInviteStatusPending).
		Updates(map[string]any{
			"status":     models.PartyInviteStatusExpired,
			"updated_at": time.Now().UTC(),
		}).Error
}

func (r *partyRepository) ExpireStaleParties(now time.Time) ([]string, error) {
	var expiredIDs []string
	err := r.db.Transaction(func(tx *gorm.DB) error {
		if err := tx.Model(&models.WorkoutParty{}).
			Where("status IN ? AND expires_at <= ?", []string{models.PartyStatusLobby, models.PartyStatusActive}, now).
			Pluck("id", &expiredIDs).
			Error; err != nil {
			return err
		}

		if len(expiredIDs) == 0 {
			return nil
		}

		if err := tx.Model(&models.WorkoutParty{}).
			Where("id IN ? AND status = ?", expiredIDs, models.PartyStatusLobby).
			Updates(map[string]any{
				"status":     models.PartyStatusCancelled,
				"ended_at":   now,
				"updated_at": now,
			}).Error; err != nil {
			return err
		}

		if err := tx.Model(&models.WorkoutParty{}).
			Where("id IN ? AND status = ?", expiredIDs, models.PartyStatusActive).
			Updates(map[string]any{
				"status":     models.PartyStatusCompleted,
				"ended_at":   now,
				"updated_at": now,
			}).Error; err != nil {
			return err
		}

		if err := tx.Model(&models.WorkoutPartyInvite{}).
			Where("party_id IN ? AND status = ?", expiredIDs, models.PartyInviteStatusPending).
			Updates(map[string]any{
				"status":     models.PartyInviteStatusExpired,
				"updated_at": now,
			}).Error; err != nil {
			return err
		}

		return nil
	})
	if err != nil {
		return nil, err
	}

	return expiredIDs, nil
}
