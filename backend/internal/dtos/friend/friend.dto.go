package dtos

import (
	workoutDtos "fitcha/internal/dtos/workout"
	workoutFolderDtos "fitcha/internal/dtos/workoutFolder"
	"fitcha/internal/models"
	"fitcha/internal/repositories"
	"time"
)

type AddFriendInput struct {
	Code string `json:"code" binding:"required"`
}

type PreviewFriendQRInput struct {
	Code string `json:"code" binding:"required"`
}

type FriendResponseType struct {
	ID            uint       `json:"id"`
	Name          string     `json:"name"`
	Avatar        string     `json:"avatar"`
	FriendsSince  time.Time  `json:"friendsSince"`
	LastWorkoutAt *time.Time `json:"lastWorkoutAt,omitempty"`
}

type FriendCountResponseType struct {
	Count int64 `json:"count"`
}

type FriendQRResponseType struct {
	Code    string `json:"code"`
	Payload string `json:"payload"`
	UserID  uint   `json:"userId"`
	Name    string `json:"name"`
	Avatar  string `json:"avatar"`
}

type FriendQRPreviewResponseType struct {
	UserID        uint   `json:"userId"`
	Name          string `json:"name"`
	Avatar        string `json:"avatar"`
	AlreadyFriend bool   `json:"alreadyFriend"`
	IsSelf        bool   `json:"isSelf"`
}

type FriendProfileInfoType struct {
	ID           uint      `json:"id"`
	Name         string    `json:"name"`
	Avatar       string    `json:"avatar"`
	FriendsSince time.Time `json:"friendsSince"`
}

type FriendMachineSetResponseType struct {
	Weight          float64 `json:"weight"`
	Reps            int     `json:"reps"`
	DurationSeconds int     `json:"durationSeconds"`
}

type FriendMachineHighlightResponseType struct {
	MachineID       string                           `json:"machineId"`
	Name            string                           `json:"name"`
	CategoryKey     string                           `json:"categoryKey"`
	TrackingType    string                           `json:"trackingType"`
	RequiresWeight  bool                             `json:"requiresWeight"`
	SessionCount    int                              `json:"sessionCount"`
	MetricKind      string                           `json:"metricKind"`
	BestMetricValue float64                          `json:"bestMetricValue"`
	BestMaxWeight   float64                          `json:"bestMaxWeight"`
	BestSets        []FriendMachineSetResponseType   `json:"bestSets"`
	LastPerformedAt time.Time                        `json:"lastPerformedAt"`
}

type FriendSummaryResponseType struct {
	Friend        FriendProfileInfoType                `json:"friend"`
	WorkoutDates  []string                             `json:"workoutDates"`
	TotalSessions int                                  `json:"totalSessions"`
	TotalWorkouts int64                                `json:"totalWorkouts"`
	TopMachines   []FriendMachineHighlightResponseType `json:"topMachines"`
}

type MachineLeaderboardEntryResponseType struct {
	Rank          int       `json:"rank"`
	UserID        uint      `json:"userId"`
	Name          string    `json:"name"`
	Avatar        string    `json:"avatar"`
	MetricKind    string    `json:"metricKind"`
	MetricValue   float64   `json:"metricValue"`
	MaxWeight     float64   `json:"maxWeight"`
	AchievedAt    time.Time `json:"achievedAt"`
	IsCurrentUser bool      `json:"isCurrentUser"`
}

type MachineLeaderboardResponseType struct {
	CatalogMachineID string                                `json:"catalogMachineId"`
	Entries          []MachineLeaderboardEntryResponseType `json:"entries"`
}

type BatchMachineLeaderboardsResponseType struct {
	ByCatalogMachine map[string][]MachineLeaderboardEntryResponseType `json:"byCatalogMachine"`
}

type FriendWorkoutMachineResponseType struct {
	MachineID        string                         `json:"machineId"`
	CatalogMachineID string                         `json:"catalogMachineId,omitempty"`
	Name             string                         `json:"name"`
	Description      string                         `json:"description,omitempty"`
	Photo            string                         `json:"photo,omitempty"`
	CategoryKey      string                         `json:"categoryKey"`
	TrackingType     string                         `json:"trackingType"`
	RequiresWeight   bool                           `json:"requiresWeight"`
	SessionCount     int                            `json:"sessionCount"`
	MetricKind       string                         `json:"metricKind"`
	BestMetricValue  float64                        `json:"bestMetricValue"`
	BestMaxWeight    float64                        `json:"bestMaxWeight"`
	BestSets         []FriendMachineSetResponseType `json:"bestSets"`
	LastPerformedAt  *time.Time                     `json:"lastPerformedAt,omitempty"`
}

type FriendWorkoutResponseType struct {
	ID           uint                               `json:"id"`
	Title        string                             `json:"title"`
	Description  string                             `json:"description,omitempty"`
	FolderName   string                             `json:"folderName,omitempty"`
	MachineCount int                                `json:"machineCount"`
	Machines     []FriendWorkoutMachineResponseType `json:"machines"`
}

type FriendWorkoutsResponseType struct {
	Friend   FriendProfileInfoType       `json:"friend"`
	Workouts []FriendWorkoutResponseType `json:"workouts"`
}

type CopyFriendWorkoutsInput struct {
	WorkoutIDs []uint `json:"workoutIds"`
}

type CopyFriendWorkoutsResponseType struct {
	Folder      workoutFolderDtos.WorkoutFolderResponseType `json:"folder"`
	Workouts    []workoutDtos.WorkoutResponseType           `json:"workouts"`
	CopiedCount int                                         `json:"copiedCount"`
}

func FromFriendListRows(rows []repositories.FriendListRow) []FriendResponseType {
	items := make([]FriendResponseType, 0, len(rows))
	for _, row := range rows {
		items = append(items, FriendResponseType{
			ID:            row.UserID,
			Name:          row.Name,
			Avatar:        row.Avatar,
			FriendsSince:  row.FriendsSince,
			LastWorkoutAt: row.LastWorkoutAt,
		})
	}
	return items
}

func FromHistorySetsToFriendSets(sets []models.HistorySet) []FriendMachineSetResponseType {
	items := make([]FriendMachineSetResponseType, 0, len(sets))
	for _, set := range sets {
		items = append(items, FriendMachineSetResponseType{
			Weight:          set.Weight,
			Reps:            set.Reps,
			DurationSeconds: set.DurationSeconds,
		})
	}
	return items
}

func FromFriendMachineHighlights(rows []repositories.FriendMachineHighlightRow) []FriendMachineHighlightResponseType {
	items := make([]FriendMachineHighlightResponseType, 0, len(rows))
	for _, row := range rows {
		items = append(items, FriendMachineHighlightResponseType{
			MachineID:       row.UserMachineID,
			Name:            row.Name,
			CategoryKey:     row.CategoryKey,
			TrackingType:    row.TrackingType,
			RequiresWeight:  row.RequiresWeight,
			SessionCount:    row.SessionCount,
			MetricKind:      row.MetricKind,
			BestMetricValue: row.BestMetricValue,
			BestMaxWeight:   row.BestMaxWeight,
			BestSets:        FromHistorySetsToFriendSets(row.BestSets),
			LastPerformedAt: row.LastPerformedAt,
		})
	}
	return items
}

func FromMachineLeaderboardRows(rows []repositories.MachineLeaderboardRow, currentUserID uint) []MachineLeaderboardEntryResponseType {
	entries := make([]MachineLeaderboardEntryResponseType, 0, len(rows))
	for _, row := range rows {
		entries = append(entries, MachineLeaderboardEntryResponseType{
			Rank:          row.Rank,
			UserID:        row.UserID,
			Name:          row.Name,
			Avatar:        row.Avatar,
			MetricKind:    row.MetricKind,
			MetricValue:   row.MetricValue,
			MaxWeight:     row.MaxWeight,
			AchievedAt:    row.AchievedAt,
			IsCurrentUser: row.UserID == currentUserID,
		})
	}
	return entries
}
