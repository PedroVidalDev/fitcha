package services

import (
	"errors"
	"fitcha/internal/models"
	"fitcha/internal/repositories"
	"strings"

	"gorm.io/gorm"
)

type WorkoutFolderService struct {
	db      *gorm.DB
	folders repositories.IWorkoutFolderRepository
}

func NewWorkoutFolderService(db *gorm.DB, folders repositories.IWorkoutFolderRepository) *WorkoutFolderService {
	return &WorkoutFolderService{
		db:      db,
		folders: folders,
	}
}

func (s *WorkoutFolderService) ListByUserID(userID uint) ([]models.WorkoutFolder, error) {
	return s.folders.FindByUserID(userID)
}

func (s *WorkoutFolderService) Create(userID uint, rawName string) (models.WorkoutFolder, error) {
	name, err := normalizeFolderName(rawName)
	if err != nil {
		return models.WorkoutFolder{}, err
	}

	var folder models.WorkoutFolder
	err = s.db.Transaction(func(tx *gorm.DB) error {
		folderRepo := repositories.NewWorkoutFolderRepository(tx)

		count, err := folderRepo.CountByUserID(userID)
		if err != nil {
			return err
		}

		created, err := folderRepo.Create(models.WorkoutFolder{
			UserID:   userID,
			Name:     name,
			Position: int(count),
		})
		if err != nil {
			return err
		}

		folder = created
		return nil
	})
	if err != nil {
		return models.WorkoutFolder{}, err
	}

	return folder, nil
}

func (s *WorkoutFolderService) Update(userID uint, folderID uint, rawName string) (models.WorkoutFolder, error) {
	name, err := normalizeFolderName(rawName)
	if err != nil {
		return models.WorkoutFolder{}, err
	}

	var folder models.WorkoutFolder
	err = s.db.Transaction(func(tx *gorm.DB) error {
		folderRepo := repositories.NewWorkoutFolderRepository(tx)

		current, err := folderRepo.FindByIDAndUserID(folderID, userID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return errors.New("pasta nao encontrada")
			}
			return err
		}

		current.Name = name
		updated, err := folderRepo.Update(current)
		if err != nil {
			return err
		}

		folder = updated
		return nil
	})
	if err != nil {
		return models.WorkoutFolder{}, err
	}

	return folder, nil
}

func (s *WorkoutFolderService) Delete(userID uint, folderID uint) error {
	return s.db.Transaction(func(tx *gorm.DB) error {
		folderRepo := repositories.NewWorkoutFolderRepository(tx)

		current, err := folderRepo.FindByIDAndUserID(folderID, userID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return errors.New("pasta nao encontrada")
			}
			return err
		}

		if err := folderRepo.ClearFolderFromWorkouts(userID, folderID); err != nil {
			return err
		}

		if err := folderRepo.DeleteByIDAndUserID(folderID, userID); err != nil {
			return err
		}

		return folderRepo.ShiftPositionsAfter(userID, current.Position)
	})
}

func normalizeFolderName(rawName string) (string, error) {
	name := strings.TrimSpace(rawName)
	if name == "" {
		return "", errors.New("informe o nome da pasta")
	}
	if len([]rune(name)) > 120 {
		return "", errors.New("nome da pasta muito longo")
	}
	return name, nil
}
