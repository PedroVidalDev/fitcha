package repositories

import (
	"errors"
	"fitcha/internal/models"
	"time"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type IProgressAnalysisRepository interface {
	Create(analysis models.ProgressAnalysis) (models.ProgressAnalysis, error)
	FindByIDAndUserID(analysisID string, userID uint) (models.ProgressAnalysis, error)
	FindLatestByUserID(userID uint) (*models.ProgressAnalysis, error)
	FindLatestFreeByUserID(userID uint) (*models.ProgressAnalysis, error)
	FindPageByUserID(userID uint, page int, limit int) ([]models.ProgressAnalysis, int64, error)
	LockUserForQuotaCheck(userID uint) (models.User, error)
	CountDistinctWorkoutDaysSince(userID uint, since time.Time) (int, error)
}

type progressAnalysisRepository struct {
	db *gorm.DB
}

func NewProgressAnalysisRepository(db *gorm.DB) IProgressAnalysisRepository {
	return &progressAnalysisRepository{db: db}
}

func (r *progressAnalysisRepository) Create(analysis models.ProgressAnalysis) (models.ProgressAnalysis, error) {
	if err := r.db.Create(&analysis).Error; err != nil {
		return models.ProgressAnalysis{}, err
	}

	return analysis, nil
}

func (r *progressAnalysisRepository) FindByIDAndUserID(analysisID string, userID uint) (models.ProgressAnalysis, error) {
	var analysis models.ProgressAnalysis
	err := r.db.
		Where("id = ? AND user_id = ?", analysisID, userID).
		First(&analysis).
		Error
	if err != nil {
		return models.ProgressAnalysis{}, err
	}

	return analysis, nil
}

func (r *progressAnalysisRepository) FindLatestByUserID(userID uint) (*models.ProgressAnalysis, error) {
	var analysis models.ProgressAnalysis
	err := r.db.
		Where("user_id = ?", userID).
		Order("created_at desc, id desc").
		First(&analysis).
		Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}

	return &analysis, nil
}

func (r *progressAnalysisRepository) FindLatestFreeByUserID(userID uint) (*models.ProgressAnalysis, error) {
	var analysis models.ProgressAnalysis
	err := r.db.
		Where("user_id = ? AND used_free_quota = ?", userID, true).
		Order("created_at desc, id desc").
		First(&analysis).
		Error
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, nil
		}
		return nil, err
	}

	return &analysis, nil
}

func (r *progressAnalysisRepository) FindPageByUserID(userID uint, page int, limit int) ([]models.ProgressAnalysis, int64, error) {
	query := r.db.
		Model(&models.ProgressAnalysis{}).
		Where("user_id = ?", userID)

	var total int64
	if err := query.Count(&total).Error; err != nil {
		return []models.ProgressAnalysis{}, 0, err
	}

	var analyses []models.ProgressAnalysis
	if err := query.
		Order("created_at desc, id desc").
		Offset((page - 1) * limit).
		Limit(limit).
		Find(&analyses).
		Error; err != nil {
		return []models.ProgressAnalysis{}, 0, err
	}

	return analyses, total, nil
}

func (r *progressAnalysisRepository) LockUserForQuotaCheck(userID uint) (models.User, error) {
	var user models.User
	err := r.db.
		Clauses(clause.Locking{Strength: "UPDATE"}).
		Where("id = ?", userID).
		First(&user).
		Error
	if err != nil {
		return models.User{}, err
	}

	return user, nil
}

func (r *progressAnalysisRepository) CountDistinctWorkoutDaysSince(userID uint, since time.Time) (int, error) {
	var count int64
	err := r.db.Raw(`
		SELECT COUNT(DISTINCT TO_CHAR(he.performed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD'))
		FROM tb_history_entries he
		JOIN tb_user_machines um ON um.id = he.user_machine_id
		WHERE um.user_id = ?
		  AND he.performed_at >= ?
	`, userID, since).Scan(&count).Error
	if err != nil {
		return 0, err
	}

	return int(count), nil
}
