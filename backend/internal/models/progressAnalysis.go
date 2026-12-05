package models

import (
	"database/sql/driver"
	"encoding/json"
	"errors"
	"strings"
	"time"
)

type ProgressAnalysisStatusKey string

const (
	ProgressStatusPeak       ProgressAnalysisStatusKey = "peak"
	ProgressStatusProgress   ProgressAnalysisStatusKey = "progress"
	ProgressStatusSteady     ProgressAnalysisStatusKey = "steady"
	ProgressStatusPlateau    ProgressAnalysisStatusKey = "plateau"
	ProgressStatusRegression ProgressAnalysisStatusKey = "regression"
)

type ProgressAnalysisMetricsSnapshot struct {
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

func (m ProgressAnalysisMetricsSnapshot) Value() (driver.Value, error) {
	raw, err := json.Marshal(m)
	if err != nil {
		return nil, err
	}

	return string(raw), nil
}

func (m *ProgressAnalysisMetricsSnapshot) Scan(value any) error {
	if value == nil {
		*m = ProgressAnalysisMetricsSnapshot{}
		return nil
	}

	var raw []byte
	switch typed := value.(type) {
	case []byte:
		raw = typed
	case string:
		raw = []byte(typed)
	default:
		return errors.New("tipo invalido para metrics_snapshot")
	}

	if len(raw) == 0 {
		*m = ProgressAnalysisMetricsSnapshot{}
		return nil
	}

	return json.Unmarshal(raw, m)
}

type ProgressAnalysis struct {
	ID              string                          `gorm:"primaryKey;size:16" json:"id"`
	UserID          uint                            `gorm:"not null;index" json:"userId"`
	Score           int                             `gorm:"not null" json:"score"`
	StatusKey       string                          `gorm:"size:24;not null" json:"statusKey"`
	Overview        string                          `gorm:"type:text;not null" json:"overview"`
	Strengths       StringList                      `gorm:"type:jsonb;not null;default:'[]'" json:"strengths"`
	Weaknesses      StringList                      `gorm:"type:jsonb;not null;default:'[]'" json:"weaknesses"`
	Tips            StringList                      `gorm:"type:jsonb;not null;default:'[]'" json:"tips"`
	MetricsSnapshot ProgressAnalysisMetricsSnapshot `gorm:"type:jsonb;not null;default:'{}'" json:"metricsSnapshot"`
	UsedFreeQuota   bool                            `gorm:"not null;default:false" json:"usedFreeQuota"`
	Locale          string                          `gorm:"size:10;not null;default:'pt-BR'" json:"locale"`
	CreatedAt       time.Time                       `json:"createdAt"`
	UpdatedAt       time.Time                       `json:"updatedAt"`
	User            User                            `gorm:"foreignKey:UserID;references:ID;constraint:OnDelete:CASCADE;" json:"-"`
}

func (ProgressAnalysis) TableName() string {
	return "tb_progress_analyses"
}

func IsValidProgressAnalysisStatusKey(value string) bool {
	switch ProgressAnalysisStatusKey(strings.ToLower(strings.TrimSpace(value))) {
	case ProgressStatusPeak,
		ProgressStatusProgress,
		ProgressStatusSteady,
		ProgressStatusPlateau,
		ProgressStatusRegression:
		return true
	default:
		return false
	}
}
