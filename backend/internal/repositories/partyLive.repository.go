package repositories

import (
	"context"
	"encoding/json"
	"fmt"
	"strconv"
	"sync"
	"time"

	"github.com/redis/go-redis/v9"
)

const partyLiveTTL = 6 * time.Hour

type PartyLiveSetState struct {
	Key       string  `json:"key"`
	Weight    float64 `json:"weight"`
	Reps      int     `json:"reps"`
	Confirmed bool    `json:"confirmed"`
}

type PartyLiveExerciseProgress struct {
	Sets            []PartyLiveSetState `json:"sets,omitempty"`
	DurationSeconds int                 `json:"durationSeconds"`
	IsComplete      bool                `json:"isComplete"`
}

type PartyLiveMemberState struct {
	UserID               uint                                 `json:"userId"`
	Online               bool                                 `json:"online"`
	CurrentExerciseKey   string                               `json:"currentExerciseKey"`
	CurrentExerciseIndex int                                  `json:"currentExerciseIndex"`
	StartedAt            int64                                `json:"startedAt"`
	RestEndsAt           *int64                               `json:"restEndsAt,omitempty"`
	TotalVolume          float64                              `json:"totalVolume"`
	TotalConfirmedSets   int                                  `json:"totalConfirmedSets"`
	ProgressByExercise   map[string]PartyLiveExerciseProgress `json:"progressByExercise"`
	UpdatedAt            int64                                `json:"updatedAt"`
}

type IPartyLiveStore interface {
	GetMemberState(ctx context.Context, partyID string, userID uint) (*PartyLiveMemberState, error)
	GetAllMemberStates(ctx context.Context, partyID string) (map[uint]PartyLiveMemberState, error)
	SaveMemberState(ctx context.Context, partyID string, state PartyLiveMemberState) error
	DeleteParty(ctx context.Context, partyID string) error
}

type RedisPartyLiveStore struct {
	client *redis.Client
}

func NewRedisPartyLiveStore(client *redis.Client) IPartyLiveStore {
	return &RedisPartyLiveStore{client: client}
}

func partyLiveKey(partyID string) string {
	return fmt.Sprintf("party:live:%s", partyID)
}

func (s *RedisPartyLiveStore) GetMemberState(ctx context.Context, partyID string, userID uint) (*PartyLiveMemberState, error) {
	raw, err := s.client.HGet(ctx, partyLiveKey(partyID), strconv.FormatUint(uint64(userID), 10)).Bytes()
	if err != nil {
		if err == redis.Nil {
			return nil, nil
		}
		return nil, err
	}

	var state PartyLiveMemberState
	if err := json.Unmarshal(raw, &state); err != nil {
		return nil, err
	}
	if state.ProgressByExercise == nil {
		state.ProgressByExercise = map[string]PartyLiveExerciseProgress{}
	}

	return &state, nil
}

func (s *RedisPartyLiveStore) GetAllMemberStates(ctx context.Context, partyID string) (map[uint]PartyLiveMemberState, error) {
	entries, err := s.client.HGetAll(ctx, partyLiveKey(partyID)).Result()
	if err != nil {
		return nil, err
	}

	result := make(map[uint]PartyLiveMemberState, len(entries))
	for field, raw := range entries {
		parsedID, err := strconv.ParseUint(field, 10, 64)
		if err != nil {
			continue
		}

		var state PartyLiveMemberState
		if err := json.Unmarshal([]byte(raw), &state); err != nil {
			continue
		}
		if state.ProgressByExercise == nil {
			state.ProgressByExercise = map[string]PartyLiveExerciseProgress{}
		}
		result[uint(parsedID)] = state
	}

	return result, nil
}

func (s *RedisPartyLiveStore) SaveMemberState(ctx context.Context, partyID string, state PartyLiveMemberState) error {
	if state.ProgressByExercise == nil {
		state.ProgressByExercise = map[string]PartyLiveExerciseProgress{}
	}

	raw, err := json.Marshal(state)
	if err != nil {
		return err
	}

	key := partyLiveKey(partyID)
	pipe := s.client.Pipeline()
	pipe.HSet(ctx, key, strconv.FormatUint(uint64(state.UserID), 10), raw)
	pipe.Expire(ctx, key, partyLiveTTL)
	_, err = pipe.Exec(ctx)
	return err
}

func (s *RedisPartyLiveStore) DeleteParty(ctx context.Context, partyID string) error {
	return s.client.Del(ctx, partyLiveKey(partyID)).Err()
}

type MemoryPartyLiveStore struct {
	mu      sync.RWMutex
	parties map[string]map[uint]PartyLiveMemberState
}

func NewMemoryPartyLiveStore() IPartyLiveStore {
	return &MemoryPartyLiveStore{
		parties: map[string]map[uint]PartyLiveMemberState{},
	}
}

func cloneLiveMemberState(state PartyLiveMemberState) PartyLiveMemberState {
	cloned := state
	cloned.ProgressByExercise = make(map[string]PartyLiveExerciseProgress, len(state.ProgressByExercise))
	for key, progress := range state.ProgressByExercise {
		setsCopy := make([]PartyLiveSetState, len(progress.Sets))
		copy(setsCopy, progress.Sets)
		cloned.ProgressByExercise[key] = PartyLiveExerciseProgress{
			Sets:            setsCopy,
			DurationSeconds: progress.DurationSeconds,
			IsComplete:      progress.IsComplete,
		}
	}
	return cloned
}

func (s *MemoryPartyLiveStore) GetMemberState(_ context.Context, partyID string, userID uint) (*PartyLiveMemberState, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	members, ok := s.parties[partyID]
	if !ok {
		return nil, nil
	}
	state, exists := members[userID]
	if !exists {
		return nil, nil
	}

	cloned := cloneLiveMemberState(state)
	return &cloned, nil
}

func (s *MemoryPartyLiveStore) GetAllMemberStates(_ context.Context, partyID string) (map[uint]PartyLiveMemberState, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	members, ok := s.parties[partyID]
	if !ok {
		return map[uint]PartyLiveMemberState{}, nil
	}

	result := make(map[uint]PartyLiveMemberState, len(members))
	for userID, state := range members {
		result[userID] = cloneLiveMemberState(state)
	}
	return result, nil
}

func (s *MemoryPartyLiveStore) SaveMemberState(_ context.Context, partyID string, state PartyLiveMemberState) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	if _, ok := s.parties[partyID]; !ok {
		s.parties[partyID] = map[uint]PartyLiveMemberState{}
	}
	s.parties[partyID][state.UserID] = cloneLiveMemberState(state)
	return nil
}

func (s *MemoryPartyLiveStore) DeleteParty(_ context.Context, partyID string) error {
	s.mu.Lock()
	defer s.mu.Unlock()

	delete(s.parties, partyID)
	return nil
}
