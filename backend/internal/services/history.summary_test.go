package services

import (
	"testing"
	"time"
)

func TestParseHistoryPeriod(t *testing.T) {
	now := time.Date(2026, 12, 1, 18, 0, 0, 0, time.UTC)

	sinceAll, err := ParseHistoryPeriod("all", now)
	if err != nil || sinceAll != nil {
		t.Fatalf("expected nil cutoff for 'all', got since=%v err=%v", sinceAll, err)
	}

	sinceEmpty, err := ParseHistoryPeriod("", now)
	if err != nil || sinceEmpty != nil {
		t.Fatalf("expected nil cutoff for empty period, got since=%v err=%v", sinceEmpty, err)
	}

	since3m, err := ParseHistoryPeriod("3m", now)
	if err != nil || since3m == nil {
		t.Fatalf("expected valid cutoff for '3m', got since=%v err=%v", since3m, err)
	}
	want3m := time.Date(2026, 9, 1, 18, 0, 0, 0, time.UTC)
	if !since3m.Equal(want3m) {
		t.Fatalf("expected %v, got %v", want3m, *since3m)
	}

	since1y, err := ParseHistoryPeriod("1y", now)
	if err != nil || since1y == nil {
		t.Fatalf("expected valid cutoff for '1y', got since=%v err=%v", since1y, err)
	}
	want1y := time.Date(2025, 12, 1, 18, 0, 0, 0, time.UTC)
	if !since1y.Equal(want1y) {
		t.Fatalf("expected %v, got %v", want1y, *since1y)
	}

	if _, err := ParseHistoryPeriod("2w", now); err == nil {
		t.Fatalf("expected error for invalid period '2w'")
	}
}
