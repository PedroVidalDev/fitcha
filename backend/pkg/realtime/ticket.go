package realtime

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/redis/go-redis/v9"
)

const wsTicketTTL = 30 * time.Second

var ErrInvalidWSTicket = errors.New("ticket websocket invalido ou expirado")

type ITicketStore interface {
	Issue(ctx context.Context, userID uint) (string, error)
	Consume(ctx context.Context, ticket string) (uint, error)
}

func generateTicketToken() (string, error) {
	raw := make([]byte, 24)
	if _, err := rand.Read(raw); err != nil {
		return "", err
	}
	return hex.EncodeToString(raw), nil
}

type RedisTicketStore struct {
	client *redis.Client
}

func NewRedisTicketStore(client *redis.Client) ITicketStore {
	return &RedisTicketStore{client: client}
}

func wsTicketKey(token string) string {
	return fmt.Sprintf("ws:ticket:%s", token)
}

func (s *RedisTicketStore) Issue(ctx context.Context, userID uint) (string, error) {
	if userID == 0 {
		return "", ErrInvalidWSTicket
	}

	token, err := generateTicketToken()
	if err != nil {
		return "", err
	}

	if err := s.client.Set(ctx, wsTicketKey(token), strconv.FormatUint(uint64(userID), 10), wsTicketTTL).Err(); err != nil {
		return "", err
	}

	return token, nil
}

func (s *RedisTicketStore) Consume(ctx context.Context, ticket string) (uint, error) {
	trimmed := strings.TrimSpace(ticket)
	if trimmed == "" {
		return 0, ErrInvalidWSTicket
	}

	raw, err := s.client.GetDel(ctx, wsTicketKey(trimmed)).Result()
	if err != nil {
		return 0, ErrInvalidWSTicket
	}

	parsed, err := strconv.ParseUint(raw, 10, 64)
	if err != nil || parsed == 0 {
		return 0, ErrInvalidWSTicket
	}

	return uint(parsed), nil
}

type memoryTicketEntry struct {
	userID    uint
	expiresAt time.Time
}

type MemoryTicketStore struct {
	mu      sync.Mutex
	entries map[string]memoryTicketEntry
}

func NewMemoryTicketStore() ITicketStore {
	return &MemoryTicketStore{
		entries: map[string]memoryTicketEntry{},
	}
}

func (s *MemoryTicketStore) Issue(_ context.Context, userID uint) (string, error) {
	if userID == 0 {
		return "", ErrInvalidWSTicket
	}

	token, err := generateTicketToken()
	if err != nil {
		return "", err
	}

	now := time.Now().UTC()
	s.mu.Lock()
	defer s.mu.Unlock()

	for k, entry := range s.entries {
		if entry.expiresAt.Before(now) {
			delete(s.entries, k)
		}
	}

	s.entries[token] = memoryTicketEntry{
		userID:    userID,
		expiresAt: now.Add(wsTicketTTL),
	}

	return token, nil
}

func (s *MemoryTicketStore) Consume(_ context.Context, ticket string) (uint, error) {
	trimmed := strings.TrimSpace(ticket)
	if trimmed == "" {
		return 0, ErrInvalidWSTicket
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	entry, ok := s.entries[trimmed]
	if !ok {
		return 0, ErrInvalidWSTicket
	}
	delete(s.entries, trimmed)

	if entry.expiresAt.Before(time.Now().UTC()) {
		return 0, ErrInvalidWSTicket
	}

	return entry.userID, nil
}
