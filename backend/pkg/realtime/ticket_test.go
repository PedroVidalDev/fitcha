package realtime

import (
	"context"
	"testing"
)

func TestMemoryTicketStoreOneTimeUse(t *testing.T) {
	store := NewMemoryTicketStore()
	ctx := context.Background()

	ticket, err := store.Issue(ctx, 42)
	if err != nil {
		t.Fatalf("expected ticket issue to succeed, got %v", err)
	}
	if ticket == "" {
		t.Fatal("expected non-empty ticket")
	}

	userID, err := store.Consume(ctx, ticket)
	if err != nil {
		t.Fatalf("expected ticket consume to succeed, got %v", err)
	}
	if userID != 42 {
		t.Fatalf("expected userID 42, got %d", userID)
	}

	if _, err := store.Consume(ctx, ticket); err == nil {
		t.Fatal("expected second consume of same ticket to fail")
	}
}
