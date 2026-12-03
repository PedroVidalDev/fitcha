package services

import (
	"context"
	"fitcha/internal/models"
	"fitcha/internal/repositories"
	"fitcha/pkg/realtime"
	"math"
	"strings"
	"time"
)

type PartyLogSetInput struct {
	ExerciseKey string  `json:"exerciseKey"`
	SetKey      string  `json:"setKey"`
	Weight      float64 `json:"weight"`
	Reps        int     `json:"reps"`
	IsPR        bool    `json:"isPr"`
}

type PartyUnconfirmSetInput struct {
	ExerciseKey string `json:"exerciseKey"`
	SetKey      string `json:"setKey"`
}

type PartyDurationInput struct {
	ExerciseKey     string `json:"exerciseKey"`
	DurationSeconds int    `json:"durationSeconds"`
}

type PartyExerciseSelectedInput struct {
	ExerciseKey string `json:"exerciseKey"`
	Index       int    `json:"index"`
}

type PartyRestTimerInput struct {
	RestEndsAt *int64 `json:"restEndsAt"`
}

type PartySyncStateInput struct {
	CurrentExerciseKey   string                                            `json:"currentExerciseKey"`
	CurrentExerciseIndex int                                               `json:"currentExerciseIndex"`
	RestEndsAt           *int64                                            `json:"restEndsAt"`
	ProgressByExercise   map[string]repositories.PartyLiveExerciseProgress `json:"progressByExercise"`
}

func newInitialLiveMemberState(userID uint, exercises models.PartyExerciseList, startedAtMs int64) repositories.PartyLiveMemberState {
	firstKey := ""
	if len(exercises) > 0 {
		firstKey = exercises[0].ExerciseKey
	}

	return repositories.PartyLiveMemberState{
		UserID:               userID,
		Online:               false,
		CurrentExerciseKey:   firstKey,
		CurrentExerciseIndex: 0,
		StartedAt:            startedAtMs,
		ProgressByExercise:   map[string]repositories.PartyLiveExerciseProgress{},
		UpdatedAt:            time.Now().UTC().UnixMilli(),
	}
}

func (s *PartyService) HandlePresenceChange(ctx context.Context, partyID string, userID uint, online bool) {
	state, err := s.liveStore.GetMemberState(ctx, partyID, userID)
	if err != nil {
		return
	}
	if state == nil {
		party, partyErr := s.parties.FindByID(partyID)
		if partyErr != nil {
			return
		}
		var startedAtMs int64
		if party.StartedAt != nil {
			startedAtMs = party.StartedAt.UnixMilli()
		}
		initial := newInitialLiveMemberState(userID, party.ExercisesSnapshot, startedAtMs)
		state = &initial
	}

	state.Online = online
	state.UpdatedAt = time.Now().UTC().UnixMilli()
	_ = s.liveStore.SaveMemberState(ctx, partyID, *state)

	s.broadcast(partyID, realtime.EventPartyMemberPresence, map[string]any{
		"partyId": partyID,
		"userId":  userID,
		"online":  online,
	})
}

func (s *PartyService) HandleExerciseSelected(ctx context.Context, partyID string, userID uint, input PartyExerciseSelectedInput) error {
	party, state, err := s.loadMutableLiveState(ctx, partyID, userID)
	if err != nil {
		return err
	}

	ex, idx := findPartyExercise(party.ExercisesSnapshot, input.ExerciseKey)
	if ex == nil {
		return newPartyError(PartyErrorInvalidPayload, "exercicio nao encontrado na party")
	}

	state.CurrentExerciseKey = ex.ExerciseKey
	state.CurrentExerciseIndex = idx
	state.Online = true
	state.UpdatedAt = time.Now().UTC().UnixMilli()

	if err := s.liveStore.SaveMemberState(ctx, partyID, state); err != nil {
		return err
	}

	s.broadcastProgress(partyID, state)
	return nil
}

func (s *PartyService) HandleSetLogged(ctx context.Context, partyID string, userID uint, input PartyLogSetInput) error {
	party, state, err := s.loadMutableLiveState(ctx, partyID, userID)
	if err != nil {
		return err
	}

	ex, idx := findPartyExercise(party.ExercisesSnapshot, input.ExerciseKey)
	if ex == nil {
		return newPartyError(PartyErrorInvalidPayload, "exercicio nao encontrado na party")
	}

	setKey := strings.TrimSpace(input.SetKey)
	if setKey == "" || input.Reps <= 0 || (ex.RequiresWeight && input.Weight <= 0) {
		return newPartyError(PartyErrorInvalidPayload, "dados de serie invalidos")
	}

	weight := 0.0
	if ex.RequiresWeight {
		weight = input.Weight
	}

	progress := state.ProgressByExercise[ex.ExerciseKey]
	updated := false
	for i := range progress.Sets {
		if progress.Sets[i].Key == setKey {
			progress.Sets[i] = repositories.PartyLiveSetState{
				Key:       setKey,
				Weight:    weight,
				Reps:      input.Reps,
				Confirmed: true,
			}
			updated = true
			break
		}
	}
	if !updated {
		progress.Sets = append(progress.Sets, repositories.PartyLiveSetState{
			Key:       setKey,
			Weight:    weight,
			Reps:      input.Reps,
			Confirmed: true,
		})
	}

	progress.IsComplete = countConfirmedSets(progress.Sets) >= 3
	state.ProgressByExercise[ex.ExerciseKey] = progress
	state.CurrentExerciseKey = ex.ExerciseKey
	state.CurrentExerciseIndex = idx
	state.Online = true
	recomputeLiveTotals(party.ExercisesSnapshot, &state)
	state.UpdatedAt = time.Now().UTC().UnixMilli()

	if err := s.liveStore.SaveMemberState(ctx, partyID, state); err != nil {
		return err
	}

	s.broadcastProgress(partyID, state)

	if input.IsPR {
		memberName := findMemberName(party, userID)
		s.broadcast(partyID, realtime.EventPartyMemberPR, map[string]any{
			"partyId":      partyID,
			"userId":       userID,
			"memberName":   memberName,
			"exerciseKey":  ex.ExerciseKey,
			"exerciseName": ex.Name,
			"weight":       weight,
			"reps":         input.Reps,
		})
	}

	return nil
}

func (s *PartyService) HandleSetUnconfirmed(ctx context.Context, partyID string, userID uint, input PartyUnconfirmSetInput) error {
	party, state, err := s.loadMutableLiveState(ctx, partyID, userID)
	if err != nil {
		return err
	}

	ex, _ := findPartyExercise(party.ExercisesSnapshot, input.ExerciseKey)
	if ex == nil {
		return newPartyError(PartyErrorInvalidPayload, "exercicio nao encontrado na party")
	}

	setKey := strings.TrimSpace(input.SetKey)
	if setKey == "" {
		return newPartyError(PartyErrorInvalidPayload, "serie nao informada")
	}

	progress := state.ProgressByExercise[ex.ExerciseKey]
	for i := range progress.Sets {
		if progress.Sets[i].Key == setKey {
			progress.Sets[i].Confirmed = false
			break
		}
	}
	progress.IsComplete = countConfirmedSets(progress.Sets) >= 3
	state.ProgressByExercise[ex.ExerciseKey] = progress
	state.Online = true
	recomputeLiveTotals(party.ExercisesSnapshot, &state)
	state.UpdatedAt = time.Now().UTC().UnixMilli()

	if err := s.liveStore.SaveMemberState(ctx, partyID, state); err != nil {
		return err
	}

	s.broadcastProgress(partyID, state)
	return nil
}

func (s *PartyService) HandleDurationLogged(ctx context.Context, partyID string, userID uint, input PartyDurationInput) error {
	party, state, err := s.loadMutableLiveState(ctx, partyID, userID)
	if err != nil {
		return err
	}

	ex, idx := findPartyExercise(party.ExercisesSnapshot, input.ExerciseKey)
	if ex == nil {
		return newPartyError(PartyErrorInvalidPayload, "exercicio nao encontrado na party")
	}
	if input.DurationSeconds < 0 {
		return newPartyError(PartyErrorInvalidPayload, "duracao invalida")
	}

	progress := state.ProgressByExercise[ex.ExerciseKey]
	progress.DurationSeconds = input.DurationSeconds
	progress.IsComplete = input.DurationSeconds > 0
	state.ProgressByExercise[ex.ExerciseKey] = progress
	state.CurrentExerciseKey = ex.ExerciseKey
	state.CurrentExerciseIndex = idx
	state.Online = true
	recomputeLiveTotals(party.ExercisesSnapshot, &state)
	state.UpdatedAt = time.Now().UTC().UnixMilli()

	if err := s.liveStore.SaveMemberState(ctx, partyID, state); err != nil {
		return err
	}

	s.broadcastProgress(partyID, state)
	return nil
}

func (s *PartyService) HandleRestTimerUpdated(ctx context.Context, partyID string, userID uint, input PartyRestTimerInput) error {
	_, state, err := s.loadMutableLiveState(ctx, partyID, userID)
	if err != nil {
		return err
	}

	state.RestEndsAt = input.RestEndsAt
	state.Online = true
	state.UpdatedAt = time.Now().UTC().UnixMilli()

	if err := s.liveStore.SaveMemberState(ctx, partyID, state); err != nil {
		return err
	}

	s.broadcastProgress(partyID, state)
	return nil
}

func (s *PartyService) HandleSyncState(ctx context.Context, partyID string, userID uint, input PartySyncStateInput) error {
	party, state, err := s.loadMutableLiveState(ctx, partyID, userID)
	if err != nil {
		return err
	}

	validKeys := make(map[string]models.PartyExerciseSnapshot, len(party.ExercisesSnapshot))
	for _, ex := range party.ExercisesSnapshot {
		validKeys[ex.ExerciseKey] = ex
	}

	if ex, idx := findPartyExercise(party.ExercisesSnapshot, input.CurrentExerciseKey); ex != nil {
		state.CurrentExerciseKey = ex.ExerciseKey
		state.CurrentExerciseIndex = idx
	}

	state.RestEndsAt = input.RestEndsAt
	sanitized := make(map[string]repositories.PartyLiveExerciseProgress, len(input.ProgressByExercise))
	for key, progress := range input.ProgressByExercise {
		ex, ok := validKeys[key]
		if !ok {
			continue
		}
		if ex.TrackingType == string(models.MachineTrackingTypeDuration) {
			dur := progress.DurationSeconds
			if dur < 0 {
				dur = 0
			}
			sanitized[key] = repositories.PartyLiveExerciseProgress{
				DurationSeconds: dur,
				IsComplete:      dur > 0,
			}
		} else {
			sets := make([]repositories.PartyLiveSetState, 0, len(progress.Sets))
			for _, set := range progress.Sets {
				if strings.TrimSpace(set.Key) == "" {
					continue
				}
				w := 0.0
				if ex.RequiresWeight && set.Weight > 0 {
					w = set.Weight
				}
				r := set.Reps
				if r < 0 {
					r = 0
				}
				sets = append(sets, repositories.PartyLiveSetState{
					Key:       strings.TrimSpace(set.Key),
					Weight:    w,
					Reps:      r,
					Confirmed: set.Confirmed && r > 0 && (!ex.RequiresWeight || w > 0),
				})
			}
			sanitized[key] = repositories.PartyLiveExerciseProgress{
				Sets:       sets,
				IsComplete: countConfirmedSets(sets) >= 3,
			}
		}
	}

	state.ProgressByExercise = sanitized
	state.Online = true
	recomputeLiveTotals(party.ExercisesSnapshot, &state)
	state.UpdatedAt = time.Now().UTC().UnixMilli()

	if err := s.liveStore.SaveMemberState(ctx, partyID, state); err != nil {
		return err
	}

	s.broadcastProgress(partyID, state)
	return nil
}

func (s *PartyService) loadMutableLiveState(ctx context.Context, partyID string, userID uint) (models.WorkoutParty, repositories.PartyLiveMemberState, error) {
	party, err := s.parties.FindByID(partyID)
	if err != nil {
		return models.WorkoutParty{}, repositories.PartyLiveMemberState{}, newPartyError(PartyErrorNotFound, "party nao encontrada")
	}

	if !hasActivePartyMember(party, userID) {
		return models.WorkoutParty{}, repositories.PartyLiveMemberState{}, newPartyError(PartyErrorForbidden, "voce nao pode atualizar esta party")
	}

	existing, err := s.liveStore.GetMemberState(ctx, partyID, userID)
	if err != nil {
		return models.WorkoutParty{}, repositories.PartyLiveMemberState{}, err
	}

	if existing == nil {
		var startedAtMs int64
		if party.StartedAt != nil {
			startedAtMs = party.StartedAt.UnixMilli()
		}
		initial := newInitialLiveMemberState(userID, party.ExercisesSnapshot, startedAtMs)
		return party, initial, nil
	}

	if existing.ProgressByExercise == nil {
		existing.ProgressByExercise = map[string]repositories.PartyLiveExerciseProgress{}
	}

	return party, *existing, nil
}

func (s *PartyService) broadcastProgress(partyID string, state repositories.PartyLiveMemberState) {
	s.broadcast(partyID, realtime.EventPartyMemberProgressUpdated, map[string]any{
		"partyId":   partyID,
		"liveState": state,
	})
}

func findPartyExercise(exercises models.PartyExerciseList, key string) (*models.PartyExerciseSnapshot, int) {
	trimmed := strings.TrimSpace(key)
	for index := range exercises {
		if exercises[index].ExerciseKey == trimmed {
			return &exercises[index], index
		}
	}
	return nil, -1
}

func findMemberName(party models.WorkoutParty, userID uint) string {
	for _, member := range party.Members {
		if member.UserID == userID {
			return member.User.Name
		}
	}
	return ""
}

func countConfirmedSets(sets []repositories.PartyLiveSetState) int {
	count := 0
	for _, set := range sets {
		if set.Confirmed {
			count++
		}
	}
	return count
}

func recomputeLiveTotals(exercises models.PartyExerciseList, state *repositories.PartyLiveMemberState) {
	var volume float64
	var confirmedSets int

	for _, ex := range exercises {
		progress, ok := state.ProgressByExercise[ex.ExerciseKey]
		if !ok {
			continue
		}

		if ex.TrackingType == string(models.MachineTrackingTypeDuration) {
			if progress.DurationSeconds > 0 {
				confirmedSets++
			}
			continue
		}

		for _, set := range progress.Sets {
			if !set.Confirmed {
				continue
			}
			confirmedSets++
			if ex.RequiresWeight && set.Weight > 0 && set.Reps > 0 {
				volume += set.Weight * float64(set.Reps)
			}
		}
	}

	state.TotalVolume = math.Round(volume)
	state.TotalConfirmedSets = confirmedSets
}
