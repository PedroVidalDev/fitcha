package services

import (
	"errors"
	"fitcha/internal/models"
	"fitcha/internal/repositories"
	"fitcha/pkg/auth"
	"net/url"
	"strings"
	"time"

	"gorm.io/gorm"
)

const (
	maxFriendSummaryTopMachines  = 5
	maxBatchLeaderboardMachines  = 50
)

type FriendQRResult struct {
	Code    string
	Payload string
	User    models.User
}

type FriendQRPreviewResult struct {
	User          models.User
	AlreadyFriend bool
	IsSelf        bool
}

type FriendSummaryResult struct {
	Friend        models.User
	FriendsSince  time.Time
	WorkoutDates  []string
	TotalSessions int
	TotalWorkouts int64
	TopMachines   []repositories.FriendMachineHighlightRow
}

type MachineLeaderboardResult struct {
	CatalogMachineID string
	Entries          []repositories.MachineLeaderboardRow
}

type FriendService struct {
	db             *gorm.DB
	friends        repositories.IFriendRepository
	users          repositories.IUserRepository
	userMachines   repositories.IUserMachineRepository
	history        repositories.IHistoryRepository
	workouts       repositories.IWorkoutRepository
	workoutFolders repositories.IWorkoutFolderRepository
}

func NewFriendService(
	db *gorm.DB,
	friends repositories.IFriendRepository,
	users repositories.IUserRepository,
	userMachines repositories.IUserMachineRepository,
	history repositories.IHistoryRepository,
	workouts repositories.IWorkoutRepository,
	workoutFolders repositories.IWorkoutFolderRepository,
) *FriendService {
	return &FriendService{
		db:             db,
		friends:        friends,
		users:          users,
		userMachines:   userMachines,
		history:        history,
		workouts:       workouts,
		workoutFolders: workoutFolders,
	}
}

func (s *FriendService) ListFriends(userID uint, query string, page int, limit int) ([]repositories.FriendListRow, int64, error) {
	return s.friends.ListByUserID(userID, query, page, limit)
}

func (s *FriendService) CountFriends(userID uint) (int64, error) {
	return s.friends.CountByUserID(userID)
}

func (s *FriendService) GetMyQRCode(userID uint) (FriendQRResult, error) {
	user, err := s.users.FindByID(userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return FriendQRResult{}, newFriendError(FriendErrorUserNotFound, "usuario nao encontrado")
		}
		return FriendQRResult{}, err
	}

	code, err := auth.GenerateFriendQRToken(user.ID)
	if err != nil {
		return FriendQRResult{}, err
	}

	payload := "fitcha://friend?code=" + url.QueryEscape(code)
	return FriendQRResult{
		Code:    code,
		Payload: payload,
		User:    user,
	}, nil
}

func (s *FriendService) PreviewQRCode(userID uint, rawCode string) (FriendQRPreviewResult, error) {
	targetUserID, err := auth.ValidateFriendQRToken(rawCode)
	if err != nil {
		return FriendQRPreviewResult{}, newFriendError(FriendErrorInvalidQRCode, "codigo QR invalido")
	}

	targetUser, err := s.users.FindByID(targetUserID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return FriendQRPreviewResult{}, newFriendError(FriendErrorUserNotFound, "usuario nao encontrado")
		}
		return FriendQRPreviewResult{}, err
	}

	if targetUser.ID == userID {
		return FriendQRPreviewResult{
			User:          targetUser,
			AlreadyFriend: false,
			IsSelf:        true,
		}, nil
	}

	alreadyFriend, _, err := s.friends.AreFriends(userID, targetUser.ID)
	if err != nil {
		return FriendQRPreviewResult{}, err
	}

	return FriendQRPreviewResult{
		User:          targetUser,
		AlreadyFriend: alreadyFriend,
		IsSelf:        false,
	}, nil
}

func (s *FriendService) AddFriendByCode(userID uint, rawCode string) (repositories.FriendListRow, error) {
	targetUserID, err := auth.ValidateFriendQRToken(rawCode)
	if err != nil {
		return repositories.FriendListRow{}, newFriendError(FriendErrorInvalidQRCode, "codigo QR invalido")
	}

	if targetUserID == userID {
		return repositories.FriendListRow{}, newFriendError(FriendErrorSelfNotAllowed, "voce nao pode adicionar a si mesmo como amigo")
	}

	targetUser, err := s.users.FindByID(targetUserID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return repositories.FriendListRow{}, newFriendError(FriendErrorUserNotFound, "usuario nao encontrado")
		}
		return repositories.FriendListRow{}, err
	}

	if err := s.friends.AddMutual(userID, targetUser.ID); err != nil {
		return repositories.FriendListRow{}, err
	}

	_, friendsSince, err := s.friends.AreFriends(userID, targetUser.ID)
	if err != nil {
		return repositories.FriendListRow{}, err
	}

	since := time.Now().UTC()
	if friendsSince != nil {
		since = *friendsSince
	}

	return repositories.FriendListRow{
		UserID:       targetUser.ID,
		Name:         targetUser.Name,
		Avatar:       targetUser.Avatar,
		FriendsSince: since,
	}, nil
}

func (s *FriendService) RemoveFriend(userID uint, friendID uint) error {
	if friendID == 0 || friendID == userID {
		return newFriendError(FriendErrorSelfNotAllowed, "amigo invalido")
	}

	return s.friends.RemoveMutual(userID, friendID)
}

func (s *FriendService) GetFriendSummary(userID uint, friendID uint) (FriendSummaryResult, error) {
	if friendID == 0 || friendID == userID {
		return FriendSummaryResult{}, newFriendError(FriendErrorNotFriends, "amizade nao encontrada")
	}

	areFriends, friendsSince, err := s.friends.AreFriends(userID, friendID)
	if err != nil {
		return FriendSummaryResult{}, err
	}
	if !areFriends {
		return FriendSummaryResult{}, newFriendError(FriendErrorNotFriends, "voce nao tem permissao para ver este perfil")
	}

	friendUser, err := s.users.FindByID(friendID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return FriendSummaryResult{}, newFriendError(FriendErrorUserNotFound, "usuario nao encontrado")
		}
		return FriendSummaryResult{}, err
	}

	summaryData, err := s.history.FindSummaryDataByUserID(friendID, maxSummaryWorkoutDates)
	if err != nil {
		return FriendSummaryResult{}, err
	}

	totalSessions := 0
	for _, machineData := range summaryData.Machines {
		totalSessions += machineData.SessionCount
	}

	totalWorkouts, err := s.workouts.CountByUserID(friendID)
	if err != nil {
		return FriendSummaryResult{}, err
	}

	topMachines, err := s.friends.FindTopMachinesByUserID(friendID, maxFriendSummaryTopMachines)
	if err != nil {
		return FriendSummaryResult{}, err
	}

	since := time.Now().UTC()
	if friendsSince != nil {
		since = *friendsSince
	}

	return FriendSummaryResult{
		Friend:        friendUser,
		FriendsSince:  since,
		WorkoutDates:  summaryData.WorkoutDates,
		TotalSessions: totalSessions,
		TotalWorkouts: totalWorkouts,
		TopMachines:   topMachines,
	}, nil
}

func (s *FriendService) GetMachineLeaderboard(userID uint, userMachineID string) (MachineLeaderboardResult, error) {
	trimmedID := strings.TrimSpace(userMachineID)
	if trimmedID == "" {
		return MachineLeaderboardResult{Entries: []repositories.MachineLeaderboardRow{}}, nil
	}

	userMachine, err := s.userMachines.FindByIDAndUserID(trimmedID, userID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return MachineLeaderboardResult{}, newFriendError(FriendErrorMachineNotFound, "maquina nao encontrada")
		}
		return MachineLeaderboardResult{}, err
	}

	if userMachine.MachineID == nil || strings.TrimSpace(*userMachine.MachineID) == "" {
		return MachineLeaderboardResult{
			CatalogMachineID: "",
			Entries:          []repositories.MachineLeaderboardRow{},
		}, nil
	}

	catalogMachineID := strings.TrimSpace(*userMachine.MachineID)
	rows, err := s.friends.FindLeaderboardsByCatalogMachineIDs(userID, []string{catalogMachineID})
	if err != nil {
		return MachineLeaderboardResult{}, err
	}

	return MachineLeaderboardResult{
		CatalogMachineID: catalogMachineID,
		Entries:          rows,
	}, nil
}

func (s *FriendService) GetBatchLeaderboards(userID uint, rawCatalogMachineIDs []string) (map[string][]repositories.MachineLeaderboardRow, error) {
	uniqueIDs := make([]string, 0, len(rawCatalogMachineIDs))
	seen := make(map[string]struct{}, len(rawCatalogMachineIDs))

	for _, id := range rawCatalogMachineIDs {
		trimmed := strings.TrimSpace(id)
		if trimmed == "" {
			continue
		}
		if _, exists := seen[trimmed]; exists {
			continue
		}
		seen[trimmed] = struct{}{}
		uniqueIDs = append(uniqueIDs, trimmed)
		if len(uniqueIDs) >= maxBatchLeaderboardMachines {
			break
		}
	}

	grouped := make(map[string][]repositories.MachineLeaderboardRow, len(uniqueIDs))
	if len(uniqueIDs) == 0 {
		return grouped, nil
	}

	rows, err := s.friends.FindLeaderboardsByCatalogMachineIDs(userID, uniqueIDs)
	if err != nil {
		return nil, err
	}

	for _, row := range rows {
		grouped[row.CatalogMachineID] = append(grouped[row.CatalogMachineID], row)
	}

	return grouped, nil
}
