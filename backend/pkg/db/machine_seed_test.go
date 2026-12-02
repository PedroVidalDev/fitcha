package database

import (
	"fitcha/internal/models"
	"strings"
	"testing"
)

func TestLoadCatalogMachinesIntegrity(t *testing.T) {
	machines, err := loadCatalogMachines()
	if err != nil {
		t.Fatalf("failed to load catalog machines: %v", err)
	}

	if len(machines) != 350 {
		t.Fatalf("expected 350 catalog machines, got %d", len(machines))
	}

	seenIDs := make(map[string]struct{}, len(machines))
	seenSlugs := make(map[string]struct{}, len(machines))
	groupCounts := make(map[string]int)

	for _, machine := range machines {
		if strings.TrimSpace(machine.ID) == "" || len(machine.ID) > 16 {
			t.Errorf("invalid id %q for slug %q", machine.ID, machine.Slug)
		}
		if _, exists := seenIDs[machine.ID]; exists {
			t.Errorf("duplicate machine id %q", machine.ID)
		}
		seenIDs[machine.ID] = struct{}{}

		if strings.TrimSpace(machine.Slug) == "" || len(machine.Slug) > 120 {
			t.Errorf("invalid slug %q", machine.Slug)
		}
		if _, exists := seenSlugs[machine.Slug]; exists {
			t.Errorf("duplicate machine slug %q", machine.Slug)
		}
		seenSlugs[machine.Slug] = struct{}{}

		if strings.TrimSpace(machine.Name) == "" || len(machine.Name) > 120 {
			t.Errorf("invalid name %q for slug %q", machine.Name, machine.Slug)
		}
		if strings.TrimSpace(machine.Description) == "" {
			t.Errorf("empty description for slug %q", machine.Slug)
		}
		if len(machine.Instructions) < 3 {
			t.Errorf("expected at least 3 instruction steps for %q, got %d", machine.Slug, len(machine.Instructions))
		}
		if !models.IsValidMachineCategoryKey(machine.CategoryKey) {
			t.Errorf("invalid categoryKey %q for slug %q", machine.CategoryKey, machine.Slug)
		}
		if strings.TrimSpace(machine.SubstitutionGroup) == "" {
			t.Errorf("empty substitutionGroup for slug %q", machine.Slug)
		}
		if len(machine.Aliases) == 0 {
			t.Errorf("empty aliases for slug %q", machine.Slug)
		}
		if len(machine.Images) == 0 {
			t.Errorf("expected at least 1 image for slug %q", machine.Slug)
		}
		for idx, image := range machine.Images {
			if strings.TrimSpace(image.URL) == "" {
				t.Errorf("empty image url at position %d for slug %q", idx, machine.Slug)
			}
			if image.Position != idx {
				t.Errorf("unexpected image position %d (want %d) for slug %q", image.Position, idx, machine.Slug)
			}
		}

		groupCounts[machine.SubstitutionGroup]++
	}

	for group, count := range groupCounts {
		if count < 2 {
			t.Errorf("substitutionGroup %q has only %d machine; expected at least 2", group, count)
		}
	}
}
