package repositories

import (
	"fitcha/internal/models"
	"time"

	"gorm.io/gorm"
)

type MachineHistorySummaryData struct {
	MachineID    string
	SessionCount int
	FirstID      string
	RecordID     string
	RecentIDs    []string
}

type HistorySummaryData struct {
	WorkoutDates []string
	Machines     []MachineHistorySummaryData
	EntriesByID  map[string]models.HistoryEntry
}

type IHistoryRepository interface {
	FindByUserID(userID uint) ([]models.HistoryEntry, error)
	FindSummaryDataByUserID(userID uint, maxWorkoutDates int) (HistorySummaryData, error)
	FindPageByUserMachineIDAndUserID(userMachineID string, userID uint, since *time.Time, page int, limit int) ([]models.HistoryEntry, int64, error)
	FindRecordByUserMachineIDAndUserID(userMachineID string, userID uint, metricKind string) (models.HistoryEntry, error)
	CreateMany(entries []models.HistoryEntry) ([]models.HistoryEntry, error)
	DeleteByIDAndUserID(historyID string, userID uint) error
	ReassignAllByUserMachineID(sourceUserMachineID string, targetUserMachineID string) (int64, error)
}

type historyRepository struct {
	db *gorm.DB
}

func NewHistoryRepository(db *gorm.DB) IHistoryRepository {
	return &historyRepository{db: db}
}

func (r *historyRepository) FindByUserID(userID uint) ([]models.HistoryEntry, error) {
	var entries []models.HistoryEntry

	err := r.db.
		Model(&models.HistoryEntry{}).
		Joins("JOIN tb_user_machines ON tb_user_machines.id = tb_history_entries.user_machine_id").
		Where("tb_user_machines.user_id = ?", userID).
		Preload("Sets", func(db *gorm.DB) *gorm.DB {
			return db.Order("position asc")
		}).
		Order("tb_history_entries.performed_at desc").
		Find(&entries).
		Error
	if err != nil {
		return []models.HistoryEntry{}, err
	}

	return entries, nil
}

func (r *historyRepository) FindSummaryDataByUserID(userID uint, maxWorkoutDates int) (HistorySummaryData, error) {
	result := HistorySummaryData{
		WorkoutDates: []string{},
		Machines:     []MachineHistorySummaryData{},
		EntriesByID:  map[string]models.HistoryEntry{},
	}

	if maxWorkoutDates <= 0 {
		maxWorkoutDates = 365
	}

	var rawDates []string
	if err := r.db.Raw(`
		SELECT day_key
		FROM (
			SELECT DISTINCT TO_CHAR(tb_history_entries.performed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day_key
			FROM tb_history_entries
			JOIN tb_user_machines ON tb_user_machines.id = tb_history_entries.user_machine_id
			WHERE tb_user_machines.user_id = ?
			ORDER BY day_key DESC
			LIMIT ?
		) recent_days
		ORDER BY day_key ASC
	`, userID, maxWorkoutDates).Scan(&rawDates).Error; err != nil {
		return result, err
	}
	if rawDates != nil {
		result.WorkoutDates = rawDates
	}

	type countRow struct {
		MachineID    string `gorm:"column:user_machine_id"`
		SessionCount int    `gorm:"column:session_count"`
	}
	var countRows []countRow
	if err := r.db.Raw(`
		SELECT tb_history_entries.user_machine_id, COUNT(*)::int AS session_count
		FROM tb_history_entries
		JOIN tb_user_machines ON tb_user_machines.id = tb_history_entries.user_machine_id
		WHERE tb_user_machines.user_id = ?
		GROUP BY tb_history_entries.user_machine_id
	`, userID).Scan(&countRows).Error; err != nil {
		return result, err
	}

	if len(countRows) == 0 {
		return result, nil
	}

	machineSummaries := make(map[string]*MachineHistorySummaryData, len(countRows))
	for _, row := range countRows {
		machineSummaries[row.MachineID] = &MachineHistorySummaryData{
			MachineID:    row.MachineID,
			SessionCount: row.SessionCount,
			RecentIDs:    []string{},
		}
	}

	type rankedRow struct {
		MachineID string `gorm:"column:user_machine_id"`
		EntryID   string `gorm:"column:id"`
		RnAsc     int    `gorm:"column:rn_asc"`
		RnDesc    int    `gorm:"column:rn_desc"`
	}
	var rankedRows []rankedRow
	if err := r.db.Raw(`
		WITH ranked AS (
			SELECT
				tb_history_entries.user_machine_id,
				tb_history_entries.id,
				ROW_NUMBER() OVER (
					PARTITION BY tb_history_entries.user_machine_id
					ORDER BY tb_history_entries.performed_at ASC, tb_history_entries.id ASC
				) AS rn_asc,
				ROW_NUMBER() OVER (
					PARTITION BY tb_history_entries.user_machine_id
					ORDER BY tb_history_entries.performed_at DESC, tb_history_entries.id DESC
				) AS rn_desc
			FROM tb_history_entries
			JOIN tb_user_machines ON tb_user_machines.id = tb_history_entries.user_machine_id
			WHERE tb_user_machines.user_id = ?
		)
		SELECT user_machine_id, id, rn_asc, rn_desc
		FROM ranked
		WHERE rn_asc = 1 OR rn_desc <= 4
		ORDER BY user_machine_id ASC, rn_desc DESC
	`, userID).Scan(&rankedRows).Error; err != nil {
		return result, err
	}

	candidateIDSet := make(map[string]struct{}, len(rankedRows)+len(countRows))
	for _, row := range rankedRows {
		summary, ok := machineSummaries[row.MachineID]
		if !ok {
			continue
		}
		if row.RnAsc == 1 {
			summary.FirstID = row.EntryID
			candidateIDSet[row.EntryID] = struct{}{}
		}
		if row.RnDesc <= 4 {
			summary.RecentIDs = append(summary.RecentIDs, row.EntryID)
			candidateIDSet[row.EntryID] = struct{}{}
		}
	}

	type recordRow struct {
		MachineID string `gorm:"column:user_machine_id"`
		EntryID   string `gorm:"column:id"`
	}
	var recordRows []recordRow
	if err := r.db.Raw(`
		WITH scored AS (
			SELECT
				he.user_machine_id,
				he.id,
				he.performed_at,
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
			GROUP BY he.user_machine_id, he.id, he.performed_at, cm.id, cm.tracking_type, cm.requires_weight, um.tracking_type, um.requires_weight
		),
		ranked_records AS (
			SELECT
				user_machine_id,
				id,
				ROW_NUMBER() OVER (
					PARTITION BY user_machine_id
					ORDER BY metric_score DESC, max_weight DESC, performed_at DESC, id DESC
				) AS rn
			FROM scored
		)
		SELECT user_machine_id, id
		FROM ranked_records
		WHERE rn = 1
	`, userID).Scan(&recordRows).Error; err != nil {
		return result, err
	}

	for _, row := range recordRows {
		if summary, ok := machineSummaries[row.MachineID]; ok {
			summary.RecordID = row.EntryID
			candidateIDSet[row.EntryID] = struct{}{}
		}
	}

	candidateIDs := make([]string, 0, len(candidateIDSet))
	for id := range candidateIDSet {
		candidateIDs = append(candidateIDs, id)
	}

	if len(candidateIDs) > 0 {
		var entries []models.HistoryEntry
		if err := r.db.
			Where("id IN ?", candidateIDs).
			Preload("Sets", func(db *gorm.DB) *gorm.DB {
				return db.Order("position asc")
			}).
			Find(&entries).Error; err != nil {
			return result, err
		}

		for _, entry := range entries {
			result.EntriesByID[entry.ID] = entry
		}
	}

	for _, row := range countRows {
		if summary, ok := machineSummaries[row.MachineID]; ok {
			result.Machines = append(result.Machines, *summary)
		}
	}

	return result, nil
}

func (r *historyRepository) FindPageByUserMachineIDAndUserID(userMachineID string, userID uint, since *time.Time, page int, limit int) ([]models.HistoryEntry, int64, error) {
	query := r.db.
		Model(&models.HistoryEntry{}).
		Joins("JOIN tb_user_machines ON tb_user_machines.id = tb_history_entries.user_machine_id").
		Where("tb_history_entries.user_machine_id = ?", userMachineID).
		Where("tb_user_machines.user_id = ?", userID)

	if since != nil {
		query = query.Where("tb_history_entries.performed_at >= ?", *since)
	}

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return []models.HistoryEntry{}, 0, err
	}

	var entries []models.HistoryEntry
	if err := query.
		Select("tb_history_entries.*").
		Preload("Sets", func(db *gorm.DB) *gorm.DB {
			return db.Order("position asc")
		}).
		Order("tb_history_entries.performed_at desc, tb_history_entries.id desc").
		Offset((page - 1) * limit).
		Limit(limit).
		Find(&entries).
		Error; err != nil {
		return []models.HistoryEntry{}, 0, err
	}

	return entries, total, nil
}

func (r *historyRepository) FindRecordByUserMachineIDAndUserID(userMachineID string, userID uint, metricKind string) (models.HistoryEntry, error) {
	metricExpression := "COALESCE(SUM(CASE WHEN tb_history_sets.reps > 0 THEN tb_history_sets.weight * tb_history_sets.reps ELSE tb_history_sets.weight END), 0)"
	if metricKind == "duration" {
		metricExpression = "COALESCE(SUM(tb_history_sets.duration_seconds), 0)"
	} else if metricKind == "reps" {
		metricExpression = "COALESCE(SUM(tb_history_sets.reps), 0)"
	}

	type recordCandidate struct {
		ID string
	}
	var candidate recordCandidate
	err := r.db.
		Table("tb_history_entries").
		Select("tb_history_entries.id").
		Joins("JOIN tb_user_machines ON tb_user_machines.id = tb_history_entries.user_machine_id").
		Joins("LEFT JOIN tb_history_sets ON tb_history_sets.history_entry_id = tb_history_entries.id").
		Where("tb_history_entries.user_machine_id = ?", userMachineID).
		Where("tb_user_machines.user_id = ?", userID).
		Group("tb_history_entries.id, tb_history_entries.performed_at").
		Order(metricExpression + " desc").
		Order("COALESCE(MAX(tb_history_sets.weight), 0) desc").
		Order("tb_history_entries.performed_at desc").
		Limit(1).
		Take(&candidate).
		Error
	if err != nil {
		return models.HistoryEntry{}, err
	}

	var entry models.HistoryEntry
	if err := r.db.
		Where("id = ?", candidate.ID).
		Preload("Sets", func(db *gorm.DB) *gorm.DB {
			return db.Order("position asc")
		}).
		First(&entry).
		Error; err != nil {
		return models.HistoryEntry{}, err
	}

	return entry, nil
}

func (r *historyRepository) CreateMany(entries []models.HistoryEntry) ([]models.HistoryEntry, error) {
	if len(entries) == 0 {
		return []models.HistoryEntry{}, nil
	}

	headers := make([]models.HistoryEntry, 0, len(entries))
	sets := make([]models.HistorySet, 0)
	ids := make([]string, 0, len(entries))

	for _, entry := range entries {
		headers = append(headers, models.HistoryEntry{
			ID:            entry.ID,
			UserMachineID: entry.UserMachineID,
			PerformedAt:   entry.PerformedAt,
		})
		ids = append(ids, entry.ID)

		for _, set := range entry.Sets {
			sets = append(sets, set)
		}
	}

	if err := r.db.Create(&headers).Error; err != nil {
		return []models.HistoryEntry{}, err
	}

	if len(sets) > 0 {
		if err := r.db.Create(&sets).Error; err != nil {
			return []models.HistoryEntry{}, err
		}
	}

	return r.FindByIDs(ids)
}

func (r *historyRepository) DeleteByIDAndUserID(historyID string, userID uint) error {
	result := r.db.Exec(`
		DELETE FROM tb_history_entries
		WHERE id = ?
		  AND EXISTS (
			SELECT 1
			FROM tb_user_machines
			WHERE tb_user_machines.id = tb_history_entries.user_machine_id
			  AND tb_user_machines.user_id = ?
		  )
	`, historyID, userID)
	if result.Error != nil {
		return result.Error
	}

	if result.RowsAffected == 0 {
		return gorm.ErrRecordNotFound
	}

	return nil
}

func (r *historyRepository) ReassignAllByUserMachineID(sourceUserMachineID string, targetUserMachineID string) (int64, error) {
	result := r.db.Model(&models.HistoryEntry{}).
		Where("user_machine_id = ?", sourceUserMachineID).
		Update("user_machine_id", targetUserMachineID)
	if result.Error != nil {
		return 0, result.Error
	}

	return result.RowsAffected, nil
}

func (r *historyRepository) FindByIDs(ids []string) ([]models.HistoryEntry, error) {
	if len(ids) == 0 {
		return []models.HistoryEntry{}, nil
	}

	var entries []models.HistoryEntry

	if err := r.db.
		Where("id IN ?", ids).
		Preload("Sets", func(db *gorm.DB) *gorm.DB {
			return db.Order("position asc")
		}).
		Find(&entries).
		Error; err != nil {
		return []models.HistoryEntry{}, err
	}

	byID := make(map[string]models.HistoryEntry, len(entries))
	for _, entry := range entries {
		byID[entry.ID] = entry
	}

	orderedEntries := make([]models.HistoryEntry, 0, len(ids))
	for _, id := range ids {
		entry, exists := byID[id]
		if !exists {
			continue
		}

		orderedEntries = append(orderedEntries, entry)
	}

	return orderedEntries, nil
}
