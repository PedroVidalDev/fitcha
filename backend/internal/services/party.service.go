package services

import (
	"context"
	"crypto/rand"
	"errors"
	"fitcha/internal/models"
	"fitcha/internal/repositories"
	"fitcha/pkg/realtime"
	"fmt"
	"math"
	"net/url"
	"strings"
	"time"

	"gorm.io/gorm"
)

const (
	defaultPartyMaxMembers = 6
	minPartyMaxMembers     = 2
	maxPartyMaxMembers     = 8
	partyLobbyTTL          = 45 * time.Minute
	partyActiveTTL         = 4 * time.Hour
	partyInviteTTL         = 15 * time.Minute
	partyCodeAlphabet      = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
	partyCodeLength        = 6
)

type PartyExercisePersonalHistory struct {
	UserMachineID string              `json:"userMachineId,omitempty"`
	LastWeight    *float64            `json:"lastWeight,omitempty"`
	LastSets      []models.HistorySet `json:"lastSets,omitempty"`
	RecordSets    []models.HistorySet `json:"recordSets,omitempty"`
}

type PartySnapshotResult struct {
	Party               models.WorkoutParty
	LiveStates          map[uint]repositories.PartyLiveMemberState
	MyHistoryByExercise map[string]PartyExercisePersonalHistory
}

type FinishPartyExerciseResultInput struct {
	ExerciseKey string
	Sets        []CreateWorkoutSetInput
}

type FinishPartyWorkoutResult struct {
	Party           models.WorkoutParty
	Member          models.WorkoutPartyMember
	SavedEntryCount int
	PartyCompleted  bool
}

type PartyService struct {
	db           *gorm.DB
	parties      repositories.IPartyRepository
	liveStore    repositories.IPartyLiveStore
	friends      repositories.IFriendRepository
	users        repositories.IUserRepository
	workouts     repositories.IWorkoutRepository
	userMachines repositories.IUserMachineRepository
	history      repositories.IHistoryRepository
	historySvc   *HistoryService
	hub          realtime.IHub
}

func NewPartyService(
	db *gorm.DB,
	parties repositories.IPartyRepository,
	liveStore repositories.IPartyLiveStore,
	friends repositories.IFriendRepository,
	users repositories.IUserRepository,
	workouts repositories.IWorkoutRepository,
	userMachines repositories.IUserMachineRepository,
	history repositories.IHistoryRepository,
	historySvc *HistoryService,
	hub realtime.IHub,
) *PartyService {
	return &PartyService{
		db:           db,
		parties:      parties,
		liveStore:    liveStore,
		friends:      friends,
		users:        users,
		workouts:     workouts,
		userMachines: userMachines,
		history:      history,
		historySvc:   historySvc,
		hub:          hub,
	}
}

func generatePartyCode() (string, error) {
	buf := make([]byte, partyCodeLength)
	if _, err := rand.Read(buf); err != nil {
		return "", err
	}

	out := make([]byte, partyCodeLength)
	for i, b := range buf {
		out[i] = partyCodeAlphabet[int(b)%len(partyCodeAlphabet)]
	}
	return string(out), nil
}

func ExtractPartyCode(raw string) string {
	trimmed := strings.TrimSpace(raw)
	if trimmed == "" {
		return ""
	}

	if strings.Contains(trimmed, "://") {
		if parsed, err := url.Parse(trimmed); err == nil {
			if code := strings.TrimSpace(parsed.Query().Get("code")); code != "" {
				return strings.ToUpper(code)
			}
		}
	}

	return strings.ToUpper(trimmed)
}

func (s *PartyService) buildWorkoutSnapshot(hostUserID uint, workoutID uint) (models.Workout, models.PartyExerciseList, error) {
	workout, err := s.workouts.FindByIDAndUserID(workoutID, hostUserID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return models.Workout{}, nil, newPartyError(PartyErrorWorkoutInvalid, "ficha de treino nao encontrada")
		}
		return models.Workout{}, nil, err
	}

	if len(workout.MachineAssignments) == 0 {
		return models.Workout{}, nil, newPartyError(PartyErrorWorkoutEmpty, "adicione ao menos um exercicio na ficha antes de criar a party")
	}

	userMachines, err := s.userMachines.FindByUserID(hostUserID)
	if err != nil {
		return models.Workout{}, nil, err
	}

	machineByID := make(map[string]models.UserMachine, len(userMachines))
	for _, machine := range userMachines {
		machineByID[machine.ID] = machine
	}

	snapshot := make(models.PartyExerciseList, 0, len(workout.MachineAssignments))
	for index, assignment := range workout.MachineAssignments {
		um, exists := machineByID[assignment.UserMachineID]
		if !exists {
			continue
		}

		item := buildPartyExerciseSnapshot(index, um)
		snapshot = append(snapshot, item)
	}

	if len(snapshot) == 0 {
		return models.Workout{}, nil, newPartyError(PartyErrorWorkoutEmpty, "adicione ao menos um exercicio na ficha antes de criar a party")
	}

	return workout, snapshot, nil
}

func buildPartyExerciseSnapshot(position int, um models.UserMachine) models.PartyExerciseSnapshot {
	name := um.Name
	description := um.Description
	photo := um.Photo
	categoryKey := um.CategoryKey
	substitutionGroup := ""
	instructions := []string{}
	images := []string{}
	catalogMachineID := ""

	if um.Machine != nil {
		catalogMachineID = um.Machine.ID
		if strings.TrimSpace(um.Machine.Name) != "" {
			name = um.Machine.Name
		}
		if strings.TrimSpace(description) == "" {
			description = um.Machine.Description
		}
		if strings.TrimSpace(photo) == "" {
			photo = um.Machine.Photo
		}
		if strings.TrimSpace(um.Machine.CategoryKey) != "" {
			categoryKey = um.Machine.CategoryKey
		}
		substitutionGroup = um.Machine.SubstitutionGroup
		if len(um.Machine.Instructions) > 0 {
			instructions = append(instructions, um.Machine.Instructions...)
		}
		for _, img := range um.Machine.Images {
			if strings.TrimSpace(img.URL) != "" {
				images = append(images, img.URL)
			}
		}
	}

	return models.PartyExerciseSnapshot{
		ExerciseKey:       fmt.Sprintf("ex_%d_%s", position+1, um.ID),
		Position:          position,
		HostUserMachineID: um.ID,
		CatalogMachineID:  catalogMachineID,
		Name:              name,
		Description:       description,
		Instructions:      instructions,
		Photo:             photo,
		Images:            images,
		CategoryKey:       categoryKey,
		SubstitutionGroup: substitutionGroup,
		TrackingType:      um.EffectiveTrackingType(),
		RequiresWeight:    um.EffectiveRequiresWeight(),
	}
}

func (s *PartyService) CreateParty(ctx context.Context, hostUserID uint, workoutID uint, maxMembers int) (PartySnapshotResult, error) {
	if _, err := s.parties.ExpireStaleParties(time.Now().UTC()); err != nil {
		return PartySnapshotResult{}, err
	}

	existingActive, err := s.parties.FindActiveByUserID(hostUserID)
	if err != nil {
		return PartySnapshotResult{}, err
	}
	if existingActive != nil {
		return PartySnapshotResult{}, newPartyError(PartyErrorAlreadyActive, "voce ja esta em uma party ativa")
	}

	if maxMembers == 0 {
		maxMembers = defaultPartyMaxMembers
	}
	if maxMembers < minPartyMaxMembers || maxMembers > maxPartyMaxMembers {
		return PartySnapshotResult{}, newPartyError(PartyErrorInvalidPayload, "limite de participantes deve ser entre 2 e 8")
	}

	workout, snapshot, err := s.buildWorkoutSnapshot(hostUserID, workoutID)
	if err != nil {
		return PartySnapshotResult{}, err
	}

	partyID, err := generateID()
	if err != nil {
		return PartySnapshotResult{}, err
	}

	code, err := generatePartyCode()
	if err != nil {
		return PartySnapshotResult{}, err
	}

	now := time.Now().UTC()
	hostWorkoutID := workout.ID
	party := models.WorkoutParty{
		ID:                partyID,
		Code:              code,
		HostUserID:        hostUserID,
		HostWorkoutID:     &hostWorkoutID,
		WorkoutTitle:      workout.Title,
		ExercisesSnapshot: snapshot,
		Status:            models.PartyStatusLobby,
		MaxMembers:        maxMembers,
		ExpiresAt:         now.Add(partyLobbyTTL),
	}

	hostMember := models.WorkoutPartyMember{
		PartyID:  partyID,
		UserID:   hostUserID,
		Role:     models.PartyRoleHost,
		Status:   models.PartyMemberStatusJoined,
		JoinedAt: now,
	}

	created, err := s.parties.Create(party, hostMember)
	if err != nil {
		return PartySnapshotResult{}, err
	}

	initialState := newInitialLiveMemberState(hostUserID, snapshot, 0)
	_ = s.liveStore.SaveMemberState(ctx, created.ID, initialState)

	return s.buildSnapshotResult(ctx, created, hostUserID)
}

func (s *PartyService) GetActiveParty(ctx context.Context, userID uint) (*PartySnapshotResult, error) {
	_, _ = s.parties.ExpireStaleParties(time.Now().UTC())

	party, err := s.parties.FindActiveByUserID(userID)
	if err != nil {
		return nil, err
	}
	if party == nil {
		return nil, nil
	}

	snapshot, err := s.buildSnapshotResult(ctx, *party, userID)
	if err != nil {
		return nil, err
	}

	return &snapshot, nil
}

func (s *PartyService) GetPartySnapshot(ctx context.Context, userID uint, partyID string) (PartySnapshotResult, error) {
	party, err := s.parties.FindByID(partyID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return PartySnapshotResult{}, newPartyError(PartyErrorNotFound, "party nao encontrada")
		}
		return PartySnapshotResult{}, err
	}

	if !hasPartyMember(party, userID, true) {
		return PartySnapshotResult{}, newPartyError(PartyErrorForbidden, "voce nao participa desta party")
	}

	return s.buildSnapshotResult(ctx, party, userID)
}

func (s *PartyService) UpdatePartyWorkout(ctx context.Context, hostUserID uint, partyID string, workoutID uint) (PartySnapshotResult, error) {
	party, err := s.parties.FindByID(partyID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return PartySnapshotResult{}, newPartyError(PartyErrorNotFound, "party nao encontrada")
		}
		return PartySnapshotResult{}, err
	}

	if party.HostUserID != hostUserID {
		return PartySnapshotResult{}, newPartyError(PartyErrorForbidden, "apenas o host pode alterar a ficha da party")
	}
	if party.Status != models.PartyStatusLobby {
		return PartySnapshotResult{}, newPartyError(PartyErrorInvalidState, "nao e possivel trocar a ficha apos o inicio do treino")
	}

	workout, snapshot, err := s.buildWorkoutSnapshot(hostUserID, workoutID)
	if err != nil {
		return PartySnapshotResult{}, err
	}

	hostWorkoutID := workout.ID
	party.HostWorkoutID = &hostWorkoutID
	party.WorkoutTitle = workout.Title
	party.ExercisesSnapshot = snapshot
	party.ExpiresAt = time.Now().UTC().Add(partyLobbyTTL)

	updated, err := s.parties.Update(party)
	if err != nil {
		return PartySnapshotResult{}, err
	}

	s.broadcast(updated.ID, realtime.EventPartyWorkoutChanged, map[string]any{
		"partyId":      updated.ID,
		"workoutTitle": updated.WorkoutTitle,
		"exercises":    updated.ExercisesSnapshot,
	})

	return s.buildSnapshotResult(ctx, updated, hostUserID)
}

func (s *PartyService) InviteFriends(ctx context.Context, inviterUserID uint, partyID string, friendIDs []uint) ([]models.WorkoutPartyInvite, error) {
	if len(friendIDs) == 0 {
		return []models.WorkoutPartyInvite{}, newPartyError(PartyErrorInvalidPayload, "selecione ao menos um amigo para convidar")
	}

	party, err := s.parties.FindByID(partyID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return nil, newPartyError(PartyErrorNotFound, "party nao encontrada")
		}
		return nil, err
	}

	if !party.IsOpen() || party.ExpiresAt.Before(time.Now().UTC()) {
		return nil, newPartyError(PartyErrorClosed, "esta party ja foi encerrada")
	}

	if !hasActivePartyMember(party, inviterUserID) {
		return nil, newPartyError(PartyErrorForbidden, "voce nao participa desta party")
	}

	now := time.Now().UTC()
	seen := map[uint]struct{}{}
	createdInvites := make([]models.WorkoutPartyInvite, 0, len(friendIDs))

	for _, friendID := range friendIDs {
		if friendID == 0 || friendID == inviterUserID {
			continue
		}
		if _, dup := seen[friendID]; dup {
			continue
		}
		seen[friendID] = struct{}{}

		areFriends, _, err := s.friends.AreFriends(inviterUserID, friendID)
		if err != nil {
			return nil, err
		}
		if !areFriends {
			return nil, newPartyError(PartyErrorNotFriends, "voce so pode convidar amigos adicionados")
		}

		if hasActivePartyMember(party, friendID) {
			continue
		}

		existingInvite, err := s.parties.FindPendingInvite(party.ID, friendID, now)
		if err != nil {
			return nil, err
		}
		if existingInvite != nil {
			createdInvites = append(createdInvites, *existingInvite)
			continue
		}

		inviteID, err := generateID()
		if err != nil {
			return nil, err
		}

		invite, err := s.parties.CreateInvite(models.WorkoutPartyInvite{
			ID:            inviteID,
			PartyID:       party.ID,
			InviterUserID: inviterUserID,
			InviteeUserID: friendID,
			Status:        models.PartyInviteStatusPending,
			ExpiresAt:     now.Add(partyInviteTTL),
		})
		if err != nil {
			return nil, err
		}

		createdInvites = append(createdInvites, invite)

		s.notifyUser(friendID, realtime.EventPartyInviteReceived, map[string]any{
			"inviteId":      invite.ID,
			"partyId":       party.ID,
			"partyCode":     party.Code,
			"partyStatus":   party.Status,
			"workoutTitle":  party.WorkoutTitle,
			"exerciseCount": len(party.ExercisesSnapshot),
			"memberCount":   countActivePartyMembers(party),
			"maxMembers":    party.MaxMembers,
			"inviter": map[string]any{
				"id":     invite.InviterUser.ID,
				"name":   invite.InviterUser.Name,
				"avatar": invite.InviterUser.Avatar,
			},
			"expiresAt": invite.ExpiresAt,
		})
	}

	return createdInvites, nil
}

func (s *PartyService) ListPendingInvites(_ context.Context, userID uint) ([]models.WorkoutPartyInvite, error) {
	return s.parties.ListPendingInvitesByUserID(userID, time.Now().UTC())
}

func (s *PartyService) DeclineInvite(_ context.Context, userID uint, inviteID string) error {
	invite, err := s.parties.FindInviteByID(inviteID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return newPartyError(PartyErrorInviteNotFound, "convite nao encontrado")
		}
		return err
	}

	if invite.InviteeUserID != userID {
		return newPartyError(PartyErrorForbidden, "este convite nao pertence a voce")
	}

	if invite.Status != models.PartyInviteStatusPending {
		return nil
	}

	return s.parties.UpdateInviteStatus(invite.ID, models.PartyInviteStatusDeclined)
}

func (s *PartyService) JoinParty(ctx context.Context, userID uint, partyID string) (PartySnapshotResult, error) {
	party, err := s.parties.FindByID(partyID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return PartySnapshotResult{}, newPartyError(PartyErrorNotFound, "party nao encontrada")
		}
		return PartySnapshotResult{}, err
	}

	return s.joinPartyRecord(ctx, userID, party, false)
}

func (s *PartyService) JoinPartyByCode(ctx context.Context, userID uint, rawCode string) (PartySnapshotResult, error) {
	code := ExtractPartyCode(rawCode)
	if code == "" {
		return PartySnapshotResult{}, newPartyError(PartyErrorInvalidPayload, "informe o codigo da party")
	}

	party, err := s.parties.FindByCode(code)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return PartySnapshotResult{}, newPartyError(PartyErrorNotFound, "party nao encontrada para este codigo")
		}
		return PartySnapshotResult{}, err
	}

	return s.joinPartyRecord(ctx, userID, party, true)
}

func (s *PartyService) joinPartyRecord(ctx context.Context, userID uint, party models.WorkoutParty, byCode bool) (PartySnapshotResult, error) {
	now := time.Now().UTC()
	if !party.IsOpen() || party.ExpiresAt.Before(now) {
		return PartySnapshotResult{}, newPartyError(PartyErrorClosed, "esta party ja foi encerrada")
	}

	if hasActivePartyMember(party, userID) {
		return s.buildSnapshotResult(ctx, party, userID)
	}

	existingActive, err := s.parties.FindActiveByUserID(userID)
	if err != nil {
		return PartySnapshotResult{}, err
	}
	if existingActive != nil && existingActive.ID != party.ID {
		return PartySnapshotResult{}, newPartyError(PartyErrorAlreadyActive, "voce ja esta em outra party ativa")
	}

	if countActivePartyMembers(party) >= party.MaxMembers {
		return PartySnapshotResult{}, newPartyError(PartyErrorFull, "esta party atingiu o limite de participantes")
	}

	pendingInvite, err := s.parties.FindPendingInvite(party.ID, userID, now)
	if err != nil {
		return PartySnapshotResult{}, err
	}

	if pendingInvite == nil {
		areFriendsWithHost, _, err := s.friends.AreFriends(userID, party.HostUserID)
		if err != nil {
			return PartySnapshotResult{}, err
		}
		if !areFriendsWithHost {
			if byCode {
				return PartySnapshotResult{}, newPartyError(PartyErrorNotFriends, "adicione o host como amigo para entrar nesta party")
			}
			return PartySnapshotResult{}, newPartyError(PartyErrorForbidden, "voce precisa de um convite valido ou ser amigo do host")
		}
	}

	memberStatus := models.PartyMemberStatusJoined
	var liveStartedAt int64
	if party.Status == models.PartyStatusActive {
		memberStatus = models.PartyMemberStatusTraining
		liveStartedAt = now.UnixMilli()
	}

	member, err := s.parties.UpsertMember(models.WorkoutPartyMember{
		PartyID:  party.ID,
		UserID:   userID,
		Role:     models.PartyRoleMember,
		Status:   memberStatus,
		JoinedAt: now,
	})
	if err != nil {
		return PartySnapshotResult{}, err
	}

	if pendingInvite != nil {
		_ = s.parties.UpdateInviteStatus(pendingInvite.ID, models.PartyInviteStatusAccepted)
	}

	liveState := newInitialLiveMemberState(userID, party.ExercisesSnapshot, liveStartedAt)
	_ = s.liveStore.SaveMemberState(ctx, party.ID, liveState)

	updatedParty, err := s.parties.FindByID(party.ID)
	if err != nil {
		return PartySnapshotResult{}, err
	}

	s.broadcast(updatedParty.ID, realtime.EventPartyMemberJoined, map[string]any{
		"partyId": updatedParty.ID,
		"member": map[string]any{
			"userId":   member.UserID,
			"name":     member.User.Name,
			"avatar":   member.User.Avatar,
			"role":     member.Role,
			"status":   member.Status,
			"joinedAt": member.JoinedAt,
		},
		"liveState": liveState,
	})

	return s.buildSnapshotResult(ctx, updatedParty, userID)
}

func (s *PartyService) StartParty(ctx context.Context, hostUserID uint, partyID string) (PartySnapshotResult, error) {
	party, err := s.parties.FindByID(partyID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return PartySnapshotResult{}, newPartyError(PartyErrorNotFound, "party nao encontrada")
		}
		return PartySnapshotResult{}, err
	}

	if party.HostUserID != hostUserID {
		return PartySnapshotResult{}, newPartyError(PartyErrorForbidden, "apenas o host pode iniciar o treino da party")
	}

	if party.Status == models.PartyStatusActive {
		return s.buildSnapshotResult(ctx, party, hostUserID)
	}
	if party.Status != models.PartyStatusLobby {
		return PartySnapshotResult{}, newPartyError(PartyErrorClosed, "esta party ja foi encerrada")
	}

	now := time.Now().UTC()
	party.Status = models.PartyStatusActive
	party.StartedAt = &now
	party.ExpiresAt = now.Add(partyActiveTTL)

	if err := s.parties.UpdateMembersStatusByPartyID(party.ID, models.PartyMemberStatusJoined, models.PartyMemberStatusTraining); err != nil {
		return PartySnapshotResult{}, err
	}

	updated, err := s.parties.Update(party)
	if err != nil {
		return PartySnapshotResult{}, err
	}

	startedAtMs := now.UnixMilli()
	for _, member := range updated.Members {
		if member.Status != models.PartyMemberStatusTraining {
			continue
		}
		state := newInitialLiveMemberState(member.UserID, updated.ExercisesSnapshot, startedAtMs)
		state.Online = s.isOnline(updated.ID, member.UserID)
		_ = s.liveStore.SaveMemberState(ctx, updated.ID, state)
	}

	s.broadcast(updated.ID, realtime.EventPartyStarted, map[string]any{
		"partyId":   updated.ID,
		"startedAt": now,
		"status":    updated.Status,
	})

	return s.buildSnapshotResult(ctx, updated, hostUserID)
}

func (s *PartyService) FinishPartyWorkout(
	ctx context.Context,
	userID uint,
	partyID string,
	results []FinishPartyExerciseResultInput,
	durationSeconds int,
) (FinishPartyWorkoutResult, error) {
	party, err := s.parties.FindByID(partyID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return FinishPartyWorkoutResult{}, newPartyError(PartyErrorNotFound, "party nao encontrada")
		}
		return FinishPartyWorkoutResult{}, err
	}

	member, err := s.parties.FindMember(party.ID, userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return FinishPartyWorkoutResult{}, newPartyError(PartyErrorForbidden, "voce nao participa desta party")
		}
		return FinishPartyWorkoutResult{}, err
	}

	if member.Status == models.PartyMemberStatusFinished {
		return FinishPartyWorkoutResult{
			Party:          party,
			Member:         member,
			PartyCompleted: party.Status == models.PartyStatusCompleted,
		}, nil
	}

	if member.Status == models.PartyMemberStatusLeft {
		return FinishPartyWorkoutResult{}, newPartyError(PartyErrorInvalidState, "voce ja saiu desta party")
	}

	exerciseByKey := make(map[string]models.PartyExerciseSnapshot, len(party.ExercisesSnapshot))
	for _, ex := range party.ExercisesSnapshot {
		exerciseByKey[ex.ExerciseKey] = ex
	}

	historyInputs := make([]CreateWorkoutResultInput, 0, len(results))
	var summaryVolume float64
	var summarySets int

	for _, item := range results {
		ex, exists := exerciseByKey[strings.TrimSpace(item.ExerciseKey)]
		if !exists {
			return FinishPartyWorkoutResult{}, newPartyError(PartyErrorInvalidPayload, "exercicio invalido para esta party")
		}

		resolvedInput, err := s.resolveHistoryInputForExercise(userID, party.HostUserID, ex, item.Sets)
		if err != nil {
			return FinishPartyWorkoutResult{}, err
		}
		historyInputs = append(historyInputs, resolvedInput)

		if ex.TrackingType == string(models.MachineTrackingTypeDuration) {
			summarySets += len(item.Sets)
		} else {
			for _, set := range item.Sets {
				summarySets++
				if ex.RequiresWeight && set.Weight > 0 && set.Reps > 0 {
					summaryVolume += set.Weight * float64(set.Reps)
				}
			}
		}
	}

	savedEntryCount := 0
	if len(historyInputs) > 0 && s.historySvc != nil {
		entries, err := s.historySvc.CreateWorkout(userID, historyInputs)
		if err != nil {
			return FinishPartyWorkoutResult{}, err
		}
		savedEntryCount = len(entries)
	}

	now := time.Now().UTC()
	if durationSeconds <= 0 && party.StartedAt != nil {
		durationSeconds = int(now.Sub(*party.StartedAt).Seconds())
	}
	if durationSeconds < 0 {
		durationSeconds = 0
	}

	member.Status = models.PartyMemberStatusFinished
	member.SummaryVolume = math.Round(summaryVolume)
	member.SummarySets = summarySets
	member.SummaryDurationSeconds = durationSeconds
	member.FinishedAt = &now

	updatedMember, err := s.parties.UpdateMember(member)
	if err != nil {
		return FinishPartyWorkoutResult{}, err
	}

	updatedParty, err := s.parties.FindByID(party.ID)
	if err != nil {
		return FinishPartyWorkoutResult{}, err
	}

	s.broadcast(updatedParty.ID, realtime.EventPartyMemberFinished, map[string]any{
		"partyId":                updatedParty.ID,
		"userId":                 updatedMember.UserID,
		"summaryVolume":          updatedMember.SummaryVolume,
		"summarySets":            updatedMember.SummarySets,
		"summaryDurationSeconds": updatedMember.SummaryDurationSeconds,
		"finishedAt":             updatedMember.FinishedAt,
	})

	partyCompleted := false
	if shouldCompleteParty(updatedParty) {
		updatedParty.Status = models.PartyStatusCompleted
		updatedParty.EndedAt = &now
		if persisted, saveErr := s.parties.Update(updatedParty); saveErr == nil {
			updatedParty = persisted
		}
		_ = s.parties.ExpireInvitesByPartyID(updatedParty.ID)
		partyCompleted = true

		s.broadcast(updatedParty.ID, realtime.EventPartyCompleted, map[string]any{
			"partyId": updatedParty.ID,
			"endedAt": now,
		})
	}

	return FinishPartyWorkoutResult{
		Party:           updatedParty,
		Member:          updatedMember,
		SavedEntryCount: savedEntryCount,
		PartyCompleted:  partyCompleted,
	}, nil
}

func (s *PartyService) resolveHistoryInputForExercise(
	userID uint,
	hostUserID uint,
	ex models.PartyExerciseSnapshot,
	sets []CreateWorkoutSetInput,
) (CreateWorkoutResultInput, error) {
	if ex.CatalogMachineID != "" {
		return CreateWorkoutResultInput{
			CatalogMachineID: ex.CatalogMachineID,
			Sets:             sets,
		}, nil
	}

	if userID == hostUserID && ex.HostUserMachineID != "" {
		if _, err := s.userMachines.FindByIDAndUserID(ex.HostUserMachineID, userID); err == nil {
			return CreateWorkoutResultInput{
				MachineID: ex.HostUserMachineID,
				Sets:      sets,
			}, nil
		}
	}

	// Guest finishing a host's custom exercise: reuse or create a mirrored custom UserMachine for the guest.
	existingMachines, err := s.userMachines.FindByUserID(userID)
	if err != nil {
		return CreateWorkoutResultInput{}, err
	}
	for _, existing := range existingMachines {
		if existing.MachineID == nil &&
			strings.EqualFold(strings.TrimSpace(existing.Name), strings.TrimSpace(ex.Name)) &&
			existing.CategoryKey == ex.CategoryKey &&
			existing.EffectiveTrackingType() == ex.TrackingType {
			return CreateWorkoutResultInput{
				MachineID: existing.ID,
				Sets:      sets,
			}, nil
		}
	}

	newID, err := generateID()
	if err != nil {
		return CreateWorkoutResultInput{}, err
	}

	created, err := s.userMachines.Create(models.UserMachine{
		ID:             newID,
		UserID:         userID,
		Name:           ex.Name,
		Description:    ex.Description,
		Photo:          ex.Photo,
		CategoryKey:    ex.CategoryKey,
		TrackingType:   ex.TrackingType,
		RequiresWeight: ex.RequiresWeight,
	})
	if err != nil {
		return CreateWorkoutResultInput{}, err
	}

	return CreateWorkoutResultInput{
		MachineID: created.ID,
		Sets:      sets,
	}, nil
}

func (s *PartyService) LeaveParty(ctx context.Context, userID uint, partyID string) (models.WorkoutParty, error) {
	party, err := s.parties.FindByID(partyID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return models.WorkoutParty{}, newPartyError(PartyErrorNotFound, "party nao encontrada")
		}
		return models.WorkoutParty{}, err
	}

	member, err := s.parties.FindMember(party.ID, userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return models.WorkoutParty{}, newPartyError(PartyErrorForbidden, "voce nao participa desta party")
		}
		return models.WorkoutParty{}, err
	}

	if member.Status == models.PartyMemberStatusLeft {
		return party, nil
	}

	now := time.Now().UTC()
	member.Status = models.PartyMemberStatusLeft
	member.LeftAt = &now
	if _, err := s.parties.UpdateMember(member); err != nil {
		return models.WorkoutParty{}, err
	}

	updatedParty, err := s.parties.FindByID(party.ID)
	if err != nil {
		return models.WorkoutParty{}, err
	}

	s.broadcast(updatedParty.ID, realtime.EventPartyMemberLeft, map[string]any{
		"partyId": updatedParty.ID,
		"userId":  userID,
	})

	remainingActive := activeMembersOf(updatedParty)
	if len(remainingActive) == 0 {
		hasFinished := false
		for _, m := range updatedParty.Members {
			if m.Status == models.PartyMemberStatusFinished {
				hasFinished = true
				break
			}
		}

		if hasFinished {
			updatedParty.Status = models.PartyStatusCompleted
		} else {
			updatedParty.Status = models.PartyStatusCancelled
		}
		updatedParty.EndedAt = &now
		if saved, saveErr := s.parties.Update(updatedParty); saveErr == nil {
			updatedParty = saved
		}
		_ = s.parties.ExpireInvitesByPartyID(updatedParty.ID)
		_ = s.liveStore.DeleteParty(ctx, updatedParty.ID)

		if hasFinished {
			s.broadcast(updatedParty.ID, realtime.EventPartyCompleted, map[string]any{
				"partyId": updatedParty.ID,
				"endedAt": now,
			})
		}

		return updatedParty, nil
	}

	if updatedParty.HostUserID == userID {
		nextHost := remainingActive[0]
		nextHost.Role = models.PartyRoleHost
		_, _ = s.parties.UpdateMember(nextHost)

		updatedParty.HostUserID = nextHost.UserID
		if saved, saveErr := s.parties.Update(updatedParty); saveErr == nil {
			updatedParty = saved
		}

		s.broadcast(updatedParty.ID, realtime.EventPartyHostTransferred, map[string]any{
			"partyId":       updatedParty.ID,
			"newHostUserId": nextHost.UserID,
			"newHostName":   nextHost.User.Name,
		})
	}

	return updatedParty, nil
}

func (s *PartyService) ExpireStaleParties(ctx context.Context) (int, error) {
	expiredIDs, err := s.parties.ExpireStaleParties(time.Now().UTC())
	if err != nil {
		return 0, err
	}

	for _, id := range expiredIDs {
		_ = s.liveStore.DeleteParty(ctx, id)
	}

	return len(expiredIDs), nil
}

func (s *PartyService) buildSnapshotResult(ctx context.Context, party models.WorkoutParty, requestingUserID uint) (PartySnapshotResult, error) {
	liveStates, err := s.liveStore.GetAllMemberStates(ctx, party.ID)
	if err != nil {
		liveStates = map[uint]repositories.PartyLiveMemberState{}
	}

	for _, member := range party.Members {
		state, exists := liveStates[member.UserID]
		if !exists {
			var startedAtMs int64
			if party.StartedAt != nil {
				startedAtMs = party.StartedAt.UnixMilli()
			}
			state = newInitialLiveMemberState(member.UserID, party.ExercisesSnapshot, startedAtMs)
		}
		state.Online = s.isOnline(party.ID, member.UserID)
		liveStates[member.UserID] = state
	}

	myHistory := s.resolvePersonalExerciseHistory(party, requestingUserID)

	return PartySnapshotResult{
		Party:               party,
		LiveStates:          liveStates,
		MyHistoryByExercise: myHistory,
	}, nil
}

func (s *PartyService) resolvePersonalExerciseHistory(party models.WorkoutParty, userID uint) map[string]PartyExercisePersonalHistory {
	result := map[string]PartyExercisePersonalHistory{}
	if userID == 0 || s.userMachines == nil || s.history == nil {
		return result
	}

	userMachines, err := s.userMachines.FindByUserID(userID)
	if err != nil || len(userMachines) == 0 {
		return result
	}

	byCatalogID := make(map[string]models.UserMachine, len(userMachines))
	byID := make(map[string]models.UserMachine, len(userMachines))
	for _, um := range userMachines {
		byID[um.ID] = um
		if um.MachineID != nil && *um.MachineID != "" {
			byCatalogID[*um.MachineID] = um
		}
	}

	summaryData, err := s.history.FindSummaryDataByUserID(userID, 1)
	if err != nil {
		return result
	}

	summaryByMachine := make(map[string]repositories.MachineHistorySummaryData, len(summaryData.Machines))
	for _, item := range summaryData.Machines {
		summaryByMachine[item.MachineID] = item
	}

	for _, ex := range party.ExercisesSnapshot {
		var matched models.UserMachine
		var ok bool

		if ex.CatalogMachineID != "" {
			matched, ok = byCatalogID[ex.CatalogMachineID]
		} else if userID == party.HostUserID && ex.HostUserMachineID != "" {
			matched, ok = byID[ex.HostUserMachineID]
		}
		if !ok {
			continue
		}

		item := PartyExercisePersonalHistory{
			UserMachineID: matched.ID,
		}

		if mSummary, hasSummary := summaryByMachine[matched.ID]; hasSummary {
			if len(mSummary.RecentIDs) > 0 {
				latestID := mSummary.RecentIDs[len(mSummary.RecentIDs)-1]
				if entry, exists := summaryData.EntriesByID[latestID]; exists {
					item.LastSets = entry.Sets
				}
			}
			if mSummary.RecordID != "" {
				if entry, exists := summaryData.EntriesByID[mSummary.RecordID]; exists {
					item.RecordSets = entry.Sets
				}
			}

			sourceSets := item.LastSets
			if len(sourceSets) == 0 {
				sourceSets = item.RecordSets
			}
			if maxWeight := maxWeightFromHistorySets(sourceSets); maxWeight > 0 {
				w := maxWeight
				item.LastWeight = &w
			}
		}

		result[ex.ExerciseKey] = item
	}

	return result
}

func maxWeightFromHistorySets(sets []models.HistorySet) float64 {
	var maxW float64
	for _, set := range sets {
		if set.Weight > maxW {
			maxW = set.Weight
		}
	}
	return maxW
}

func hasPartyMember(party models.WorkoutParty, userID uint, includeLeft bool) bool {
	for _, member := range party.Members {
		if member.UserID != userID {
			continue
		}
		if includeLeft || member.Status != models.PartyMemberStatusLeft {
			return true
		}
	}
	return false
}

func hasActivePartyMember(party models.WorkoutParty, userID uint) bool {
	for _, member := range party.Members {
		if member.UserID == userID && (member.Status == models.PartyMemberStatusJoined || member.Status == models.PartyMemberStatusTraining) {
			return true
		}
	}
	return false
}

func activeMembersOf(party models.WorkoutParty) []models.WorkoutPartyMember {
	out := make([]models.WorkoutPartyMember, 0, len(party.Members))
	for _, member := range party.Members {
		if member.Status == models.PartyMemberStatusJoined || member.Status == models.PartyMemberStatusTraining {
			out = append(out, member)
		}
	}
	return out
}

func countActivePartyMembers(party models.WorkoutParty) int {
	return len(activeMembersOf(party))
}

func shouldCompleteParty(party models.WorkoutParty) bool {
	hasFinished := false
	for _, member := range party.Members {
		if member.Status == models.PartyMemberStatusJoined || member.Status == models.PartyMemberStatusTraining {
			return false
		}
		if member.Status == models.PartyMemberStatusFinished {
			hasFinished = true
		}
	}
	return hasFinished
}

func (s *PartyService) isOnline(partyID string, userID uint) bool {
	if s.hub == nil {
		return false
	}
	return s.hub.IsUserOnlineInParty(partyID, userID)
}

func (s *PartyService) broadcast(partyID string, eventType string, payload any) {
	if s.hub == nil {
		return
	}
	env, err := realtime.NewEnvelope(eventType, payload, "")
	if err != nil {
		return
	}
	s.hub.BroadcastParty(partyID, env)
}

func (s *PartyService) notifyUser(userID uint, eventType string, payload any) {
	if s.hub == nil {
		return
	}
	env, err := realtime.NewEnvelope(eventType, payload, "")
	if err != nil {
		return
	}
	s.hub.NotifyUser(userID, env)
}
