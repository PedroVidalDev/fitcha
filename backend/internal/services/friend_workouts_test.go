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
