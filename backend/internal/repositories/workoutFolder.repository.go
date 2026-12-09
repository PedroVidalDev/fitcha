package repositories

import (
	"fitcha/internal/models"
	"strings"

	"gorm.io/gorm"
)

type IWorkoutFolderRepository interface {
	FindByUserID(userID uint) ([]models.WorkoutFolder, error)
	FindByIDAndUserID(folderID uint, userID uint) (models.WorkoutFolder, error)
	FindByNameAndUserID(name string, userID uint) (models.WorkoutFolder, error)
	CountByUserID(userID uint) (int64, error)
	Create(folder models.WorkoutFolder) (models.WorkoutFolder, error)
	Update(folder models.WorkoutFolder) (models.WorkoutFolder, error)
	DeleteByIDAndUserID(folderID uint, userID uint) error
	ClearFolderFromWorkouts(userID uint, folderID uint) error
	ShiftPositionsAfter(userID uint, position int) error
}

type workoutFolderRepository struct {
	db *gorm.DB
}

func NewWorkoutFolderRepository(db *gorm.DB) IWorkoutFolderRepository {
	return &workoutFolderRepository{db: db}
}

func (r *workoutFolderRepository) FindByUserID(userID uint) ([]models.WorkoutFolder, error) {
	var folders []models.WorkoutFolder

	err := r.db.
		Where("user_id = ?", userID).
		Order("position asc, created_at asc, id asc").
		Find(&folders).
		Error
	if err != nil {
		return []models.WorkoutFolder{}, err
	}

	return folders, nil
}

func (r *workoutFolderRepository) FindByIDAndUserID(folderID uint, userID uint) (models.WorkoutFolder, error) {
	var folder models.WorkoutFolder

	err := r.db.
		Where("id = ? AND user_id = ?", folderID, userID).
		First(&folder).
		Error
	if err != nil {
		return models.WorkoutFolder{}, err
	}

	return folder, nil
}

func (r *workoutFolderRepository) FindByNameAndUserID(name string, userID uint) (models.WorkoutFolder, error) {
	var folder models.WorkoutFolder

	err := r.db.
		Where("user_id = ? AND LOWER(TRIM(name)) = ?", userID, strings.ToLower(strings.TrimSpace(name))).
		Order("position asc, id asc").
		First(&folder).
		Error
	if err != nil {
		return models.WorkoutFolder{}, err
	}

	return folder, nil
}

func (r *workoutFolderRepository) CountByUserID(userID uint) (int64, error) {
	var count int64

	if err := r.db.Model(&models.WorkoutFolder{}).Where("user_id = ?", userID).Count(&count).Error; err != nil {
		return 0, err
	}

	return count, nil
}

func (r *workoutFolderRepository) Create(folder models.WorkoutFolder) (models.WorkoutFolder, error) {
	if err := r.db.Create(&folder).Error; err != nil {
		return models.WorkoutFolder{}, err
	}

	return folder, nil
}

func (r *workoutFolderRepository) Update(folder models.WorkoutFolder) (models.WorkoutFolder, error) {
	if err := r.db.Save(&folder).Error; err != nil {
		return models.WorkoutFolder{}, err
	}

	return folder, nil
}

func (r *workoutFolderRepository) ClearFolderFromWorkouts(userID uint, folderID uint) error {
	return r.db.Model(&models.Workout{}).
		Where("user_id = ? AND folder_id = ?", userID, folderID).
		Update("folder_id", nil).
		Error
}

func (r *workoutFolderRepository) DeleteByIDAndUserID(folderID uint, userID uint) error {
	return r.db.Where("id = ? AND user_id = ?", folderID, userID).Delete(&models.WorkoutFolder{}).Error
}

func (r *workoutFolderRepository) ShiftPositionsAfter(userID uint, position int) error {
	return r.db.Model(&models.WorkoutFolder{}).
		Where("user_id = ? AND position > ?", userID, position).
		Update("position", gorm.Expr("position - 1")).
		Error
}
