package services

import (
	"fitcha/internal/models"
	"testing"

	"gorm.io/gorm"
)

type stubWorkoutFolderRepo struct {
	foldersByID map[uint]models.WorkoutFolder
	childrenMap map[uint]bool
}

func (r *stubWorkoutFolderRepo) FindByUserID(userID uint) ([]models.WorkoutFolder, error) {
	items := make([]models.WorkoutFolder, 0, len(r.foldersByID))
	for _, folder := range r.foldersByID {
		if folder.UserID == userID {
			items = append(items, folder)
		}
	}
	return items, nil
}

func (r *stubWorkoutFolderRepo) FindByIDAndUserID(folderID uint, userID uint) (models.WorkoutFolder, error) {
	folder, ok := r.foldersByID[folderID]
	if !ok || folder.UserID != userID {
		return models.WorkoutFolder{}, gorm.ErrRecordNotFound
	}
	return folder, nil
}

func (r *stubWorkoutFolderRepo) FindByNameAndParentAndUserID(name string, parentFolderID *uint, userID uint) (models.WorkoutFolder, error) {
	return models.WorkoutFolder{}, gorm.ErrRecordNotFound
}

func (r *stubWorkoutFolderRepo) CountByUserIDAndParent(userID uint, parentFolderID *uint) (int64, error) {
	return 0, nil
}

func (r *stubWorkoutFolderRepo) HasChildren(userID uint, folderID uint) (bool, error) {
	return r.childrenMap[folderID], nil
}

func (r *stubWorkoutFolderRepo) Create(folder models.WorkoutFolder) (models.WorkoutFolder, error) {
	return folder, nil
}

func (r *stubWorkoutFolderRepo) Update(folder models.WorkoutFolder) (models.WorkoutFolder, error) {
	return folder, nil
}

func (r *stubWorkoutFolderRepo) DeleteByIDAndUserID(folderID uint, userID uint) error {
	return nil
}

func (r *stubWorkoutFolderRepo) ReassignWorkoutsFolder(userID uint, oldFolderID uint, newFolderID *uint) error {
	return nil
}

func (r *stubWorkoutFolderRepo) ReparentChildren(userID uint, oldParentID uint, newParentID *uint) error {
	return nil
}

func (r *stubWorkoutFolderRepo) ShiftPositionsAfter(userID uint, parentFolderID *uint, position int) error {
	return nil
}

func TestResolveValidatedParentFolderID(t *testing.T) {
	rootID := uint(1)
	subID := uint(2)
	otherUserFolderID := uint(99)
	parentWithChildID := uint(3)

	repo := &stubWorkoutFolderRepo{
		foldersByID: map[uint]models.WorkoutFolder{
			rootID:            {ID: rootID, UserID: 10, Name: "Raiz"},
			subID:             {ID: subID, UserID: 10, ParentFolderID: &rootID, Name: "Sub"},
			parentWithChildID: {ID: parentWithChildID, UserID: 10, Name: "Com filhos"},
			otherUserFolderID: {ID: otherUserFolderID, UserID: 20, Name: "Outro usuario"},
		},
		childrenMap: map[uint]bool{
			parentWithChildID: true,
		},
	}

	t.Run("allows nil parent for root folder", func(t *testing.T) {
		resolved, err := resolveValidatedParentFolderID(repo, 10, 0, nil)
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resolved != nil {
			t.Fatalf("expected nil parent, got %v", *resolved)
		}
	})

	t.Run("allows level 2 subfolder under root folder", func(t *testing.T) {
		resolved, err := resolveValidatedParentFolderID(repo, 10, 0, &rootID)
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if resolved == nil || *resolved != rootID {
			t.Fatalf("expected parent %d, got %v", rootID, resolved)
		}
	})

	t.Run("rejects level 3 folder under subfolder", func(t *testing.T) {
		if _, err := resolveValidatedParentFolderID(repo, 10, 0, &subID); err == nil {
			t.Fatal("expected depth limit error")
		}
	})

	t.Run("rejects self parenting", func(t *testing.T) {
		if _, err := resolveValidatedParentFolderID(repo, 10, rootID, &rootID); err == nil {
			t.Fatal("expected self-parent error")
		}
	})

	t.Run("rejects moving folder with children under another folder", func(t *testing.T) {
		if _, err := resolveValidatedParentFolderID(repo, 10, parentWithChildID, &rootID); err == nil {
			t.Fatal("expected error when moving folder with children")
		}
	})

	t.Run("rejects parent owned by another user", func(t *testing.T) {
		if _, err := resolveValidatedParentFolderID(repo, 10, 0, &otherUserFolderID); err == nil {
			t.Fatal("expected not found error for another user's folder")
		}
	})
}
