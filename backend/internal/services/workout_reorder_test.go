package services

import (
	"fitcha/internal/models"
	"reflect"
	"testing"
)

func TestValidateWorkoutMachineOrder(t *testing.T) {
	assignments := []models.WorkoutMachine{
		{UserMachineID: "m1", Position: 0},
		{UserMachineID: "m2", Position: 1},
		{UserMachineID: "m3", Position: 2},
	}

	t.Run("accepts valid permutation with trimming", func(t *testing.T) {
		ordered, err := validateWorkoutMachineOrder(assignments, []string{" m3 ", "m1", "m2"})
		if err != nil {
			t.Fatalf("expected no error, got %v", err)
		}

		want := []string{"m3", "m1", "m2"}
		if !reflect.DeepEqual(ordered, want) {
			t.Fatalf("expected %v, got %v", want, ordered)
		}
	})

	t.Run("rejects missing machines", func(t *testing.T) {
		if _, err := validateWorkoutMachineOrder(assignments, []string{"m1", "m2"}); err == nil {
			t.Fatal("expected error for missing machine")
		}
	})

	t.Run("rejects duplicate machines", func(t *testing.T) {
		if _, err := validateWorkoutMachineOrder(assignments, []string{"m1", "m1", "m2"}); err == nil {
			t.Fatal("expected error for duplicate machine")
		}
	})

	t.Run("rejects unknown machine", func(t *testing.T) {
		if _, err := validateWorkoutMachineOrder(assignments, []string{"m1", "m2", "m9"}); err == nil {
			t.Fatal("expected error for unknown machine")
		}
	})
}
