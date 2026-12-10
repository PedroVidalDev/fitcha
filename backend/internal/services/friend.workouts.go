package services

import (
	"errors"
	"fitcha/internal/models"
	"fitcha/internal/repositories"
	"fmt"
	"strings"
	"time"

	"gorm.io/gorm"
)

type FriendWorkoutMachineItem struct {
	MachineID        string
	CatalogMachineID string
	Name             string
	Description      string
	Photo            string
	CategoryKey      string
	TrackingType     string
	RequiresWeight   bool
	SessionCount     int
	MetricKind       string
	BestMetricValue  float64
	BestMaxWeight    float64
	BestSets         []models.HistorySet
	LastPerformedAt  *time.Time
}

type FriendWorkoutItem struct {
	ID          uint
	Title       string
	Description string
	FolderName  string
	Machines    []FriendWorkoutMachineItem
}

type FriendWorkoutsResult struct {
	Friend       models.User
	FriendsSince time.Time
	Workouts     []FriendWorkoutItem
}

type CopyFriendWorkoutsResult struct {
	Folder      models.WorkoutFolder
	Workouts    []models.Workout
	CopiedCount int
}

func (s *FriendService) GetFriendWorkouts(userID uint, friendID uint) (FriendWorkoutsResult, error) {
	friendUser, friendsSince, err := s.requireFriendUser(userID, friendID)
	if err != nil {
		return FriendWorkoutsResult{}, err
	}

	friendWorkouts, err := s.workouts.FindByUserID(friendID)
	if err != nil {
		return FriendWorkoutsResult{}, err
	}

	friendFolders, err := s.workoutFolders.FindByUserID(friendID)
	if err != nil {
		return FriendWorkoutsResult{}, err
	}
	friendFolderByID := indexWorkoutFoldersByID(friendFolders)

	friendMachines, err := s.userMachines.FindByUserID(friendID)
	if err != nil {
		return FriendWorkoutsResult{}, err
	}

	machineByID := make(map[string]models.UserMachine, len(friendMachines))
	for _, machine := range friendMachines {
		machineByID[machine.ID] = machine
	}

	assignedIDSet := make(map[string]struct{})
	assignedIDs := make([]string, 0)
	for _, workout := range friendWorkouts {
		for _, assignment := range workout.MachineAssignments {
			if _, exists := assignedIDSet[assignment.UserMachineID]; !exists {
				assignedIDSet[assignment.UserMachineID] = struct{}{}
				assignedIDs = append(assignedIDs, assignment.UserMachineID)
			}
		}
	}

	recordsByMachineID, err := s.friends.FindMachineRecordsByUserMachineIDs(friendID, assignedIDs)
	if err != nil {
		return FriendWorkoutsResult{}, err
	}

	items := make([]FriendWorkoutItem, 0, len(friendWorkouts))
	for _, workout := range friendWorkouts {
		machines := make([]FriendWorkoutMachineItem, 0, len(workout.MachineAssignments))
		for _, assignment := range workout.MachineAssignments {
			machine, ok := machineByID[assignment.UserMachineID]
			if !ok {
				continue
			}

			resolved := resolveFriendWorkoutMachineDisplay(machine)
			record, hasRecord := recordsByMachineID[machine.ID]
			if hasRecord {
				resolved.SessionCount = record.SessionCount
				resolved.MetricKind = record.MetricKind
				resolved.BestMetricValue = record.BestMetricValue
				resolved.BestMaxWeight = record.BestMaxWeight
				resolved.BestSets = record.BestSets
				resolved.LastPerformedAt = record.LastPerformedAt
			}

			machines = append(machines, resolved)
		}

		items = append(items, FriendWorkoutItem{
			ID:          workout.ID,
			Title:       workout.Title,
			Description: workout.Description,
			FolderName:  resolveFriendWorkoutFolderLabel(workout.FolderID, friendFolderByID),
			Machines:    machines,
		})
	}

	return FriendWorkoutsResult{
		Friend:       friendUser,
		FriendsSince: friendsSince,
		Workouts:     items,
	}, nil
}

func (s *FriendService) CopyFriendWorkouts(userID uint, friendID uint, requestedWorkoutIDs []uint) (CopyFriendWorkoutsResult, error) {
	_, _, err := s.requireFriendUser(userID, friendID)
	if err != nil {
		return CopyFriendWorkoutsResult{}, err
	}

	friendWorkouts, err := s.workouts.FindByUserID(friendID)
	if err != nil {
		return CopyFriendWorkoutsResult{}, err
	}

	selectedWorkouts, err := selectFriendWorkoutsToCopy(friendWorkouts, requestedWorkoutIDs)
	if err != nil {
		return CopyFriendWorkoutsResult{}, err
	}

	friendMachines, err := s.userMachines.FindByUserID(friendID)
	if err != nil {
		return CopyFriendWorkoutsResult{}, err
	}

	friendFolders, err := s.workoutFolders.FindByUserID(friendID)
	if err != nil {
		return CopyFriendWorkoutsResult{}, err
	}
	friendFolderByID := indexWorkoutFoldersByID(friendFolders)

	friendMachineByID := make(map[string]models.UserMachine, len(friendMachines))
	for _, machine := range friendMachines {
		friendMachineByID[machine.ID] = machine
	}

	var result CopyFriendWorkoutsResult

	err = s.db.Transaction(func(tx *gorm.DB) error {
		workoutRepo := repositories.NewWorkoutRepository(tx)
		folderRepo := repositories.NewWorkoutFolderRepository(tx)
		userMachineRepo := repositories.NewUserMachineRepository(tx)

		existingWorkoutsCount, err := workoutRepo.CountByUserID(userID)
		if err != nil {
			return err
		}
		nextPosition := int(existingWorkoutsCount)

		existingUserMachines, err := userMachineRepo.FindByUserID(userID)
		if err != nil {
			return err
		}
		customMachineBySignature := make(map[string]models.UserMachine)
		for _, machine := range existingUserMachines {
			if machine.MachineID == nil {
				customMachineBySignature[customMachineSignature(machine)] = machine
			}
		}

		folderCache := newCopiedFolderCache()
		var primaryFolder models.WorkoutFolder
		createdWorkouts := make([]models.Workout, 0, len(selectedWorkouts))
		for _, sourceWorkout := range selectedWorkouts {
			targetFolder, err := resolveCopiedWorkoutTargetFolder(
				folderRepo,
				userID,
				sourceWorkout.FolderID,
				friendFolderByID,
				folderCache,
			)
			if err != nil {
				return err
			}

			var targetFolderID *uint
			if targetFolder != nil {
				id := targetFolder.ID
				targetFolderID = &id
				if primaryFolder.ID == 0 {
					primaryFolder = *targetFolder
				}
			}

			createdWorkout, err := workoutRepo.Create(models.Workout{
				UserID:      userID,
				FolderID:    targetFolderID,
				Title:       sourceWorkout.Title,
				Description: sourceWorkout.Description,
				Position:    nextPosition,
			})
			if err != nil {
				return err
			}
			nextPosition++

			assignedInNewWorkout := make(map[string]struct{}, len(sourceWorkout.MachineAssignments))
			assignmentPosition := 0
			for _, assignment := range sourceWorkout.MachineAssignments {
				sourceMachine, ok := friendMachineByID[assignment.UserMachineID]
				if !ok {
					continue
				}

				targetMachine, err := resolveCopiedMachineForUser(
					tx,
					userID,
					sourceMachine,
					customMachineBySignature,
				)
				if err != nil {
					return err
				}

				if _, exists := assignedInNewWorkout[targetMachine.ID]; exists {
					continue
				}
				assignedInNewWorkout[targetMachine.ID] = struct{}{}

				if _, err := workoutRepo.CreateAssignment(models.WorkoutMachine{
					WorkoutID:     createdWorkout.ID,
					UserMachineID: targetMachine.ID,
					Position:      assignmentPosition,
				}); err != nil {
					return err
				}
				assignmentPosition++
			}

			reloadedWorkout, err := workoutRepo.FindByIDAndUserID(createdWorkout.ID, userID)
			if err != nil {
				return err
			}
			createdWorkouts = append(createdWorkouts, reloadedWorkout)
		}

		result = CopyFriendWorkoutsResult{
			Folder:      primaryFolder,
			Workouts:    createdWorkouts,
			CopiedCount: len(createdWorkouts),
		}
		return nil
	})
	if err != nil {
		return CopyFriendWorkoutsResult{}, err
	}

	return result, nil
}

func (s *FriendService) requireFriendUser(userID uint, friendID uint) (models.User, time.Time, error) {
	if friendID == 0 || friendID == userID {
		return models.User{}, time.Time{}, newFriendError(FriendErrorNotFriends, "amizade nao encontrada")
	}

	areFriends, friendsSince, err := s.friends.AreFriends(userID, friendID)
	if err != nil {
		return models.User{}, time.Time{}, err
	}
	if !areFriends {
		return models.User{}, time.Time{}, newFriendError(FriendErrorNotFriends, "voce nao tem permissao para ver este perfil")
	}

	friendUser, err := s.users.FindByID(friendID)
	if err != nil {
		if errors.Is(err, gorm.ErrRecordNotFound) {
			return models.User{}, time.Time{}, newFriendError(FriendErrorUserNotFound, "usuario nao encontrado")
		}
		return models.User{}, time.Time{}, err
	}

	since := time.Now().UTC()
	if friendsSince != nil {
		since = *friendsSince
	}

	return friendUser, since, nil
}

func selectFriendWorkoutsToCopy(friendWorkouts []models.Workout, requestedIDs []uint) ([]models.Workout, error) {
	if len(friendWorkouts) == 0 {
		return nil, errors.New("este amigo ainda nao possui treinos cadastrados")
	}

	if len(requestedIDs) == 0 {
		return friendWorkouts, nil
	}

	byID := make(map[uint]models.Workout, len(friendWorkouts))
	for _, workout := range friendWorkouts {
		byID[workout.ID] = workout
	}

	selected := make([]models.Workout, 0, len(requestedIDs))
	seen := make(map[uint]struct{}, len(requestedIDs))
	for _, workoutID := range requestedIDs {
		if _, duplicate := seen[workoutID]; duplicate {
			continue
		}
		workout, exists := byID[workoutID]
		if !exists {
			return nil, errors.New("treino do amigo nao encontrado")
		}
		seen[workoutID] = struct{}{}
		selected = append(selected, workout)
	}

	if len(selected) == 0 {
		return nil, errors.New("nenhum treino selecionado para copiar")
	}

	return selected, nil
}

func indexWorkoutFoldersByID(folders []models.WorkoutFolder) map[uint]models.WorkoutFolder {
	byID := make(map[uint]models.WorkoutFolder, len(folders))
	for _, folder := range folders {
		byID[folder.ID] = folder
	}
	return byID
}

func resolveFriendWorkoutFolderLabel(
	folderID *uint,
	folderByID map[uint]models.WorkoutFolder,
) string {
	if folderID == nil || *folderID == 0 {
		return ""
	}

	folder, ok := folderByID[*folderID]
	if !ok {
		return ""
	}

	name := strings.TrimSpace(folder.Name)
	if name == "" {
		return ""
	}

	if folder.ParentFolderID != nil && *folder.ParentFolderID != folder.ID {
		if parent, hasParent := folderByID[*folder.ParentFolderID]; hasParent {
			parentName := strings.TrimSpace(parent.Name)
			if parentName != "" {
				return truncateFolderName(parentName + " / " + name)
			}
		}
	}

	return truncateFolderName(name)
}

func truncateFolderName(raw string) string {
	trimmed := strings.TrimSpace(raw)
	runes := []rune(trimmed)
	if len(runes) <= 120 {
		return trimmed
	}
	return strings.TrimSpace(string(runes[:120]))
}

type copiedFolderCache struct {
	byParentAndName map[string]models.WorkoutFolder
}

func newCopiedFolderCache() *copiedFolderCache {
	return &copiedFolderCache{
		byParentAndName: make(map[string]models.WorkoutFolder),
	}
}

func (c *copiedFolderCache) getOrCreate(
	folderRepo repositories.IWorkoutFolderRepository,
	userID uint,
	name string,
	parentFolderID *uint,
) (models.WorkoutFolder, error) {
	normalized := truncateFolderName(name)
	parentKey := uint(0)
	if parentFolderID != nil {
		parentKey = *parentFolderID
	}
	cacheKey := fmt.Sprintf("%d|%s", parentKey, strings.ToLower(normalized))
	if cached, ok := c.byParentAndName[cacheKey]; ok {
		return cached, nil
	}

	folder, err := findOrCreateFolderWithParent(folderRepo, userID, normalized, parentFolderID)
	if err != nil {
		return models.WorkoutFolder{}, err
	}
	c.byParentAndName[cacheKey] = folder
	return folder, nil
}

func resolveCopiedWorkoutTargetFolder(
	folderRepo repositories.IWorkoutFolderRepository,
	userID uint,
	sourceFolderID *uint,
	friendFolderByID map[uint]models.WorkoutFolder,
	cache *copiedFolderCache,
) (*models.WorkoutFolder, error) {
	if sourceFolderID == nil || *sourceFolderID == 0 {
		return nil, nil
	}

	sourceFolder, ok := friendFolderByID[*sourceFolderID]
	if !ok {
		return nil, nil
	}

	sourceName := truncateFolderName(sourceFolder.Name)
	if sourceName == "" {
		return nil, nil
	}

	if sourceFolder.ParentFolderID != nil && *sourceFolder.ParentFolderID != sourceFolder.ID {
		if parentSource, hasParent := friendFolderByID[*sourceFolder.ParentFolderID]; hasParent {
			parentName := truncateFolderName(parentSource.Name)
			if parentName != "" {
				targetParent, err := cache.getOrCreate(folderRepo, userID, parentName, nil)
				if err != nil {
					return nil, err
				}
				parentID := targetParent.ID
				targetChild, err := cache.getOrCreate(folderRepo, userID, sourceName, &parentID)
				if err != nil {
					return nil, err
				}
				return &targetChild, nil
			}
		}
	}

	targetRoot, err := cache.getOrCreate(folderRepo, userID, sourceName, nil)
	if err != nil {
		return nil, err
	}
	return &targetRoot, nil
}

func findOrCreateFolderWithParent(
	folderRepo repositories.IWorkoutFolderRepository,
	userID uint,
	folderName string,
	parentFolderID *uint,
) (models.WorkoutFolder, error) {
	existing, err := folderRepo.FindByNameAndParentAndUserID(folderName, parentFolderID, userID)
	if err == nil {
		return existing, nil
	}
	if !errors.Is(err, gorm.ErrRecordNotFound) {
		return models.WorkoutFolder{}, err
	}

	count, err := folderRepo.CountByUserIDAndParent(userID, parentFolderID)
	if err != nil {
		return models.WorkoutFolder{}, err
	}

	return folderRepo.Create(models.WorkoutFolder{
		UserID:         userID,
		ParentFolderID: parentFolderID,
		Name:           folderName,
		Position:       int(count),
	})
}

func resolveCopiedMachineForUser(
	tx *gorm.DB,
	userID uint,
	sourceMachine models.UserMachine,
	customMachineBySignature map[string]models.UserMachine,
) (models.UserMachine, error) {
	if sourceMachine.MachineID != nil && strings.TrimSpace(*sourceMachine.MachineID) != "" {
		return resolveUserMachineForInput(tx, userID, CreateWorkoutMachineInput{
			CatalogMachineID: strings.TrimSpace(*sourceMachine.MachineID),
		})
	}

	signature := customMachineSignature(sourceMachine)
	if existing, ok := customMachineBySignature[signature]; ok {
		return existing, nil
	}

	requiresWeight := sourceMachine.EffectiveRequiresWeight()
	created, err := resolveUserMachineForInput(tx, userID, CreateWorkoutMachineInput{
		Name:           strings.TrimSpace(sourceMachine.Name),
		Description:    strings.TrimSpace(sourceMachine.Description),
		Photo:          strings.TrimSpace(sourceMachine.Photo),
		CategoryKey:    strings.TrimSpace(sourceMachine.CategoryKey),
		TrackingType:   sourceMachine.EffectiveTrackingType(),
		RequiresWeight: &requiresWeight,
	})
	if err != nil {
		return models.UserMachine{}, err
	}

	customMachineBySignature[signature] = created
	return created, nil
}

func customMachineSignature(machine models.UserMachine) string {
	return strings.ToLower(strings.TrimSpace(machine.Name)) + "|" +
		strings.ToLower(strings.TrimSpace(machine.CategoryKey)) + "|" +
		strings.ToLower(strings.TrimSpace(machine.EffectiveTrackingType())) + "|" +
		fmt.Sprintf("%t", machine.EffectiveRequiresWeight())
}

func resolveFriendWorkoutMachineDisplay(machine models.UserMachine) FriendWorkoutMachineItem {
	name := machine.Name
	description := machine.Description
	photo := machine.Photo
	categoryKey := machine.CategoryKey
	trackingType := machine.EffectiveTrackingType()
	requiresWeight := machine.EffectiveRequiresWeight()
	catalogMachineID := ""

	if machine.Machine != nil {
		catalogMachineID = machine.Machine.ID
		if machine.Machine.Name != "" {
			name = machine.Machine.Name
		}
		if description == "" && machine.Machine.Description != "" {
			description = machine.Machine.Description
		}
		if photo == "" {
			if machine.Machine.Photo != "" {
				photo = machine.Machine.Photo
			} else if len(machine.Machine.Images) > 0 {
				photo = machine.Machine.Images[0].URL
			}
		}
		if machine.Machine.CategoryKey != "" {
			categoryKey = machine.Machine.CategoryKey
		}
		trackingType = machine.Machine.EffectiveTrackingType()
		requiresWeight = machine.Machine.EffectiveRequiresWeight()
	}

	metricKind := "weight"
	if trackingType == string(models.MachineTrackingTypeDuration) {
		metricKind = "duration"
	} else if !requiresWeight {
		metricKind = "reps"
	}

	return FriendWorkoutMachineItem{
		MachineID:        machine.ID,
		CatalogMachineID: catalogMachineID,
		Name:             name,
		Description:      description,
		Photo:            photo,
		CategoryKey:      categoryKey,
		TrackingType:     trackingType,
		RequiresWeight:   requiresWeight,
		MetricKind:       metricKind,
	}
}
