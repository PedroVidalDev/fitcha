package dtos

import (
	"fitcha/internal/models"
	"time"
)

type GenerateProgressAnalysisRequest struct {
	Locale string `json:"locale"`
}

type ProgressAnalysisMetricsResponse struct {
	WindowDays             int     `json:"windowDays"`
	WorkoutDaysCount       int     `json:"workoutDaysCount"`
	Recent30dWorkoutDays   int     `json:"recent30dWorkoutDays"`
	Previous30dWorkoutDays int     `json:"previous30dWorkoutDays"`
	TotalSessionsCount     int     `json:"totalSessionsCount"`
	TotalSets              int     `json:"totalSets"`
	TotalReps              int     `json:"totalReps"`
	TotalVolumeKg          float64 `json:"totalVolumeKg"`
	Recent30dVolumeKg      float64 `json:"recent30dVolumeKg"`
	Previous30dVolumeKg    float64 `json:"previous30dVolumeKg"`
	VolumeDeltaPct         float64 `json:"volumeDeltaPct"`
	ExercisesTracked       int     `json:"exercisesTracked"`
	PersonalRecordsCount   int     `json:"personalRecordsCount"`
	AnalyzedFrom           string  `json:"analyzedFrom"`
	AnalyzedTo             string  `json:"analyzedTo"`
}

type ProgressAnalysisResponse struct {
	ID              string                          `json:"id"`
	Score           int                             `json:"score"`
	StatusKey       string                          `json:"statusKey"`
	Overview        string                          `json:"overview"`
	Strengths       []string                        `json:"strengths"`
	Weaknesses      []string                        `json:"weaknesses"`
	Tips            []string                        `json:"tips"`
	MetricsSnapshot ProgressAnalysisMetricsResponse `json:"metricsSnapshot"`
	UsedFreeQuota   bool                            `json:"usedFreeQuota"`
	Locale          string                          `json:"locale"`
	CreatedAt       time.Time                       `json:"createdAt"`
}

type ProgressAnalysisStatusResponse struct {
	FreeAvailable          bool                      `json:"freeAvailable"`
	NextFreeAt             *time.Time                `json:"nextFreeAt"`
	DaysUntilNextFree      int                       `json:"daysUntilNextFree"`
	UserCredits            int                       `json:"userCredits"`
	CanAnalyze             bool                      `json:"canAnalyze"`
	RequiresCredit         bool                      `json:"requiresCredit"`
	LoggedWorkoutDays60d   int                       `json:"loggedWorkoutDays60d"`
	MinWorkoutDaysRequired int                       `json:"minWorkoutDaysRequired"`
	LatestAnalysis         *ProgressAnalysisResponse `json:"latestAnalysis"`
}

type GenerateProgressAnalysisResponse struct {
	Analysis         ProgressAnalysisResponse       `json:"analysis"`
	RemainingCredits int                            `json:"remainingCredits"`
	Status           ProgressAnalysisStatusResponse `json:"status"`
}

func FromProgressAnalysisModel(analysis models.ProgressAnalysis) ProgressAnalysisResponse {
	strengths := []string(analysis.Strengths)
	if strengths == nil {
		strengths = []string{}
	}

	weaknesses := []string(analysis.Weaknesses)
	if weaknesses == nil {
		weaknesses = []string{}
	}

	tips := []string(analysis.Tips)
	if tips == nil {
		tips = []string{}
	}

	return ProgressAnalysisResponse{
		ID:         analysis.ID,
		Score:      analysis.Score,
		StatusKey:  analysis.StatusKey,
		Overview:   analysis.Overview,
		Strengths:  strengths,
		Weaknesses: weaknesses,
		Tips:       tips,
		MetricsSnapshot: ProgressAnalysisMetricsResponse{
			WindowDays:             analysis.MetricsSnapshot.WindowDays,
			WorkoutDaysCount:       analysis.MetricsSnapshot.WorkoutDaysCount,
			Recent30dWorkoutDays:   analysis.MetricsSnapshot.Recent30dWorkoutDays,
			Previous30dWorkoutDays: analysis.MetricsSnapshot.Previous30dWorkoutDays,
			TotalSessionsCount:     analysis.MetricsSnapshot.TotalSessionsCount,
			TotalSets:              analysis.MetricsSnapshot.TotalSets,
			TotalReps:              analysis.MetricsSnapshot.TotalReps,
			TotalVolumeKg:          analysis.MetricsSnapshot.TotalVolumeKg,
			Recent30dVolumeKg:      analysis.MetricsSnapshot.Recent30dVolumeKg,
			Previous30dVolumeKg:    analysis.MetricsSnapshot.Previous30dVolumeKg,
			VolumeDeltaPct:         analysis.MetricsSnapshot.VolumeDeltaPct,
			ExercisesTracked:       analysis.MetricsSnapshot.ExercisesTracked,
			PersonalRecordsCount:   analysis.MetricsSnapshot.PersonalRecordsCount,
			AnalyzedFrom:           analysis.MetricsSnapshot.AnalyzedFrom,
			AnalyzedTo:             analysis.MetricsSnapshot.AnalyzedTo,
		},
		UsedFreeQuota: analysis.UsedFreeQuota,
		Locale:        analysis.Locale,
		CreatedAt:     analysis.CreatedAt,
	}
}

func FromProgressAnalysisModels(analyses []models.ProgressAnalysis) []ProgressAnalysisResponse {
	items := make([]ProgressAnalysisResponse, 0, len(analyses))
	for _, analysis := range analyses {
		items = append(items, FromProgressAnalysisModel(analysis))
	}
	return items
}
