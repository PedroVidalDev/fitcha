package services

import (
	"context"
	"fitcha/internal/models"
	"fitcha/internal/repositories"
	"fitcha/pkg/realtime"
	"strings"
	"testing"
	"time"

	"gorm.io/gorm"
)

type stubPartyRepo struct {
	parties map[string]models.WorkoutParty
	invites map[string]models.WorkoutPartyInvite
	users   map[uint]models.User
}

func newStubPartyRepo(users map[uint]models.User) *stubPartyRepo {
	return &stubPartyRepo{
		parties: map[string]models.WorkoutParty{},
		invites: map[string]models.WorkoutPartyInvite{},
		users:   users,
	}
}

func (r *stubPartyRepo) hydrateParty(p models.WorkoutParty) models.WorkoutParty {
	if u, ok := r.users[p.HostUserID]; ok {
		p.HostUser = u
	}
	members := make([]models.WorkoutPartyMember, len(p.Members))
	for i, m := range p.Members {
		if u, ok := r.users[m.UserID]; ok {
			m.User = u
		}
		members[i] = m
	}
	p.Members = members
	return p
}

func (r *stubPartyRepo) Create(party models.WorkoutParty, hostMember models.WorkoutPartyMember) (models.WorkoutParty, error) {
	party.Members = []models.WorkoutPartyMember{hostMember}
	r.parties[party.ID] = party
	return r.hydrateParty(party), nil
}

func (r *stubPartyRepo) FindByID(partyID string) (models.WorkoutParty, error) {
	p, ok := r.parties[partyID]
	if !ok {
		return models.WorkoutParty{}, gorm.ErrRecordNotFound
	}
	return r.hydrateParty(p), nil
}

func (r *stubPartyRepo) FindByCode(code string) (models.WorkoutParty, error) {
	upper := strings.ToUpper(strings.TrimSpace(code))
	for _, p := range r.parties {
		if strings.ToUpper(p.Code) == upper {
			return r.hydrateParty(p), nil
		}
	}
	return models.WorkoutParty{}, gorm.ErrRecordNotFound
}

func (r *stubPartyRepo) FindActiveByUserID(userID uint) (*models.WorkoutParty, error) {
	now := time.Now().UTC()
	for _, p := range r.parties {
		if !p.IsOpen() || !p.ExpiresAt.After(now) {
			continue
		}
		for _, m := range p.Members {
			if m.UserID == userID && (m.Status == models.PartyMemberStatusJoined || m.Status == models.PartyMemberStatusTraining) {
				hydrated := r.hydrateParty(p)
				return &hydrated, nil
			}
		}
	}
	return nil, nil
}

func (r *stubPartyRepo) Update(party models.WorkoutParty) (models.WorkoutParty, error) {
	existing := r.parties[party.ID]
	party.Members = existing.Members
	r.parties[party.ID] = party
	return r.hydrateParty(party), nil
}

func (r *stubPartyRepo) FindMember(partyID string, userID uint) (models.WorkoutPartyMember, error) {
	p, ok := r.parties[partyID]
	if !ok {
		return models.WorkoutPartyMember{}, gorm.ErrRecordNotFound
	}
	for _, m := range p.Members {
		if m.UserID == userID {
			if u, exists := r.users[m.UserID]; exists {
				m.User = u
			}
			return m, nil
		}
	}
	return models.WorkoutPartyMember{}, gorm.ErrRecordNotFound
}

func (r *stubPartyRepo) UpsertMember(member models.WorkoutPartyMember) (models.WorkoutPartyMember, error) {
	p := r.parties[member.PartyID]
	replaced := false
	for i, existing := range p.Members {
		if existing.UserID == member.UserID {
			p.Members[i] = member
			replaced = true
			break
		}
	}
	if !replaced {
		p.Members = append(p.Members, member)
	}
	r.parties[member.PartyID] = p
	return r.FindMember(member.PartyID, member.UserID)
}

func (r *stubPartyRepo) UpdateMember(member models.WorkoutPartyMember) (models.WorkoutPartyMember, error) {
	return r.UpsertMember(member)
}

func (r *stubPartyRepo) UpdateMembersStatusByPartyID(partyID string, fromStatus string, toStatus string) error {
	p := r.parties[partyID]
	for i := range p.Members {
		if p.Members[i].Status == fromStatus {
			p.Members[i].Status = toStatus
		}
	}
	r.parties[partyID] = p
	return nil
}

func (r *stubPartyRepo) CreateInvite(invite models.WorkoutPartyInvite) (models.WorkoutPartyInvite, error) {
	r.invites[invite.ID] = invite
	return r.FindInviteByID(invite.ID)
}

func (r *stubPartyRepo) FindInviteByID(inviteID string) (models.WorkoutPartyInvite, error) {
	inv, ok := r.invites[inviteID]
	if !ok {
		return models.WorkoutPartyInvite{}, gorm.ErrRecordNotFound
	}
	if p, ok := r.parties[inv.PartyID]; ok {
		inv.Party = r.hydrateParty(p)
	}
	if u, ok := r.users[inv.InviterUserID]; ok {
		inv.InviterUser = u
	}
	if u, ok := r.users[inv.InviteeUserID]; ok {
		inv.InviteeUser = u
	}
	return inv, nil
}

func (r *stubPartyRepo) FindPendingInvite(partyID string, inviteeUserID uint, now time.Time) (*models.WorkoutPartyInvite, error) {
	for _, inv := range r.invites {
		if inv.PartyID == partyID && inv.InviteeUserID == inviteeUserID &&
			inv.Status == models.PartyInviteStatusPending && inv.ExpiresAt.After(now) {
			hydrated, _ := r.FindInviteByID(inv.ID)
			return &hydrated, nil
		}
	}
	return nil, nil
}

func (r *stubPartyRepo) ListPendingInvitesByUserID(userID uint, now time.Time) ([]models.WorkoutPartyInvite, error) {
	out := []models.WorkoutPartyInvite{}
	for _, inv := range r.invites {
		if inv.InviteeUserID != userID || inv.Status != models.PartyInviteStatusPending || !inv.ExpiresAt.After(now) {
			continue
		}
		p, ok := r.parties[inv.PartyID]
		if !ok || !p.IsOpen() || !p.ExpiresAt.After(now) {
			continue
		}
		hydrated, _ := r.FindInviteByID(inv.ID)
		out = append(out, hydrated)
	}
	return out, nil
}

func (r *stubPartyRepo) UpdateInviteStatus(inviteID string, status string) error {
	inv, ok := r.invites[inviteID]
	if !ok {
		return gorm.ErrRecordNotFound
	}
	inv.Status = status
	r.invites[inviteID] = inv
	return nil
}

func (r *stubPartyRepo) ExpireInvitesByPartyID(partyID string) error {
	for id, inv := range r.invites {
		if inv.PartyID == partyID && inv.Status == models.PartyInviteStatusPending {
			inv.Status = models.PartyInviteStatusExpired
			r.invites[id] = inv
		}
	}
	return nil
}

func (r *stubPartyRepo) ExpireStaleParties(now time.Time) ([]string, error) {
	return nil, nil
}

type stubPartyWorkoutRepo struct {
	workouts map[uint]models.Workout
}

func (r *stubPartyWorkoutRepo) FindByUserID(userID uint) ([]models.Workout, error) { return nil, nil }
func (r *stubPartyWorkoutRepo) FindByIDAndUserID(workoutID uint, userID uint) (models.Workout, error) {
	w, ok := r.workouts[workoutID]
	if !ok || w.UserID != userID {
		return models.Workout{}, gorm.ErrRecordNotFound
	}
	return w, nil
}
func (r *stubPartyWorkoutRepo) CountByUserID(userID uint) (int64, error) { return 0, nil }
func (r *stubPartyWorkoutRepo) Create(workout models.Workout) (models.Workout, error) {
	return workout, nil
}
func (r *stubPartyWorkoutRepo) Update(workout models.Workout) (models.Workout, error) {
	return workout, nil
}
func (r *stubPartyWorkoutRepo) DeleteByIDAndUserID(workoutID uint, userID uint) error { return nil }
func (r *stubPartyWorkoutRepo) DeleteAllByUserID(userID uint) error                   { return nil }
func (r *stubPartyWorkoutRepo) ShiftPositionsAfter(userID uint, position int) error   { return nil }
func (r *stubPartyWorkoutRepo) CreateAssignment(assignment models.WorkoutMachine) (models.WorkoutMachine, error) {
	return assignment, nil
}
func (r *stubPartyWorkoutRepo) DeleteAssignment(workoutID uint, userMachineID string) error {
	return nil
}
func (r *stubPartyWorkoutRepo) CountAssignmentsByUserMachineID(userMachineID string) (int64, error) {
	return 0, nil
}
func (r *stubPartyWorkoutRepo) ReplaceMachineAssignmentsByUserID(userID uint, sourceUserMachineID string, targetUserMachineID string) ([]models.Workout, error) {
	return nil, nil
}

type stubPartyUserMachineRepo struct {
	machines map[string]models.UserMachine
}

func (r *stubPartyUserMachineRepo) FindByUserID(userID uint) ([]models.UserMachine, error) {
	out := []models.UserMachine{}
	for _, m := range r.machines {
		if m.UserID == userID {
			out = append(out, m)
		}
	}
	return out, nil
}
func (r *stubPartyUserMachineRepo) FindPageByUserID(userID uint, filters repositories.UserMachineSearchFilters) ([]models.UserMachine, int64, error) {
	return nil, 0, nil
}
func (r *stubPartyUserMachineRepo) FindByIDAndUserID(userMachineID string, userID uint) (models.UserMachine, error) {
	m, ok := r.machines[userMachineID]
	if !ok || m.UserID != userID {
		return models.UserMachine{}, gorm.ErrRecordNotFound
	}
	return m, nil
}
func (r *stubPartyUserMachineRepo) FindByMachineIDAndUserID(machineID string, userID uint) (models.UserMachine, error) {
	for _, m := range r.machines {
		if m.UserID == userID && m.MachineID != nil && *m.MachineID == machineID {
			return m, nil
		}
	}
	return models.UserMachine{}, gorm.ErrRecordNotFound
}
func (r *stubPartyUserMachineRepo) Create(machine models.UserMachine) (models.UserMachine, error) {
	r.machines[machine.ID] = machine
	return machine, nil
}
func (r *stubPartyUserMachineRepo) Update(machine models.UserMachine) (models.UserMachine, error) {
	r.machines[machine.ID] = machine
	return machine, nil
}
func (r *stubPartyUserMachineRepo) DeleteByIDAndUserID(userMachineID string, userID uint) error {
	return nil
}
func (r *stubPartyUserMachineRepo) DeleteCustomUnusedByIDAndUserID(userMachineID string, userID uint) (bool, error) {
	return false, nil
}
func (r *stubPartyUserMachineRepo) DeleteUnassignedWithoutHistoryByUserID(userID uint) error {
	return nil
}

type stubPartyHub struct {
	broadcasts    []realtime.Envelope
	notifications map[uint][]realtime.Envelope
}

func newStubPartyHub() *stubPartyHub {
	return &stubPartyHub{
		notifications: map[uint][]realtime.Envelope{},
	}
}

func (h *stubPartyHub) BroadcastParty(_ string, envelope realtime.Envelope) {
	h.broadcasts = append(h.broadcasts, envelope)
}
func (h *stubPartyHub) SendToPartyUser(_ string, _ uint, _ realtime.Envelope) {}
func (h *stubPartyHub) NotifyUser(userID uint, envelope realtime.Envelope) {
	h.notifications[userID] = append(h.notifications[userID], envelope)
}
func (h *stubPartyHub) IsUserOnlineInParty(_ string, _ uint) bool { return true }

func setupPartyTestService() (*PartyService, *stubFriendRepo, *stubPartyHub) {
	users := map[uint]models.User{
		1: {Model: gorm.Model{ID: 1}, Name: "Host Pedro"},
		2: {Model: gorm.Model{ID: 2}, Name: "Amigo Joao"},
		3: {Model: gorm.Model{ID: 3}, Name: "Estranho Carlos"},
	}

	catID := "cat_supino"
	umRepo := &stubPartyUserMachineRepo{
		machines: map[string]models.UserMachine{
			"um_1": {
				ID:             "um_1",
				UserID:         1,
				MachineID:      &catID,
				CategoryKey:    "peito",
				TrackingType:   "sets",
				RequiresWeight: true,
				Machine: &models.Machine{
					ID:             catID,
					Name:           "Supino Reto",
					CategoryKey:    "peito",
					TrackingType:   "sets",
					RequiresWeight: true,
				},
			},
			"um_2": {
				ID:             "um_2",
				UserID:         1,
				Name:           "Prancha Isometria",
				CategoryKey:    "core",
				TrackingType:   "duration",
				RequiresWeight: false,
			},
		},
	}

	workoutRepo := &stubPartyWorkoutRepo{
		workouts: map[uint]models.Workout{
			10: {
				ID:     10,
				UserID: 1,
				Title:  "Treino A - Peito",
				MachineAssignments: []models.WorkoutMachine{
					{WorkoutID: 10, UserMachineID: "um_1", Position: 0},
					{WorkoutID: 10, UserMachineID: "um_2", Position: 1},
				},
			},
		},
	}

	friendRepo := newStubFriendRepo()
	_ = friendRepo.AddMutual(1, 2)

	hub := newStubPartyHub()
	service := NewPartyService(
		nil,
		newStubPartyRepo(users),
		repositories.NewMemoryPartyLiveStore(),
		friendRepo,
		&stubUserRepo{users: users},
		workoutRepo,
		umRepo,
		nil,
		nil,
		hub,
	)

	return service, friendRepo, hub
}

func TestPartyLifecycleInviteJoinLiveAndHostTransfer(t *testing.T) {
	ctx := context.Background()
	svc, _, hub := setupPartyTestService()

	// 1. Create party mirrors host workout snapshot
	snap, err := svc.CreateParty(ctx, 1, 10, 6)
	if err != nil {
		t.Fatalf("create party failed: %v", err)
	}
	if snap.Party.Status != models.PartyStatusLobby {
		t.Fatalf("expected lobby status, got %s", snap.Party.Status)
	}
	if len(snap.Party.ExercisesSnapshot) != 2 {
		t.Fatalf("expected 2 exercises in snapshot, got %d", len(snap.Party.ExercisesSnapshot))
	}
	if snap.Party.ExercisesSnapshot[0].CatalogMachineID != "cat_supino" {
		t.Fatalf("expected first exercise catalog id cat_supino, got %s", snap.Party.ExercisesSnapshot[0].CatalogMachineID)
	}

	// 2. Inviting non-friend must fail
	if _, err := svc.InviteFriends(ctx, 1, snap.Party.ID, []uint{3}); err == nil {
		t.Fatal("expected error inviting non-friend")
	}

	// 3. Inviting friend succeeds and pushes user notification
	invites, err := svc.InviteFriends(ctx, 1, snap.Party.ID, []uint{2})
	if err != nil {
		t.Fatalf("expected invite friend to succeed, got %v", err)
	}
	if len(invites) != 1 {
		t.Fatalf("expected 1 invite, got %d", len(invites))
	}
	if len(hub.notifications[2]) != 1 {
		t.Fatalf("expected 1 realtime notification for user 2, got %d", len(hub.notifications[2]))
	}

	// 4. Non-friend cannot join by code
	if _, err := svc.JoinPartyByCode(ctx, 3, "fitcha://party?code="+snap.Party.Code); err == nil {
		t.Fatal("expected non-friend join by code to fail")
	}

	// 5. Friend joins by deep link code
	joinSnap, err := svc.JoinPartyByCode(ctx, 2, "fitcha://party?code="+snap.Party.Code)
	if err != nil {
		t.Fatalf("expected friend join by code to succeed, got %v", err)
	}
	if len(joinSnap.Party.Members) != 2 {
		t.Fatalf("expected 2 members, got %d", len(joinSnap.Party.Members))
	}

	// 6. Guest cannot start party
	if _, err := svc.StartParty(ctx, 2, snap.Party.ID); err == nil {
		t.Fatal("expected non-host start to fail")
	}

	// 7. Host starts party
	startedSnap, err := svc.StartParty(ctx, 1, snap.Party.ID)
	if err != nil {
		t.Fatalf("expected host start to succeed, got %v", err)
	}
	if startedSnap.Party.Status != models.PartyStatusActive {
		t.Fatalf("expected active status, got %s", startedSnap.Party.Status)
	}

	// 8. Live set and duration logging update volume and confirmed sets
	ex1Key := startedSnap.Party.ExercisesSnapshot[0].ExerciseKey
	ex2Key := startedSnap.Party.ExercisesSnapshot[1].ExerciseKey
	if err := svc.HandleSetLogged(ctx, snap.Party.ID, 2, PartyLogSetInput{
		ExerciseKey: ex1Key,
		SetKey:      "s1",
		Weight:      80,
		Reps:        10,
		IsPR:        true,
	}); err != nil {
		t.Fatalf("expected HandleSetLogged to succeed, got %v", err)
	}
	if err := svc.HandleDurationLogged(ctx, snap.Party.ID, 2, PartyDurationInput{
		ExerciseKey:     ex2Key,
		DurationSeconds: 60,
	}); err != nil {
		t.Fatalf("expected HandleDurationLogged to succeed, got %v", err)
	}

	afterLive, err := svc.GetPartySnapshot(ctx, 1, snap.Party.ID)
	if err != nil {
		t.Fatalf("GetPartySnapshot failed: %v", err)
	}
	friendLive := afterLive.LiveStates[2]
	if friendLive.TotalVolume != 800 || friendLive.TotalConfirmedSets != 2 {
		t.Fatalf("unexpected live totals: volume=%.0f sets=%d", friendLive.TotalVolume, friendLive.TotalConfirmedSets)
	}

	// 9. Host leaves -> host transfers to user 2
	afterLeave, err := svc.LeaveParty(ctx, 1, snap.Party.ID)
	if err != nil {
		t.Fatalf("LeaveParty failed: %v", err)
	}
	if afterLeave.HostUserID != 2 {
		t.Fatalf("expected host transfer to user 2, got %d", afterLeave.HostUserID)
	}

	// 10. User 2 finishes -> party completes
	finishRes, err := svc.FinishPartyWorkout(ctx, 2, snap.Party.ID, []FinishPartyExerciseResultInput{
		{
			ExerciseKey: ex1Key,
			Sets:        []CreateWorkoutSetInput{{Weight: 80, Reps: 10}},
		},
	}, 1800)
	if err != nil {
		t.Fatalf("FinishPartyWorkout failed: %v", err)
	}
	if !finishRes.PartyCompleted {
		t.Fatal("expected party to complete when last active member finishes")
	}
	if finishRes.Member.SummaryVolume != 800 || finishRes.Member.SummarySets != 1 {
		t.Fatalf("unexpected finish summary: volume=%.0f sets=%d", finishRes.Member.SummaryVolume, finishRes.Member.SummarySets)
	}
}
