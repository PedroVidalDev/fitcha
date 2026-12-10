package services

import (
	"errors"
	"fitcha/internal/models"
	"fitcha/internal/repositories"
	"strings"

	"gorm.io/gorm"
)

type CreateWorkoutFolderInput struct {
	Name           string
	ParentFolderID *uint
}

type UpdateWorkoutFolderInput struct {
	Name              *string
	ParentFolderIDSet bool
	ParentFolderID    *uint
}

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

func (s *WorkoutFolderService) Create(userID uint, input CreateWorkoutFolderInput) (models.WorkoutFolder, error) {
	name, err := normalizeFolderName(input.Name)
	if err != nil {
		return models.WorkoutFolder{}, err
	}

	var folder models.WorkoutFolder
	err = s.db.Transaction(func(tx *gorm.DB) error {
		folderRepo := repositories.NewWorkoutFolderRepository(tx)

		resolvedParentID, err := resolveValidatedParentFolderID(folderRepo, userID, 0, input.ParentFolderID)
		if err != nil {
			return err
		}

		count, err := folderRepo.CountByUserIDAndParent(userID, resolvedParentID)
		if err != nil {
			return err
		}

		created, err := folderRepo.Create(models.WorkoutFolder{
			UserID:         userID,
			ParentFolderID: resolvedParentID,
			Name:           name,
			Position:       int(count),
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

func (s *WorkoutFolderService) Update(userID uint, folderID uint, input UpdateWorkoutFolderInput) (models.WorkoutFolder, error) {
	var normalizedName *string
	if input.Name != nil {
		name, err := normalizeFolderName(*input.Name)
		if err != nil {
			return models.WorkoutFolder{}, err
		}
		normalizedName = &name
	}

	var folder models.WorkoutFolder
	err := s.db.Transaction(func(tx *gorm.DB) error {
		folderRepo := repositories.NewWorkoutFolderRepository(tx)

		current, err := folderRepo.FindByIDAndUserID(folderID, userID)
		if err != nil {
			if errors.Is(err, gorm.ErrRecordNotFound) {
				return errors.New("pasta nao encontrada")
			}
			return err
		}

		if normalizedName != nil {
			current.Name = *normalizedName
		}

		if input.ParentFolderIDSet {
			resolvedParentID, err := resolveValidatedParentFolderID(folderRepo, userID, current.ID, input.ParentFolderID)
			if err != nil {
				return err
			}

			if !sameOptionalUint(current.ParentFolderID, resolvedParentID) {
				oldParentID := current.ParentFolderID
				oldPosition := current.Position

				nextPosition, err := folderRepo.CountByUserIDAndParent(userID, resolvedParentID)
				if err != nil {
					return err
				}

				current.ParentFolderID = resolvedParentID
				current.Position = int(nextPosition)

				if err := folderRepo.ShiftPositionsAfter(userID, oldParentID, oldPosition); err != nil {
					return err
				}
			}
		}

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
		return deleteFolderCascade(folderRepo, userID, folderID)
	})
}

func deleteFolderCascade(
	folderRepo repositories.IWorkoutFolderRepository,
	userID uint,
	folderID uint,
) error {
	current, err := folderRepo.FindByIDAndUserID(folderID, userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return errors.New("pasta nao encontrada")
		}
		return err
	}

	childIDs, err := folderRepo.FindChildIDsByParentAndUserID(folderID, userID)
	if err != nil {
		return err
	}

	affectedFolderIDs := make([]uint, 0, len(childIDs)+1)
	affectedFolderIDs = append(affectedFolderIDs, folderID)
	affectedFolderIDs = append(affectedFolderIDs, childIDs...)

	if err := folderRepo.ReassignWorkoutsFolders(userID, affectedFolderIDs, current.ParentFolderID); err != nil {
		return err
	}

	if len(childIDs) > 0 {
		if err := folderRepo.DeleteByIDsAndUserID(childIDs, userID); err != nil {
			return err
		}
	}

	if err := folderRepo.DeleteByIDsAndUserID([]uint{folderID}, userID); err != nil {
		return err
	}

	return folderRepo.ShiftPositionsAfter(userID, current.ParentFolderID, current.Position)
}

func resolveValidatedParentFolderID(
	folderRepo repositories.IWorkoutFolderRepository,
	userID uint,
	currentFolderID uint,
	rawParentID *uint,
) (*uint, error) {
	if rawParentID == nil || *rawParentID == 0 {
		return nil, nil
	}

	targetParentID := *rawParentID
	if currentFolderID > 0 && targetParentID == currentFolderID {
		return nil, errors.New("uma pasta nao pode ficar dentro dela mesma")
	}

	parent, err := folderRepo.FindByIDAndUserID(targetParentID, userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, errors.New("pasta pai nao encontrada")
		}
		return nil, err
	}

	if parent.ParentFolderID != nil {
		return nil, errors.New("limite maximo de 2 niveis de pastas atingido")
	}

	if currentFolderID > 0 {
		hasChildren, err := folderRepo.HasChildren(userID, currentFolderID)
		if err != nil {
			return nil, err
		}
		if hasChildren {
			return nil, errors.New("pastas com subpastas nao podem ser movidas para dentro de outra pasta")
		}
	}

	parentID := parent.ID
	return &parentID, nil
}

func sameOptionalUint(a *uint, b *uint) bool {
	if a == nil && b == nil {
		return true
	}
	if a == nil || b == nil {
		return false
	}
	return *a == *b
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
