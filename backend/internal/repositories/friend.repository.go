package repositories

import (
	"fitcha/internal/models"
	"strings"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type FriendListRow struct {
	UserID        uint       `gorm:"column:friend_id"`
	Name          string     `gorm:"column:name"`
	Avatar        string     `gorm:"column:avatar"`
	FriendsSince  time.Time  `gorm:"column:friends_since"`
	LastWorkoutAt *time.Time `gorm:"column:last_workout_at"`
}

type FriendMachineHighlightRow struct {
	UserMachineID   string              `gorm:"column:user_machine_id"`
	Name            string              `gorm:"column:name"`
	CategoryKey     string              `gorm:"column:category_key"`
	TrackingType    string              `gorm:"column:tracking_type"`
	RequiresWeight  bool                `gorm:"column:requires_weight"`
	SessionCount    int                 `gorm:"column:session_count"`
	MetricKind      string              `gorm:"column:metric_kind"`
	BestEntryID     string              `gorm:"column:best_entry_id"`
	BestMetricValue float64             `gorm:"column:best_metric_value"`
	BestMaxWeight   float64             `gorm:"column:best_max_weight"`
	BestSets        []models.HistorySet `gorm:"-"`
	LastPerformedAt time.Time           `gorm:"column:last_performed_at"`
}

type FriendMachineRecordRow struct {
	UserMachineID   string              `gorm:"column:user_machine_id"`
	SessionCount    int                 `gorm:"column:session_count"`
	MetricKind      string              `gorm:"column:metric_kind"`
	BestEntryID     string              `gorm:"column:best_entry_id"`
	BestMetricValue float64             `gorm:"column:best_metric_value"`
	BestMaxWeight   float64             `gorm:"column:best_max_weight"`
	BestSets        []models.HistorySet `gorm:"-"`
	LastPerformedAt *time.Time          `gorm:"column:last_performed_at"`
}

type MachineLeaderboardRow struct {
	CatalogMachineID string    `gorm:"column:catalog_machine_id"`
	Rank             int       `gorm:"column:rank"`
	UserID           uint      `gorm:"column:user_id"`
	Name             string    `gorm:"column:name"`
	Avatar           string    `gorm:"column:avatar"`
	MetricKind       string    `gorm:"column:metric_kind"`
	MetricValue      float64   `gorm:"column:metric_value"`
	MaxWeight        float64   `gorm:"column:max_weight"`
	AchievedAt       time.Time `gorm:"column:achieved_at"`
}

type IFriendRepository interface {
	ListByUserID(userID uint, query string, page int, limit int) ([]FriendListRow, int64, error)
	CountByUserID(userID uint) (int64, error)
	AreFriends(userID uint, friendID uint) (bool, *time.Time, error)
	AddMutual(userID uint, friendID uint) error
	RemoveMutual(userID uint, friendID uint) error
	FindTopMachinesByUserID(userID uint, limit int) ([]FriendMachineHighlightRow, error)
	FindMachineRecordsByUserMachineIDs(userID uint, userMachineIDs []string) (map[string]FriendMachineRecordRow, error)
	FindLeaderboardsByCatalogMachineIDs(userID uint, catalogMachineIDs []string) ([]MachineLeaderboardRow, error)
}

type friendRepository struct {
	db *gorm.DB
}

func NewFriendRepository(db *gorm.DB) IFriendRepository {
	return &friendRepository{db: db}
}

func (r *friendRepository) ListByUserID(userID uint, query string, page int, limit int) ([]FriendListRow, int64, error) {
	trimmedQuery := strings.TrimSpace(query)
	likePattern := "%" + strings.ToLower(trimmedQuery) + "%"

	countSQL := `
		SELECT COUNT(*)
		FROM tb_user_friends uf
		JOIN tb_users u ON u.id = uf.friend_id AND u.deleted_at IS NULL
		WHERE uf.user_id = ?
	`
	countArgs := []any{userID}
	if trimmedQuery != "" {
		countSQL += ` AND LOWER(u.name) LIKE ?`
		countArgs = append(countArgs, likePattern)
	}

	var total int64
	if err := r.db.Raw(countSQL, countArgs...).Scan(&total).Error; err != nil {
		return []FriendListRow{}, 0, err
	}
	if total == 0 {
		return []FriendListRow{}, 0, nil
	}

	listSQL := `
		SELECT
			uf.friend_id,
			u.name,
			COALESCE(u.avatar, '') AS avatar,
			uf.created_at AS friends_since,
			(
				SELECT MAX(he.performed_at)
				FROM tb_history_entries he
				JOIN tb_user_machines um ON um.id = he.user_machine_id
				WHERE um.user_id = uf.friend_id
			) AS last_workout_at
		FROM tb_user_friends uf
		JOIN tb_users u ON u.id = uf.friend_id AND u.deleted_at IS NULL
		WHERE uf.user_id = ?
	`
	listArgs := []any{userID}
	if trimmedQuery != "" {
		listSQL += ` AND LOWER(u.name) LIKE ?`
		listArgs = append(listArgs, likePattern)
	}
	listSQL += `
		ORDER BY uf.created_at DESC, LOWER(u.name) ASC, uf.friend_id ASC
		OFFSET ? LIMIT ?
	`
	listArgs = append(listArgs, (page-1)*limit, limit)

	var rows []FriendListRow
	if err := r.db.Raw(listSQL, listArgs...).Scan(&rows).Error; err != nil {
		return []FriendListRow{}, 0, err
	}

	return rows, total, nil
}

func (r *friendRepository) CountByUserID(userID uint) (int64, error) {
	var total int64
	err := r.db.Raw(`
		SELECT COUNT(*)
		FROM tb_user_friends uf
		JOIN tb_users u ON u.id = uf.friend_id AND u.deleted_at IS NULL
		WHERE uf.user_id = ?
	`, userID).Scan(&total).Error
	if err != nil {
		return 0, err
	}

	return total, nil
}

func (r *friendRepository) AreFriends(userID uint, friendID uint) (bool, *time.Time, error) {
	var record models.UserFriend
	err := r.db.
		Where("user_id = ? AND friend_id = ?", userID, friendID).
		First(&record).
		Error
	if err != nil {
		if err == gorm.ErrRecordNotFound {
			return false, nil, nil
		}
		return false, nil, err
	}

	createdAt := record.CreatedAt
	return true, &createdAt, nil
}

func (r *friendRepository) AddMutual(userID uint, friendID uint) error {
	now := time.Now().UTC()
	pairs := []models.UserFriend{
		{UserID: userID, FriendID: friendID, CreatedAt: now},
		{UserID: friendID, FriendID: userID, CreatedAt: now},
	}

	return r.db.Transaction(func(tx *gorm.DB) error {
		return tx.Clauses(clause.OnConflict{
			Columns:   []clause.Column{{Name: "user_id"}, {Name: "friend_id"}},
			DoNothing: true,
		}).Create(&pairs).Error
	})
}

func (r *friendRepository) RemoveMutual(userID uint, friendID uint) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		return tx.Where(
			"(user_id = ? AND friend_id = ?) OR (user_id = ? AND friend_id = ?)",
			userID, friendID, friendID, userID,
		).Delete(&models.UserFriend{}).Error
	})
}

func (r *friendRepository) FindTopMachinesByUserID(userID uint, limit int) ([]FriendMachineHighlightRow, error) {
	if limit <= 0 {
		limit = 5
	}

	var rows []FriendMachineHighlightRow
	err := r.db.Raw(`
		WITH entry_scores AS (
			SELECT
				um.id AS user_machine_id,
				COALESCE(NULLIF(cm.name, ''), um.name) AS name,
				COALESCE(NULLIF(cm.category_key, ''), um.category_key) AS category_key,
				COALESCE(NULLIF(cm.tracking_type, ''), NULLIF(um.tracking_type, ''), 'sets') AS tracking_type,
				CASE WHEN cm.id IS NOT NULL THEN cm.requires_weight ELSE um.requires_weight END AS requires_weight,
				he.id AS entry_id,
				he.performed_at,
				CASE
					WHEN COALESCE(NULLIF(cm.tracking_type, ''), NULLIF(um.tracking_type, ''), 'sets') = 'duration' THEN 'duration'
					WHEN NOT (CASE WHEN cm.id IS NOT NULL THEN cm.requires_weight ELSE um.requires_weight END) THEN 'reps'
					ELSE 'weight'
				END AS metric_kind,
				CASE
					WHEN COALESCE(NULLIF(cm.tracking_type, ''), NULLIF(um.tracking_type, ''), 'sets') = 'duration'
						THEN COALESCE(SUM(hs.duration_seconds), 0)::double precision
					WHEN NOT (CASE WHEN cm.id IS NOT NULL THEN cm.requires_weight ELSE um.requires_weight END)
						THEN COALESCE(SUM(hs.reps), 0)::double precision
					ELSE COALESCE(SUM(CASE WHEN hs.reps > 0 THEN hs.weight * hs.reps ELSE hs.weight END), 0)::double precision
				END AS metric_score,
				COALESCE(MAX(hs.weight), 0)::double precision AS max_weight
			FROM tb_history_entries he
			JOIN tb_user_machines um ON um.id = he.user_machine_id
			LEFT JOIN tb_machines cm ON cm.id = um.machine_id
			LEFT JOIN tb_history_sets hs ON hs.history_entry_id = he.id
			WHERE um.user_id = ?
			GROUP BY
				um.id,
				cm.id,
				cm.name,
				cm.category_key,
				cm.tracking_type,
				cm.requires_weight,
				um.name,
				um.category_key,
				um.tracking_type,
				um.requires_weight,
				he.id,
				he.performed_at
		),
		machine_stats AS (
			SELECT
				user_machine_id,
				COUNT(*)::int AS session_count,
				MAX(performed_at) AS last_performed_at
			FROM entry_scores
			GROUP BY user_machine_id
		),
		best_per_machine AS (
			SELECT
				user_machine_id,
				name,
				category_key,
				tracking_type,
				requires_weight,
				metric_kind,
				entry_id AS best_entry_id,
				metric_score AS best_metric_value,
				max_weight AS best_max_weight,
				ROW_NUMBER() OVER (
					PARTITION BY user_machine_id
					ORDER BY metric_score DESC, max_weight DESC, performed_at DESC, entry_id DESC
				) AS rn
			FROM entry_scores
		)
		SELECT
			b.user_machine_id,
			b.name,
			b.category_key,
			b.tracking_type,
			b.requires_weight,
			s.session_count,
			b.metric_kind,
			b.best_entry_id,
			b.best_metric_value,
			b.best_max_weight,
			s.last_performed_at
		FROM best_per_machine b
		JOIN machine_stats s ON s.user_machine_id = b.user_machine_id
		WHERE b.rn = 1
		ORDER BY s.session_count DESC, s.last_performed_at DESC, b.best_metric_value DESC
		LIMIT ?
	`, userID, limit).Scan(&rows).Error
	if err != nil {
		return []FriendMachineHighlightRow{}, err
	}

	if err := r.attachBestSetsToHighlights(rows); err != nil {
		return []FriendMachineHighlightRow{}, err
	}

	return rows, nil
}

func (r *friendRepository) attachBestSetsToHighlights(rows []FriendMachineHighlightRow) error {
	entryIDs := make([]string, 0, len(rows))
	for _, row := range rows {
		if strings.TrimSpace(row.BestEntryID) != "" {
			entryIDs = append(entryIDs, row.BestEntryID)
		}
	}

	if len(entryIDs) == 0 {
		return nil
	}

	var sets []models.HistorySet
	if err := r.db.
		Where("history_entry_id IN ?", entryIDs).
		Order("history_entry_id asc, position asc, id asc").
		Find(&sets).
		Error; err != nil {
		return err
	}

	setsByEntryID := make(map[string][]models.HistorySet, len(entryIDs))
	for _, set := range sets {
		setsByEntryID[set.HistoryEntryID] = append(setsByEntryID[set.HistoryEntryID], set)
	}

	for index := range rows {
		rows[index].BestSets = setsByEntryID[rows[index].BestEntryID]
	}

	return nil
}

func (r *friendRepository) FindMachineRecordsByUserMachineIDs(userID uint, userMachineIDs []string) (map[string]FriendMachineRecordRow, error) {
	result := make(map[string]FriendMachineRecordRow, len(userMachineIDs))
	if len(userMachineIDs) == 0 {
		return result, nil
	}

	var rows []FriendMachineRecordRow
	err := r.db.Raw(`
		WITH entry_scores AS (
			SELECT
				um.id AS user_machine_id,
				he.id AS entry_id,
				he.performed_at,
				CASE
					WHEN COALESCE(NULLIF(cm.tracking_type, ''), NULLIF(um.tracking_type, ''), 'sets') = 'duration' THEN 'duration'
					WHEN NOT (CASE WHEN cm.id IS NOT NULL THEN cm.requires_weight ELSE um.requires_weight END) THEN 'reps'
					ELSE 'weight'
				END AS metric_kind,
				CASE
					WHEN COALESCE(NULLIF(cm.tracking_type, ''), NULLIF(um.tracking_type, ''), 'sets') = 'duration'
						THEN COALESCE(SUM(hs.duration_seconds), 0)::double precision
					WHEN NOT (CASE WHEN cm.id IS NOT NULL THEN cm.requires_weight ELSE um.requires_weight END)
						THEN COALESCE(SUM(hs.reps), 0)::double precision
					ELSE COALESCE(SUM(CASE WHEN hs.reps > 0 THEN hs.weight * hs.reps ELSE hs.weight END), 0)::double precision
				END AS metric_score,
				COALESCE(MAX(hs.weight), 0)::double precision AS max_weight
			FROM tb_history_entries he
			JOIN tb_user_machines um ON um.id = he.user_machine_id
			LEFT JOIN tb_machines cm ON cm.id = um.machine_id
			LEFT JOIN tb_history_sets hs ON hs.history_entry_id = he.id
			WHERE um.user_id = ? AND um.id IN ?
			GROUP BY
				um.id,
				cm.id,
				cm.tracking_type,
				cm.requires_weight,
				um.tracking_type,
				um.requires_weight,
				he.id,
				he.performed_at
		),
		machine_stats AS (
			SELECT
				user_machine_id,
				COUNT(*)::int AS session_count,
				MAX(performed_at) AS last_performed_at
			FROM entry_scores
			GROUP BY user_machine_id
		),
		best_per_machine AS (
			SELECT
				user_machine_id,
				metric_kind,
				entry_id AS best_entry_id,
				metric_score AS best_metric_value,
				max_weight AS best_max_weight,
				ROW_NUMBER() OVER (
					PARTITION BY user_machine_id
					ORDER BY metric_score DESC, max_weight DESC, performed_at DESC, entry_id DESC
				) AS rn
			FROM entry_scores
		)
		SELECT
			b.user_machine_id,
			s.session_count,
			b.metric_kind,
			b.best_entry_id,
			b.best_metric_value,
			b.best_max_weight,
			s.last_performed_at
		FROM best_per_machine b
		JOIN machine_stats s ON s.user_machine_id = b.user_machine_id
		WHERE b.rn = 1
	`, userID, userMachineIDs).Scan(&rows).Error
	if err != nil {
		return result, err
	}

	entryIDs := make([]string, 0, len(rows))
	for _, row := range rows {
		if strings.TrimSpace(row.BestEntryID) != "" {
			entryIDs = append(entryIDs, row.BestEntryID)
		}
	}

	setsByEntryID := make(map[string][]models.HistorySet, len(entryIDs))
	if len(entryIDs) > 0 {
		var sets []models.HistorySet
		if err := r.db.
			Where("history_entry_id IN ?", entryIDs).
			Order("history_entry_id asc, position asc, id asc").
			Find(&sets).
			Error; err != nil {
			return result, err
		}

		for _, set := range sets {
			setsByEntryID[set.HistoryEntryID] = append(setsByEntryID[set.HistoryEntryID], set)
		}
	}

	for _, row := range rows {
		row.BestSets = setsByEntryID[row.BestEntryID]
		result[row.UserMachineID] = row
	}

	return result, nil
}

func (r *friendRepository) FindLeaderboardsByCatalogMachineIDs(userID uint, catalogMachineIDs []string) ([]MachineLeaderboardRow, error) {
	if len(catalogMachineIDs) == 0 {
		return []MachineLeaderboardRow{}, nil
	}

	var rows []MachineLeaderboardRow
	err := r.db.Raw(`
		WITH participants AS (
			SELECT u.id, u.name, COALESCE(u.avatar, '') AS avatar
			FROM tb_users u
			WHERE u.id = ? AND u.deleted_at IS NULL
			UNION
			SELECT u.id, u.name, COALESCE(u.avatar, '') AS avatar
			FROM tb_user_friends uf
			JOIN tb_users u ON u.id = uf.friend_id AND u.deleted_at IS NULL
			WHERE uf.user_id = ?
		),
		entry_scores AS (
			SELECT
				um.machine_id AS catalog_machine_id,
				p.id AS user_id,
				p.name,
				p.avatar,
				he.id AS entry_id,
				he.performed_at,
				CASE
					WHEN COALESCE(NULLIF(cm.tracking_type, ''), NULLIF(um.tracking_type, ''), 'sets') = 'duration' THEN 'duration'
					WHEN NOT (CASE WHEN cm.id IS NOT NULL THEN cm.requires_weight ELSE um.requires_weight END) THEN 'reps'
					ELSE 'weight'
				END AS metric_kind,
				CASE
					WHEN COALESCE(NULLIF(cm.tracking_type, ''), NULLIF(um.tracking_type, ''), 'sets') = 'duration'
						THEN COALESCE(SUM(hs.duration_seconds), 0)::double precision
					WHEN NOT (CASE WHEN cm.id IS NOT NULL THEN cm.requires_weight ELSE um.requires_weight END)
						THEN COALESCE(SUM(hs.reps), 0)::double precision
					ELSE COALESCE(SUM(CASE WHEN hs.reps > 0 THEN hs.weight * hs.reps ELSE hs.weight END), 0)::double precision
				END AS metric_value,
				COALESCE(MAX(hs.weight), 0)::double precision AS max_weight
			FROM participants p
			JOIN tb_user_machines um ON um.user_id = p.id
			JOIN tb_machines cm ON cm.id = um.machine_id
			JOIN tb_history_entries he ON he.user_machine_id = um.id
			LEFT JOIN tb_history_sets hs ON hs.history_entry_id = he.id
			WHERE um.machine_id IN ?
			GROUP BY
				um.machine_id,
				p.id,
				p.name,
				p.avatar,
				he.id,
				he.performed_at,
				cm.id,
				cm.tracking_type,
				cm.requires_weight,
				um.tracking_type,
				um.requires_weight
		),
		user_best AS (
			SELECT
				catalog_machine_id,
				user_id,
				name,
				avatar,
				metric_kind,
				metric_value,
				max_weight,
				performed_at AS achieved_at,
				ROW_NUMBER() OVER (
					PARTITION BY catalog_machine_id, user_id
					ORDER BY metric_value DESC, max_weight DESC, performed_at DESC, entry_id DESC
				) AS user_rn
			FROM entry_scores
			WHERE metric_value > 0
		),
		qualified_best AS (
			SELECT *
			FROM user_best
			WHERE user_rn = 1
		),
		machines_with_friends AS (
			SELECT DISTINCT catalog_machine_id
			FROM qualified_best
			WHERE user_id <> ?
		),
		ranked AS (
			SELECT
				qb.catalog_machine_id,
				ROW_NUMBER() OVER (
					PARTITION BY qb.catalog_machine_id
					ORDER BY qb.metric_value DESC, qb.max_weight DESC, qb.achieved_at DESC, qb.user_id ASC
				)::int AS rank,
				qb.user_id,
				qb.name,
				qb.avatar,
				qb.metric_kind,
				qb.metric_value,
				qb.max_weight,
				qb.achieved_at
			FROM qualified_best qb
			JOIN machines_with_friends mwf ON mwf.catalog_machine_id = qb.catalog_machine_id
		)
		SELECT
			catalog_machine_id,
			rank,
			user_id,
			name,
			avatar,
			metric_kind,
			metric_value,
			max_weight,
			achieved_at
		FROM ranked
		WHERE rank <= 3
		ORDER BY catalog_machine_id ASC, rank ASC
	`, userID, userID, catalogMachineIDs, userID).Scan(&rows).Error
	if err != nil {
		return []MachineLeaderboardRow{}, err
	}

	return rows, nil
}
