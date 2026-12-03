package services

import (
	"fitcha/internal/models"
	"fitcha/internal/repositories"
	"fitcha/pkg/auth"
	"testing"
	"time"

	"gorm.io/gorm"
)

type stubFriendRepo struct {
	pairs        map[[2]uint]time.Time
	topMachines  []repositories.FriendMachineHighlightRow
	leaderboards []repositories.MachineLeaderboardRow
}

func newStubFriendRepo() *stubFriendRepo {
	return &stubFriendRepo{
		pairs: map[[2]uint]time.Time{},
	}
}

func (r *stubFriendRepo) ListByUserID(userID uint, query string, page int, limit int) ([]repositories.FriendListRow, int64, error) {
	return nil, 0, nil
}

func (r *stubFriendRepo) CountByUserID(userID uint) (int64, error) {
	var count int64
	for pair := range r.pairs {
		if pair[0] == userID {
			count++
		}
	}
	return count, nil
}

func (r *stubFriendRepo) AreFriends(userID uint, friendID uint) (bool, *time.Time, error) {
	since, ok := r.pairs[[2]uint{userID, friendID}]
	if !ok {
		return false, nil, nil
	}
	return true, &since, nil
}

func (r *stubFriendRepo) AddMutual(userID uint, friendID uint) error {
	now := time.Now().UTC()
	r.pairs[[2]uint{userID, friendID}] = now
	r.pairs[[2]uint{friendID, userID}] = now
	return nil
}

func (r *stubFriendRepo) RemoveMutual(userID uint, friendID uint) error {
	delete(r.pairs, [2]uint{userID, friendID})
	delete(r.pairs, [2]uint{friendID, userID})
	return nil
}

func (r *stubFriendRepo) FindTopMachinesByUserID(userID uint, limit int) ([]repositories.FriendMachineHighlightRow, error) {
	return r.topMachines, nil
}

func (r *stubFriendRepo) FindLeaderboardsByCatalogMachineIDs(userID uint, catalogMachineIDs []string) ([]repositories.MachineLeaderboardRow, error) {
	return r.leaderboards, nil
}

type stubUserRepo struct {
	users map[uint]models.User
}

func (r *stubUserRepo) FindByEmail(email string) (models.User, error) { return models.User{}, gorm.ErrRecordNotFound }
func (r *stubUserRepo) FindByGoogleID(googleID string) (models.User, error) { return models.User{}, gorm.ErrRecordNotFound }
func (r *stubUserRepo) FindByID(userID uint) (models.User, error) {
	user, ok := r.users[userID]
	if !ok {
		return models.User{}, gorm.ErrRecordNotFound
	}
	return user, nil
}
func (r *stubUserRepo) CreateUser(p models.User) (models.User, error)           { return p, nil }
func (r *stubUserRepo) VerifyUser(userID uint) (models.User, error)             { return models.User{}, nil }
func (r *stubUserRepo) LinkGoogleAccount(userID uint, googleID string, avatar string, verify bool) (models.User, error) { return models.User{}, nil }
func (r *stubUserRepo) UpdatePassword(userID uint, password string) (models.User, error) { return models.User{}, nil }
func (r *stubUserRepo) UpdateAvatar(userID uint, avatar string) (models.User, error)     { return models.User{}, nil }
func (r *stubUserRepo) AddCredits(userID uint, amount int) (models.User, error) { return models.User{}, nil }
func (r *stubUserRepo) ConsumeCredit(userID uint) (models.User, error)          { return models.User{}, nil }

type stubUserMachineRepo struct {
	machines map[string]models.UserMachine
}

func (r *stubUserMachineRepo) FindByUserID(userID uint) ([]models.UserMachine, error) { return nil, nil }
func (r *stubUserMachineRepo) FindPageByUserID(userID uint, filters repositories.UserMachineSearchFilters) ([]models.UserMachine, int64, error) {
	return nil, 0, nil
}
func (r *stubUserMachineRepo) FindByIDAndUserID(userMachineID string, userID uint) (models.UserMachine, error) {
	machine, ok := r.machines[userMachineID]
	if !ok || machine.UserID != userID {
		return models.UserMachine{}, gorm.ErrRecordNotFound
	}
	return machine, nil
}
func (r *stubUserMachineRepo) FindByMachineIDAndUserID(machineID string, userID uint) (models.UserMachine, error) {
	return models.UserMachine{}, gorm.ErrRecordNotFound
}
func (r *stubUserMachineRepo) Create(machine models.UserMachine) (models.UserMachine, error) { return machine, nil }
func (r *stubUserMachineRepo) Update(machine models.UserMachine) (models.UserMachine, error) { return machine, nil }
func (r *stubUserMachineRepo) DeleteByIDAndUserID(userMachineID string, userID uint) error   { return nil }
func (r *stubUserMachineRepo) DeleteCustomUnusedByIDAndUserID(userMachineID string, userID uint) (bool, error) {
	return false, nil
}
func (r *stubUserMachineRepo) DeleteUnassignedWithoutHistoryByUserID(userID uint) error { return nil }

type stubHistoryRepo struct {
	summary repositories.HistorySummaryData
}

func (r *stubHistoryRepo) FindByUserID(userID uint) ([]models.HistoryEntry, error) { return nil, nil }
func (r *stubHistoryRepo) FindSummaryDataByUserID(userID uint, maxWorkoutDates int) (repositories.HistorySummaryData, error) {
	return r.summary, nil
}
func (r *stubHistoryRepo) FindPageByUserMachineIDAndUserID(userMachineID string, userID uint, since *time.Time, page int, limit int) ([]models.HistoryEntry, int64, error) {
	return nil, 0, nil
}
func (r *stubHistoryRepo) FindRecordByUserMachineIDAndUserID(userMachineID string, userID uint, metricKind string) (models.HistoryEntry, error) {
	return models.HistoryEntry{}, gorm.ErrRecordNotFound
}
func (r *stubHistoryRepo) CreateMany(entries []models.HistoryEntry) ([]models.HistoryEntry, error) { return entries, nil }
func (r *stubHistoryRepo) DeleteByIDAndUserID(historyID string, userID uint) error                 { return nil }
func (r *stubHistoryRepo) ReassignAllByUserMachineID(sourceUserMachineID string, targetUserMachineID string) (int64, error) {
	return 0, nil
}

type stubWorkoutRepo struct {
	count int64
}

func (r *stubWorkoutRepo) FindByUserID(userID uint) ([]models.Workout, error)                     { return nil, nil }
func (r *stubWorkoutRepo) FindByIDAndUserID(workoutID uint, userID uint) (models.Workout, error)  { return models.Workout{}, gorm.ErrRecordNotFound }
func (r *stubWorkoutRepo) CountByUserID(userID uint) (int64, error)                               { return r.count, nil }
func (r *stubWorkoutRepo) Create(workout models.Workout) (models.Workout, error)                  { return workout, nil }
func (r *stubWorkoutRepo) Update(workout models.Workout) (models.Workout, error)                  { return workout, nil }
func (r *stubWorkoutRepo) DeleteByIDAndUserID(workoutID uint, userID uint) error                  { return nil }
func (r *stubWorkoutRepo) DeleteAllByUserID(userID uint) error                                    { return nil }
func (r *stubWorkoutRepo) ShiftPositionsAfter(userID uint, position int) error                    { return nil }
func (r *stubWorkoutRepo) CreateAssignment(assignment models.WorkoutMachine) (models.WorkoutMachine, error) {
	return assignment, nil
}
func (r *stubWorkoutRepo) DeleteAssignment(workoutID uint, userMachineID string) error            { return nil }
func (r *stubWorkoutRepo) CountAssignmentsByUserMachineID(userMachineID string) (int64, error)    { return 0, nil }
func (r *stubWorkoutRepo) ReplaceMachineAssignmentsByUserID(userID uint, sourceUserMachineID string, targetUserMachineID string) ([]models.Workout, error) {
	return nil, nil
}

func TestFriendServiceQRAddAndSummaryAuthorization(t *testing.T) {
	t.Setenv("JWT_SECRET", "test-secret")

	friendRepo := newStubFriendRepo()
	userRepo := &stubUserRepo{
		users: map[uint]models.User{
			1: {Model: gorm.Model{ID: 1}, Name: "Alice", Avatar: "/uploads/avatars/a.png"},
			2: {Model: gorm.Model{ID: 2}, Name: "Bob", Avatar: "/uploads/avatars/b.png"},
		},
	}
	historyRepo := &stubHistoryRepo{
		summary: repositories.HistorySummaryData{
			WorkoutDates: []string{"2026-12-01", "2026-12-02"},
			Machines: []repositories.MachineHistorySummaryData{
				{MachineID: "um1", SessionCount: 4},
			},
		},
	}
	workoutRepo := &stubWorkoutRepo{count: 3}
	service := NewFriendService(friendRepo, userRepo, &stubUserMachineRepo{}, historyRepo, workoutRepo)

	// Non-friend cannot view Bob's summary
	if _, err := service.GetFriendSummary(1, 2); err == nil {
		t.Fatal("expected authorization error when viewing non-friend summary")
	}

	// Bob generates QR code
	qr, err := service.GetMyQRCode(2)
	if err != nil {
		t.Fatalf("GetMyQRCode failed: %v", err)
	}

	// Bob cannot add himself
	if _, err := service.AddFriendByCode(2, qr.Payload); err == nil {
		t.Fatal("expected error when adding self")
	}

	// Alice previews and adds Bob
	preview, err := service.PreviewQRCode(1, qr.Payload)
	if err != nil || preview.User.ID != 2 || preview.AlreadyFriend || preview.IsSelf {
		t.Fatalf("unexpected preview: %+v err=%v", preview, err)
	}

	added, err := service.AddFriendByCode(1, qr.Payload)
	if err != nil || added.UserID != 2 {
		t.Fatalf("AddFriendByCode failed: %+v err=%v", added, err)
	}

	// Friendship is mutual
	areMutual, _, _ := friendRepo.AreFriends(2, 1)
	if !areMutual {
		t.Fatal("expected mutual friendship for both users")
	}

	// Alice can now view Bob's summary
	summary, err := service.GetFriendSummary(1, 2)
	if err != nil {
		t.Fatalf("GetFriendSummary failed: %v", err)
	}
	if summary.TotalSessions != 4 || summary.TotalWorkouts != 3 || len(summary.WorkoutDates) != 2 {
		t.Fatalf("unexpected summary: %+v", summary)
	}
}

func TestFriendServiceCustomMachineReturnsEmptyLeaderboard(t *testing.T) {
	t.Setenv("JWT_SECRET", "test-secret")
	catalogID := "cat-bench"

	friendRepo := newStubFriendRepo()
	friendRepo.leaderboards = []repositories.MachineLeaderboardRow{
		{CatalogMachineID: catalogID, Rank: 1, UserID: 2, Name: "Bob", MetricKind: "weight", MetricValue: 2400},
		{CatalogMachineID: catalogID, Rank: 2, UserID: 1, Name: "Alice", MetricKind: "weight", MetricValue: 2100},
	}

	userMachineRepo := &stubUserMachineRepo{
		machines: map[string]models.UserMachine{
			"custom-1":  {ID: "custom-1", UserID: 1, MachineID: nil},
			"catalog-1": {ID: "catalog-1", UserID: 1, MachineID: &catalogID},
		},
	}

	service := NewFriendService(friendRepo, &stubUserRepo{}, userMachineRepo, &stubHistoryRepo{}, &stubWorkoutRepo{})

	// Custom machine returns empty leaderboard without error
	customRes, err := service.GetMachineLeaderboard(1, "custom-1")
	if err != nil || len(customRes.Entries) != 0 {
		t.Fatalf("expected empty leaderboard for custom machine, got %+v err=%v", customRes, err)
	}

	// Catalog machine returns leaderboard rows
	catalogRes, err := service.GetMachineLeaderboard(1, "catalog-1")
	if err != nil || len(catalogRes.Entries) != 2 || catalogRes.CatalogMachineID != catalogID {
		t.Fatalf("expected 2 leaderboard entries, got %+v err=%v", catalogRes, err)
	}

	// Invalid QR code rejected
	if _, err := auth.ValidateFriendQRToken("not-a-token"); err == nil {
		t.Fatal("expected invalid QR token to fail")
	}
}
