package services

import (
	"fitcha/internal/models"
	"testing"

	"gorm.io/gorm"
)

type stubWorkoutFolderRepo struct {
	foldersByID          map[uint]models.WorkoutFolder
	childrenMap          map[uint]bool
	childIDsByParent     map[uint][]uint
	reassignedFolderIDs  []uint
	reassignedNewFolder  *uint
	deletedBatches       [][]uint
	shiftedAfterPosition *int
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

func (r *stubWorkoutFolderRepo) FindChildIDsByParentAndUserID(parentFolderID uint, userID uint) ([]uint, error) {
	return append([]uint(nil), r.childIDsByParent[parentFolderID]...), nil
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

func (r *stubWorkoutFolderRepo) DeleteByIDsAndUserID(folderIDs []uint, userID uint) error {
	r.deletedBatches = append(r.deletedBatches, append([]uint(nil), folderIDs...))
	for _, id := range folderIDs {
		delete(r.foldersByID, id)
	}
	return nil
}

func (r *stubWorkoutFolderRepo) ReassignWorkoutsFolders(userID uint, oldFolderIDs []uint, newFolderID *uint) error {
	r.reassignedFolderIDs = append([]uint(nil), oldFolderIDs...)
	r.reassignedNewFolder = newFolderID
	return nil
}

func (r *stubWorkoutFolderRepo) ShiftPositionsAfter(userID uint, parentFolderID *uint, position int) error {
	r.shiftedAfterPosition = &position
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

func TestDeleteFolderCascade(t *testing.T) {
	rootID := uint(1)
	childA := uint(2)
	childB := uint(3)

	repo := &stubWorkoutFolderRepo{
		foldersByID: map[uint]models.WorkoutFolder{
			rootID: {ID: rootID, UserID: 10, Name: "Pai", Position: 1},
			childA: {ID: childA, UserID: 10, ParentFolderID: &rootID, Name: "Filha A"},
			childB: {ID: childB, UserID: 10, ParentFolderID: &rootID, Name: "Filha B"},
		},
		childIDsByParent: map[uint][]uint{
			rootID: {childA, childB},
		},
	}

	if err := deleteFolderCascade(repo, 10, rootID); err != nil {
		t.Fatalf("expected no error, got %v", err)
	}

	if len(repo.foldersByID) != 0 {
		t.Fatalf("expected parent and child folders to be deleted, remaining: %+v", repo.foldersByID)
	}

	if len(repo.reassignedFolderIDs) != 3 {
		t.Fatalf("expected workouts from parent and 2 children to be reassigned, got %v", repo.reassignedFolderIDs)
	}

	if repo.reassignedNewFolder != nil {
		t.Fatalf("expected workouts to move to root (nil), got %v", *repo.reassignedNewFolder)
	}

	if len(repo.deletedBatches) != 2 || len(repo.deletedBatches[0]) != 2 || len(repo.deletedBatches[1]) != 1 {
		t.Fatalf("expected children deleted before parent, got batches: %+v", repo.deletedBatches)
	}
}
