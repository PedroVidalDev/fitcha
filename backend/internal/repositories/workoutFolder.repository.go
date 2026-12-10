package repositories

import (
	"fitcha/internal/models"
	"strings"

	"gorm.io/gorm"
)

type IWorkoutFolderRepository interface {
	FindByUserID(userID uint) ([]models.WorkoutFolder, error)
	FindByIDAndUserID(folderID uint, userID uint) (models.WorkoutFolder, error)
	FindChildIDsByParentAndUserID(parentFolderID uint, userID uint) ([]uint, error)
	FindByNameAndParentAndUserID(name string, parentFolderID *uint, userID uint) (models.WorkoutFolder, error)
	CountByUserIDAndParent(userID uint, parentFolderID *uint) (int64, error)
	HasChildren(userID uint, folderID uint) (bool, error)
	Create(folder models.WorkoutFolder) (models.WorkoutFolder, error)
	Update(folder models.WorkoutFolder) (models.WorkoutFolder, error)
	DeleteByIDsAndUserID(folderIDs []uint, userID uint) error
	ReassignWorkoutsFolders(userID uint, oldFolderIDs []uint, newFolderID *uint) error
	ShiftPositionsAfter(userID uint, parentFolderID *uint, position int) error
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

func (r *workoutFolderRepository) FindChildIDsByParentAndUserID(parentFolderID uint, userID uint) ([]uint, error) {
	var childIDs []uint

	err := r.db.Model(&models.WorkoutFolder{}).
		Where("user_id = ? AND parent_folder_id = ?", userID, parentFolderID).
		Pluck("id", &childIDs).
		Error
	if err != nil {
		return nil, err
	}

	return childIDs, nil
}

func (r *workoutFolderRepository) FindByNameAndParentAndUserID(
	name string,
	parentFolderID *uint,
	userID uint,
) (models.WorkoutFolder, error) {
	var folder models.WorkoutFolder

	query := r.db.Where("user_id = ? AND LOWER(TRIM(name)) = ?", userID, strings.ToLower(strings.TrimSpace(name)))
	if parentFolderID == nil {
		query = query.Where("parent_folder_id IS NULL")
	} else {
		query = query.Where("parent_folder_id = ?", *parentFolderID)
	}

	err := query.
		Order("position asc, id asc").
		First(&folder).
		Error
	if err != nil {
		return models.WorkoutFolder{}, err
	}

	return folder, nil
}

func (r *workoutFolderRepository) CountByUserIDAndParent(userID uint, parentFolderID *uint) (int64, error) {
	var count int64

	query := r.db.Model(&models.WorkoutFolder{}).Where("user_id = ?", userID)
	if parentFolderID == nil {
		query = query.Where("parent_folder_id IS NULL")
	} else {
		query = query.Where("parent_folder_id = ?", *parentFolderID)
	}

	if err := query.Count(&count).Error; err != nil {
		return 0, err
	}

	return count, nil
}

func (r *workoutFolderRepository) HasChildren(userID uint, folderID uint) (bool, error) {
	var count int64

	if err := r.db.Model(&models.WorkoutFolder{}).
		Where("user_id = ? AND parent_folder_id = ?", userID, folderID).
		Count(&count).
		Error; err != nil {
		return false, err
	}

	return count > 0, nil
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

func (r *workoutFolderRepository) ReassignWorkoutsFolders(userID uint, oldFolderIDs []uint, newFolderID *uint) error {
	if len(oldFolderIDs) == 0 {
		return nil
	}

	var target any
	if newFolderID != nil {
		target = *newFolderID
	}

	return r.db.Model(&models.Workout{}).
		Where("user_id = ? AND folder_id IN ?", userID, oldFolderIDs).
		Update("folder_id", target).
		Error
}

func (r *workoutFolderRepository) DeleteByIDsAndUserID(folderIDs []uint, userID uint) error {
	if len(folderIDs) == 0 {
		return nil
	}

	return r.db.Where("user_id = ? AND id IN ?", userID, folderIDs).Delete(&models.WorkoutFolder{}).Error
}

func (r *workoutFolderRepository) ShiftPositionsAfter(userID uint, parentFolderID *uint, position int) error {
	query := r.db.Model(&models.WorkoutFolder{}).
		Where("user_id = ? AND position > ?", userID, position)

	if parentFolderID == nil {
		query = query.Where("parent_folder_id IS NULL")
	} else {
		query = query.Where("parent_folder_id = ?", *parentFolderID)
	}

	return query.
		Update("position", gorm.Expr("position - 1")).
		Error
}
