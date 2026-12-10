package services

import (
	"fitcha/internal/models"
	"testing"
)

func TestNormalizeFolderName(t *testing.T) {
	t.Run("trims valid folder name", func(t *testing.T) {
		name, err := normalizeFolderName("  Treinos do Joao  ")
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if name != "Treinos do Joao" {
			t.Fatalf("expected trimmed name, got %q", name)
		}
	})

	t.Run("rejects empty folder name", func(t *testing.T) {
		if _, err := normalizeFolderName("   "); err == nil {
			t.Fatal("expected error for empty folder name")
		}
	})
}

func TestSelectFriendWorkoutsToCopy(t *testing.T) {
	source := []models.Workout{
		{ID: 10, Title: "Treino A"},
		{ID: 20, Title: "Treino B"},
		{ID: 30, Title: "Treino C"},
	}

	t.Run("selects all workouts when requested list is empty", func(t *testing.T) {
		selected, err := selectFriendWorkoutsToCopy(source, nil)
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if len(selected) != 3 {
			t.Fatalf("expected 3 workouts, got %d", len(selected))
		}
	})

	t.Run("selects specific workouts deduplicating ids", func(t *testing.T) {
		selected, err := selectFriendWorkoutsToCopy(source, []uint{30, 10, 30})
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if len(selected) != 2 || selected[0].ID != 30 || selected[1].ID != 10 {
			t.Fatalf("unexpected selected workouts: %+v", selected)
		}
	})

	t.Run("rejects unknown workout id", func(t *testing.T) {
		if _, err := selectFriendWorkoutsToCopy(source, []uint{999}); err == nil {
			t.Fatal("expected error for unknown workout id")
		}
	})

	t.Run("rejects when friend has no workouts", func(t *testing.T) {
		if _, err := selectFriendWorkoutsToCopy(nil, nil); err == nil {
			t.Fatal("expected error when friend has no workouts")
		}
	})
}

func TestResolveFriendWorkoutFolderLabel(t *testing.T) {
	rootID := uint(10)
	subID := uint(20)
	missingID := uint(99)

	folderByID := indexWorkoutFoldersByID([]models.WorkoutFolder{
		{ID: rootID, Name: "  Hipertrofia  "},
		{ID: subID, ParentFolderID: &rootID, Name: "Push"},
	})

	t.Run("returns empty for ungrouped workout", func(t *testing.T) {
		if got := resolveFriendWorkoutFolderLabel(nil, folderByID); got != "" {
			t.Fatalf("expected empty label, got %q", got)
		}
	})

	t.Run("returns root folder name for level 1 folder", func(t *testing.T) {
		if got := resolveFriendWorkoutFolderLabel(&rootID, folderByID); got != "Hipertrofia" {
			t.Fatalf("expected Hipertrofia, got %q", got)
		}
	})

	t.Run("flattens 2-level friend folder into Parent / Child label", func(t *testing.T) {
		if got := resolveFriendWorkoutFolderLabel(&subID, folderByID); got != "Hipertrofia / Push" {
			t.Fatalf("expected 'Hipertrofia / Push', got %q", got)
		}
	})

	t.Run("returns empty for unknown folder id", func(t *testing.T) {
		if got := resolveFriendWorkoutFolderLabel(&missingID, folderByID); got != "" {
			t.Fatalf("expected empty label, got %q", got)
		}
	})
}

type copyFolderStubRepo struct {
	stubWorkoutFolderRepo
	nextID  uint
	created []models.WorkoutFolder
}

func (r *copyFolderStubRepo) FindByNameAndParentAndUserID(name string, parentFolderID *uint, userID uint) (models.WorkoutFolder, error) {
	for _, folder := range r.created {
		if folder.UserID == userID && sameOptionalUint(folder.ParentFolderID, parentFolderID) && folder.Name == name {
			return folder, nil
		}
	}
	return r.stubWorkoutFolderRepo.FindByNameAndParentAndUserID(name, parentFolderID, userID)
}

func (r *copyFolderStubRepo) Create(folder models.WorkoutFolder) (models.WorkoutFolder, error) {
	r.nextID++
	folder.ID = r.nextID
	r.created = append(r.created, folder)
	return folder, nil
}

func TestResolveCopiedWorkoutTargetFolder(t *testing.T) {
	friendRootID := uint(10)
	friendSubID := uint(20)

	friendFolderByID := indexWorkoutFoldersByID([]models.WorkoutFolder{
		{ID: friendRootID, Name: "Hipertrofia"},
		{ID: friendSubID, ParentFolderID: &friendRootID, Name: "Push"},
	})

	repo := &copyFolderStubRepo{nextID: 100}
	cache := newCopiedFolderCache()

	t.Run("keeps ungrouped friend workout at root without creating folders", func(t *testing.T) {
		target, err := resolveCopiedWorkoutTargetFolder(repo, 1, nil, friendFolderByID, cache)
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if target != nil {
			t.Fatalf("expected nil target folder, got %+v", target)
		}
		if len(repo.created) != 0 {
			t.Fatalf("expected 0 folders created, got %d", len(repo.created))
		}
	})

	t.Run("replicates level 1 and level 2 folders directly at root preserving 2-level hierarchy", func(t *testing.T) {
		targetSub, err := resolveCopiedWorkoutTargetFolder(repo, 1, &friendSubID, friendFolderByID, cache)
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if targetSub == nil || targetSub.Name != "Push" || targetSub.ParentFolderID == nil {
			t.Fatalf("expected level 2 subfolder Push with parent, got %+v", targetSub)
		}
		if len(repo.created) != 2 {
			t.Fatalf("expected 2 folders created (root + subfolder), got %d", len(repo.created))
		}
		if repo.created[0].Name != "Hipertrofia" || repo.created[0].ParentFolderID != nil {
			t.Fatalf("expected first created folder to be root Hipertrofia, got %+v", repo.created[0])
		}
		if *targetSub.ParentFolderID != repo.created[0].ID {
			t.Fatalf("expected Push parent to be Hipertrofia (%d), got %d", repo.created[0].ID, *targetSub.ParentFolderID)
		}

		targetRoot, err := resolveCopiedWorkoutTargetFolder(repo, 1, &friendRootID, friendFolderByID, cache)
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}
		if targetRoot == nil || targetRoot.ID != repo.created[0].ID {
			t.Fatalf("expected root Hipertrofia to be reused, got %+v", targetRoot)
		}
		if len(repo.created) != 2 {
			t.Fatalf("expected no duplicate folder creation, got %d", len(repo.created))
		}
	})
}
