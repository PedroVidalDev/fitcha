package models

import (
	"database/sql/driver"
	"encoding/json"
	"errors"
	"time"
)

const (
	PartyStatusLobby     = "lobby"
	PartyStatusActive    = "active"
	PartyStatusCompleted = "completed"
	PartyStatusCancelled = "cancelled"

	PartyRoleHost   = "host"
	PartyRoleMember = "member"

	PartyMemberStatusJoined   = "joined"
	PartyMemberStatusTraining = "training"
	PartyMemberStatusFinished = "finished"
	PartyMemberStatusLeft     = "left"

	PartyInviteStatusPending  = "pending"
	PartyInviteStatusAccepted = "accepted"
	PartyInviteStatusDeclined = "declined"
	PartyInviteStatusExpired  = "expired"
)

type PartyExerciseSnapshot struct {
	ExerciseKey       string   `json:"exerciseKey"`
	Position          int      `json:"position"`
	HostUserMachineID string   `json:"hostUserMachineId"`
	CatalogMachineID  string   `json:"catalogMachineId,omitempty"`
	Name              string   `json:"name"`
	Description       string   `json:"description,omitempty"`
	Instructions      []string `json:"instructions,omitempty"`
	Photo             string   `json:"photo,omitempty"`
	Images            []string `json:"images,omitempty"`
	CategoryKey       string   `json:"categoryKey"`
	SubstitutionGroup string   `json:"substitutionGroup,omitempty"`
	TrackingType      string   `json:"trackingType"`
	RequiresWeight    bool     `json:"requiresWeight"`
}

type PartyExerciseList []PartyExerciseSnapshot

func (l PartyExerciseList) Value() (driver.Value, error) {
	if len(l) == 0 {
		return "[]", nil
	}

	raw, err := json.Marshal(l)
	if err != nil {
		return nil, err
	}

	return string(raw), nil
}

func (l *PartyExerciseList) Scan(value any) error {
	if value == nil {
		*l = PartyExerciseList{}
		return nil
	}

	var raw []byte
	switch typed := value.(type) {
	case []byte:
		raw = typed
	case string:
		raw = []byte(typed)
	default:
		return errors.New("tipo invalido para exercises_snapshot")
	}

	if len(raw) == 0 {
		*l = PartyExerciseList{}
		return nil
	}

	var parsed []PartyExerciseSnapshot
	if err := json.Unmarshal(raw, &parsed); err != nil {
		return err
	}

	*l = parsed
	return nil
}

type WorkoutParty struct {
	ID                string               `gorm:"primaryKey;size:16" json:"id"`
	Code              string               `gorm:"size:8;not null;uniqueIndex" json:"code"`
	HostUserID        uint                 `gorm:"not null;index" json:"hostUserId"`
	HostWorkoutID     *uint                `json:"hostWorkoutId,omitempty"`
	WorkoutTitle      string               `gorm:"size:120;not null;default:''" json:"workoutTitle"`
	ExercisesSnapshot PartyExerciseList    `gorm:"type:jsonb;not null;default:'[]'" json:"exercises"`
	Status            string               `gorm:"size:20;not null;default:'lobby'" json:"status"`
	MaxMembers        int                  `gorm:"not null;default:6" json:"maxMembers"`
	StartedAt         *time.Time           `json:"startedAt,omitempty"`
	EndedAt           *time.Time           `json:"endedAt,omitempty"`
	ExpiresAt         time.Time            `gorm:"not null" json:"expiresAt"`
	CreatedAt         time.Time            `json:"createdAt"`
	UpdatedAt         time.Time            `json:"updatedAt"`
	HostUser          User                 `gorm:"foreignKey:HostUserID;references:ID;constraint:OnDelete:CASCADE;" json:"-"`
	Members           []WorkoutPartyMember `gorm:"foreignKey:PartyID;references:ID" json:"members,omitempty"`
	Invites           []WorkoutPartyInvite `gorm:"foreignKey:PartyID;references:ID" json:"invites,omitempty"`
}

func (WorkoutParty) TableName() string {
	return "tb_workout_parties"
}

func (p WorkoutParty) IsOpen() bool {
	return p.Status == PartyStatusLobby || p.Status == PartyStatusActive
}

type WorkoutPartyMember struct {
	ID                     uint       `gorm:"primaryKey" json:"id"`
	PartyID                string     `gorm:"size:16;not null;uniqueIndex:idx_tb_workout_party_members_party_user,priority:1" json:"partyId"`
	UserID                 uint       `gorm:"not null;uniqueIndex:idx_tb_workout_party_members_party_user,priority:2;index:idx_tb_workout_party_members_user_status,priority:1" json:"userId"`
	Role                   string     `gorm:"size:16;not null;default:'member'" json:"role"`
	Status                 string     `gorm:"size:20;not null;default:'joined';index:idx_tb_workout_party_members_user_status,priority:2" json:"status"`
	SummaryVolume          float64    `gorm:"not null;default:0" json:"summaryVolume"`
	SummarySets            int        `gorm:"not null;default:0" json:"summarySets"`
	SummaryDurationSeconds int        `gorm:"not null;default:0" json:"summaryDurationSeconds"`
	JoinedAt               time.Time  `gorm:"not null" json:"joinedAt"`
	FinishedAt             *time.Time `json:"finishedAt,omitempty"`
	LeftAt                 *time.Time `json:"leftAt,omitempty"`
	CreatedAt              time.Time  `json:"createdAt"`
	UpdatedAt              time.Time  `json:"updatedAt"`
	User                   User       `gorm:"foreignKey:UserID;references:ID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (WorkoutPartyMember) TableName() string {
	return "tb_workout_party_members"
}

type WorkoutPartyInvite struct {
	ID            string       `gorm:"primaryKey;size:16" json:"id"`
	PartyID       string       `gorm:"size:16;not null;index:idx_tb_workout_party_invites_party_invitee,priority:1" json:"partyId"`
	InviterUserID uint         `gorm:"not null" json:"inviterUserId"`
	InviteeUserID uint         `gorm:"not null;index:idx_tb_workout_party_invites_invitee_status,priority:1;index:idx_tb_workout_party_invites_party_invitee,priority:2" json:"inviteeUserId"`
	Status        string       `gorm:"size:20;not null;default:'pending';index:idx_tb_workout_party_invites_invitee_status,priority:2" json:"status"`
	ExpiresAt     time.Time    `gorm:"not null;index:idx_tb_workout_party_invites_invitee_status,priority:3" json:"expiresAt"`
	CreatedAt     time.Time    `json:"createdAt"`
	UpdatedAt     time.Time    `json:"updatedAt"`
	Party         WorkoutParty `gorm:"foreignKey:PartyID;references:ID;constraint:OnDelete:CASCADE;" json:"-"`
	InviterUser   User         `gorm:"foreignKey:InviterUserID;references:ID;constraint:OnDelete:CASCADE;" json:"-"`
	InviteeUser   User         `gorm:"foreignKey:InviteeUserID;references:ID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (WorkoutPartyInvite) TableName() string {
	return "tb_workout_party_invites"
}
