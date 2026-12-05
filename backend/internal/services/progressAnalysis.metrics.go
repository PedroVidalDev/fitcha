package services

import (
	"fitcha/internal/models"
	"math"
	"sort"
	"strings"
	"time"
)

const (
	progressAnalysisWindowDays         = 60
	progressAnalysisHalfWindowDays     = 30
	progressAnalysisMinWorkoutDays     = 2
	progressAnalysisMaxExerciseDetails = 18
)

type progressAnalysisCategoryStats struct {
	CategoryKey        string  `json:"categoryKey"`
	Recent30dSets      int     `json:"recent30dSets"`
	Previous30dSets    int     `json:"previous30dSets"`
	Recent30dVolumeKg  float64 `json:"recent30dVolumeKg"`
	Previous30dVolKg   float64 `json:"previous30dVolumeKg"`
	Recent30dSessions  int     `json:"recent30dSessions"`
	EstimatedSetsPerWk float64 `json:"estimatedSetsPerWeek"`
}

type progressAnalysisExerciseStats struct {
	Name                   string  `json:"name"`
	CategoryKey            string  `json:"categoryKey"`
	TrackingType           string  `json:"trackingType"`
	RequiresWeight         bool    `json:"requiresWeight"`
	SessionsIn60d          int     `json:"sessionsIn60d"`
	Recent30dSessions      int     `json:"recent30dSessions"`
	Previous30dSessions    int     `json:"previous30dSessions"`
	FirstDate              string  `json:"firstDate"`
	LatestDate             string  `json:"latestDate"`
	FirstMaxWeightKg       float64 `json:"firstMaxWeightKg,omitempty"`
	LatestMaxWeightKg      float64 `json:"latestMaxWeightKg,omitempty"`
	AllTimeMaxWeightKg     float64 `json:"allTimeMaxWeightKg,omitempty"`
	FirstEstimated1RMKg    float64 `json:"firstEstimated1RMKg,omitempty"`
	LatestEstimated1RMKg   float64 `json:"latestEstimated1RMKg,omitempty"`
	AllTimeBest1RMKg       float64 `json:"allTimeBest1RMKg,omitempty"`
	FirstSessionVolumeKg   float64 `json:"firstSessionVolumeKg,omitempty"`
	LatestSessionVolumeKg  float64 `json:"latestSessionVolumeKg,omitempty"`
	FirstSessionReps       int     `json:"firstSessionReps,omitempty"`
	LatestSessionReps      int     `json:"latestSessionReps,omitempty"`
	FirstSessionDurationS  int     `json:"firstSessionDurationSeconds,omitempty"`
	LatestSessionDurationS int     `json:"latestSessionDurationSeconds,omitempty"`
	HitRecentPR            bool    `json:"hitRecentPR"`
	Trend                  string  `json:"trend"`
}

type progressAnalysisDataset struct {
	Snapshot               models.ProgressAnalysisMetricsSnapshot `json:"snapshot"`
	WorkoutDates60d        []string                               `json:"workoutDates60d"`
	DaysSinceLastWorkout   int                                    `json:"daysSinceLastWorkout"`
	AverageDaysBetween     float64                                `json:"averageDaysBetweenWorkouts"`
	LongestGapDays         int                                    `json:"longestGapDays"`
	AverageSetsPerWorkout  float64                                `json:"averageSetsPerWorkoutDay"`
	AverageRepsPerSet      float64                                `json:"averageRepsPerSet"`
	Recent30dSets          int                                    `json:"recent30dSets"`
	Previous30dSets        int                                    `json:"previous30dSets"`
	Recent30dReps          int                                    `json:"recent30dReps"`
	Previous30dReps        int                                    `json:"previous30dReps"`
	Recent30dDurationSec   int                                    `json:"recent30dDurationSeconds"`
	Previous30dDurationSec int                                    `json:"previous30dDurationSeconds"`
	CategoryBreakdown      []progressAnalysisCategoryStats        `json:"categoryBreakdown"`
	Exercises              []progressAnalysisExerciseStats        `json:"exercises"`
}

type machineEntryMetric struct {
	performedAt     time.Time
	setsCount       int
	totalReps       int
	totalDurationS  int
	totalVolumeKg   float64
	maxWeightKg     float64
	estimated1RMKg  float64
	primaryScore    float64
	isRecent30d     bool
	isPrevious30d   bool
}

func buildProgressAnalysisDataset(
	now time.Time,
	userMachines []models.UserMachine,
	allEntries []models.HistoryEntry,
) progressAnalysisDataset {
	nowUTC := now.UTC()
	windowStart := nowUTC.AddDate(0, 0, -progressAnalysisWindowDays)
	recentStart := nowUTC.AddDate(0, 0, -progressAnalysisHalfWindowDays)

	machineByID := make(map[string]models.UserMachine, len(userMachines))
	for _, machine := range userMachines {
		machineByID[machine.ID] = machine
	}

	allTimeBestScoreByMachine := make(map[string]float64)
	allTimeBestWeightByMachine := make(map[string]float64)
	allTimeBest1RMByMachine := make(map[string]float64)
	allTimeBestEntryTimeByMachine := make(map[string]time.Time)

	entries60dByMachine := make(map[string][]machineEntryMetric)
	workoutDays60dSet := make(map[string]struct{})
	recent30dDaysSet := make(map[string]struct{})
	previous30dDaysSet := make(map[string]struct{})

	type categoryAgg struct {
		recentSets       int
		previousSets     int
		recentVolumeKg   float64
		previousVolumeKg float64
		recentDays       map[string]struct{}
	}
	categoryMap := make(map[string]*categoryAgg)

	var totalSessions60d int
	var totalSets60d int
	var totalReps60d int
	var totalVolume60d float64
	var recent30dSets int
	var previous30dSets int
	var recent30dReps int
	var previous30dReps int
	var recent30dVolume float64
	var previous30dVolume float64
	var recent30dDuration int
	var previous30dDuration int
	var weightedSetsCount int

	for _, entry := range allEntries {
		machine, ok := machineByID[entry.UserMachineID]
		trackingType := string(models.MachineTrackingTypeSets)
		requiresWeight := true
		categoryKey := "outros"
		if ok {
			trackingType = machine.EffectiveTrackingType()
			requiresWeight = machine.EffectiveRequiresWeight()
			categoryKey = resolveEffectiveCategoryKey(machine)
		}

		metric := computeEntryMetric(entry, trackingType, requiresWeight, recentStart)

		if metric.primaryScore > allTimeBestScoreByMachine[entry.UserMachineID] ||
			(metric.primaryScore == allTimeBestScoreByMachine[entry.UserMachineID] &&
				entry.PerformedAt.After(allTimeBestEntryTimeByMachine[entry.UserMachineID])) {
			allTimeBestScoreByMachine[entry.UserMachineID] = metric.primaryScore
			allTimeBestEntryTimeByMachine[entry.UserMachineID] = entry.PerformedAt
		}
		if metric.maxWeightKg > allTimeBestWeightByMachine[entry.UserMachineID] {
			allTimeBestWeightByMachine[entry.UserMachineID] = metric.maxWeightKg
		}
		if metric.estimated1RMKg > allTimeBest1RMByMachine[entry.UserMachineID] {
			allTimeBest1RMByMachine[entry.UserMachineID] = metric.estimated1RMKg
		}

		if entry.PerformedAt.UTC().Before(windowStart) {
			continue
		}

		dayKey := entry.PerformedAt.UTC().Format("2006-01-02")
		workoutDays60dSet[dayKey] = struct{}{}
		totalSessions60d++
		totalSets60d += metric.setsCount
		totalReps60d += metric.totalReps
		totalVolume60d += metric.totalVolumeKg
		if trackingType != string(models.MachineTrackingTypeDuration) && metric.totalReps > 0 {
			weightedSetsCount += metric.setsCount
		}

		agg, exists := categoryMap[categoryKey]
		if !exists {
			agg = &categoryAgg{recentDays: make(map[string]struct{})}
			categoryMap[categoryKey] = agg
		}

		if metric.isRecent30d {
			recent30dDaysSet[dayKey] = struct{}{}
			recent30dSets += metric.setsCount
			recent30dReps += metric.totalReps
			recent30dVolume += metric.totalVolumeKg
			recent30dDuration += metric.totalDurationS

			agg.recentSets += metric.setsCount
			agg.recentVolumeKg += metric.totalVolumeKg
			agg.recentDays[dayKey] = struct{}{}
		} else {
			previous30dDaysSet[dayKey] = struct{}{}
			previous30dSets += metric.setsCount
			previous30dReps += metric.totalReps
			previous30dVolume += metric.totalVolumeKg
			previous30dDuration += metric.totalDurationS

			agg.previousSets += metric.setsCount
			agg.previousVolumeKg += metric.totalVolumeKg
		}

		entries60dByMachine[entry.UserMachineID] = append(entries60dByMachine[entry.UserMachineID], metric)
	}

	workoutDates := make([]string, 0, len(workoutDays60dSet))
	for dayKey := range workoutDays60dSet {
		workoutDates = append(workoutDates, dayKey)
	}
	sort.Strings(workoutDates)

	daysSinceLast, avgGap, longestGap := computeWorkoutDateCadence(workoutDates, nowUTC)

	categories := make([]progressAnalysisCategoryStats, 0, len(categoryMap))
	for key, agg := range categoryMap {
		categories = append(categories, progressAnalysisCategoryStats{
			CategoryKey:        key,
			Recent30dSets:      agg.recentSets,
			Previous30dSets:    agg.previousSets,
			Recent30dVolumeKg:  roundToOneDecimal(agg.recentVolumeKg),
			Previous30dVolKg:   roundToOneDecimal(agg.previousVolumeKg),
			Recent30dSessions:  len(agg.recentDays),
			EstimatedSetsPerWk: roundToOneDecimal(float64(agg.recentSets) / (float64(progressAnalysisHalfWindowDays) / 7.0)),
		})
	}
	sort.Slice(categories, func(i, j int) bool {
		if categories[i].Recent30dSets == categories[j].Recent30dSets {
			return categories[i].CategoryKey < categories[j].CategoryKey
		}
		return categories[i].Recent30dSets > categories[j].Recent30dSets
	})

	exercises := make([]progressAnalysisExerciseStats, 0, len(entries60dByMachine))
	personalRecordsCount := 0

	for machineID, metrics := range entries60dByMachine {
		sort.Slice(metrics, func(i, j int) bool {
			return metrics[i].performedAt.Before(metrics[j].performedAt)
		})

		machine, ok := machineByID[machineID]
		name := "Exercicio"
		categoryKey := "outros"
		trackingType := string(models.MachineTrackingTypeSets)
		requiresWeight := true
		if ok {
			name = resolveEffectiveMachineName(machine)
			categoryKey = resolveEffectiveCategoryKey(machine)
			trackingType = machine.EffectiveTrackingType()
			requiresWeight = machine.EffectiveRequiresWeight()
		}

		first := metrics[0]
		latest := metrics[len(metrics)-1]

		recentCount := 0
		prevCount := 0
		recentBestScore := 0.0
		for _, item := range metrics {
			if item.isRecent30d {
				recentCount++
				if item.primaryScore > recentBestScore {
					recentBestScore = item.primaryScore
				}
			} else {
				prevCount++
			}
		}

		allTimeBest := allTimeBestScoreByMachine[machineID]
		hitRecentPR := recentCount > 0 && allTimeBest > 0 && recentBestScore >= allTimeBest && len(metrics) >= 2
		if hitRecentPR {
			personalRecordsCount++
		}

		trend := classifyExerciseTrend(metrics)

		stat := progressAnalysisExerciseStats{
			Name:                name,
			CategoryKey:         categoryKey,
			TrackingType:        trackingType,
			RequiresWeight:      requiresWeight,
			SessionsIn60d:       len(metrics),
			Recent30dSessions:   recentCount,
			Previous30dSessions: prevCount,
			FirstDate:           first.performedAt.UTC().Format("2006-01-02"),
			LatestDate:          latest.performedAt.UTC().Format("2006-01-02"),
			HitRecentPR:         hitRecentPR,
			Trend:               trend,
		}

		if trackingType == string(models.MachineTrackingTypeDuration) {
			stat.FirstSessionDurationS = first.totalDurationS
			stat.LatestSessionDurationS = latest.totalDurationS
		} else {
			stat.FirstSessionReps = first.totalReps
			stat.LatestSessionReps = latest.totalReps
			if requiresWeight {
				stat.FirstMaxWeightKg = roundToOneDecimal(first.maxWeightKg)
				stat.LatestMaxWeightKg = roundToOneDecimal(latest.maxWeightKg)
				stat.AllTimeMaxWeightKg = roundToOneDecimal(allTimeBestWeightByMachine[machineID])
				stat.FirstEstimated1RMKg = roundToOneDecimal(first.estimated1RMKg)
				stat.LatestEstimated1RMKg = roundToOneDecimal(latest.estimated1RMKg)
				stat.AllTimeBest1RMKg = roundToOneDecimal(allTimeBest1RMByMachine[machineID])
				stat.FirstSessionVolumeKg = roundToOneDecimal(first.totalVolumeKg)
				stat.LatestSessionVolumeKg = roundToOneDecimal(latest.totalVolumeKg)
			}
		}

		exercises = append(exercises, stat)
	}

	sort.Slice(exercises, func(i, j int) bool {
		if exercises[i].SessionsIn60d == exercises[j].SessionsIn60d {
			return exercises[i].LatestSessionVolumeKg > exercises[j].LatestSessionVolumeKg
		}
		return exercises[i].SessionsIn60d > exercises[j].SessionsIn60d
	})

	exercisesTracked := len(exercises)
	if len(exercises) > progressAnalysisMaxExerciseDetails {
		exercises = exercises[:progressAnalysisMaxExerciseDetails]
	}

	volumeDeltaPct := 0.0
	if previous30dVolume > 0 {
		volumeDeltaPct = roundToOneDecimal(((recent30dVolume - previous30dVolume) / previous30dVolume) * 100)
	}

	avgSetsPerDay := 0.0
	if len(workoutDates) > 0 {
		avgSetsPerDay = roundToOneDecimal(float64(totalSets60d) / float64(len(workoutDates)))
	}

	avgRepsPerSet := 0.0
	if weightedSetsCount > 0 {
		avgRepsPerSet = roundToOneDecimal(float64(totalReps60d) / float64(weightedSetsCount))
	}

	snapshot := models.ProgressAnalysisMetricsSnapshot{
		WindowDays:             progressAnalysisWindowDays,
		WorkoutDaysCount:       len(workoutDates),
		Recent30dWorkoutDays:   len(recent30dDaysSet),
		Previous30dWorkoutDays: len(previous30dDaysSet),
		TotalSessionsCount:     totalSessions60d,
		TotalSets:              totalSets60d,
		TotalReps:              totalReps60d,
		TotalVolumeKg:          roundToOneDecimal(totalVolume60d),
		Recent30dVolumeKg:      roundToOneDecimal(recent30dVolume),
		Previous30dVolumeKg:    roundToOneDecimal(previous30dVolume),
		VolumeDeltaPct:         volumeDeltaPct,
		ExercisesTracked:       exercisesTracked,
		PersonalRecordsCount:   personalRecordsCount,
		AnalyzedFrom:           windowStart.Format("2006-01-02"),
		AnalyzedTo:             nowUTC.Format("2006-01-02"),
	}

	return progressAnalysisDataset{
		Snapshot:               snapshot,
		WorkoutDates60d:        workoutDates,
		DaysSinceLastWorkout:   daysSinceLast,
		AverageDaysBetween:     avgGap,
		LongestGapDays:         longestGap,
		AverageSetsPerWorkout:  avgSetsPerDay,
		AverageRepsPerSet:      avgRepsPerSet,
		Recent30dSets:          recent30dSets,
		Previous30dSets:        previous30dSets,
		Recent30dReps:          recent30dReps,
		Previous30dReps:        previous30dReps,
		Recent30dDurationSec:   recent30dDuration,
		Previous30dDurationSec: previous30dDuration,
		CategoryBreakdown:      categories,
		Exercises:              exercises,
	}
}

func computeEntryMetric(
	entry models.HistoryEntry,
	trackingType string,
	requiresWeight bool,
	recentStart time.Time,
) machineEntryMetric {
	metric := machineEntryMetric{
		performedAt:   entry.PerformedAt.UTC(),
		setsCount:     len(entry.Sets),
		isRecent30d:   !entry.PerformedAt.UTC().Before(recentStart),
		isPrevious30d: entry.PerformedAt.UTC().Before(recentStart),
	}

	for _, set := range entry.Sets {
		metric.totalReps += set.Reps
		metric.totalDurationS += set.DurationSeconds

		if set.Weight > metric.maxWeightKg {
			metric.maxWeightKg = set.Weight
		}

		if trackingType == string(models.MachineTrackingTypeDuration) {
			continue
		}

		if requiresWeight {
			if set.Reps > 0 {
				metric.totalVolumeKg += set.Weight * float64(set.Reps)
				e1rm := estimateEpley1RM(set.Weight, set.Reps)
				if e1rm > metric.estimated1RMKg {
					metric.estimated1RMKg = e1rm
				}
			} else if set.Weight > 0 {
				metric.totalVolumeKg += set.Weight
				if set.Weight > metric.estimated1RMKg {
					metric.estimated1RMKg = set.Weight
				}
			}
		}
	}

	switch {
	case trackingType == string(models.MachineTrackingTypeDuration):
		metric.primaryScore = float64(metric.totalDurationS)
	case !requiresWeight:
		metric.primaryScore = float64(metric.totalReps)
	default:
		metric.primaryScore = metric.totalVolumeKg
	}

	return metric
}

func estimateEpley1RM(weight float64, reps int) float64 {
	if weight <= 0 || reps <= 0 {
		return 0
	}
	if reps == 1 {
		return weight
	}
	cappedReps := reps
	if cappedReps > 15 {
		cappedReps = 15
	}
	return weight * (1.0 + float64(cappedReps)/30.0)
}

func classifyExerciseTrend(sortedMetrics []machineEntryMetric) string {
	if len(sortedMetrics) < 2 {
		return "single_session"
	}

	first := sortedMetrics[0].primaryScore
	latest := sortedMetrics[len(sortedMetrics)-1].primaryScore
	if first <= 0 {
		if latest > 0 {
			return "up"
		}
		return "steady"
	}

	changePct := ((latest - first) / first) * 100
	switch {
	case changePct >= 5.0:
		return "up"
	case changePct <= -5.0:
		return "down"
	default:
		return "steady"
	}
}

func computeWorkoutDateCadence(sortedDates []string, nowUTC time.Time) (int, float64, int) {
	if len(sortedDates) == 0 {
		return 0, 0, 0
	}

	parsed := make([]time.Time, 0, len(sortedDates))
	for _, raw := range sortedDates {
		t, err := time.Parse("2006-01-02", raw)
		if err != nil {
			continue
		}
		parsed = append(parsed, t)
	}
	if len(parsed) == 0 {
		return 0, 0, 0
	}

	today := time.Date(nowUTC.Year(), nowUTC.Month(), nowUTC.Day(), 0, 0, 0, 0, time.UTC)
	daysSinceLast := int(today.Sub(parsed[len(parsed)-1]).Hours() / 24)
	if daysSinceLast < 0 {
		daysSinceLast = 0
	}

	if len(parsed) == 1 {
		return daysSinceLast, 0, daysSinceLast
	}

	totalGap := 0
	longestGap := daysSinceLast
	for i := 1; i < len(parsed); i++ {
		gap := int(parsed[i].Sub(parsed[i-1]).Hours() / 24)
		if gap < 0 {
			gap = 0
		}
		totalGap += gap
		if gap > longestGap {
			longestGap = gap
		}
	}

	avgGap := roundToOneDecimal(float64(totalGap) / float64(len(parsed)-1))
	return daysSinceLast, avgGap, longestGap
}

func resolveEffectiveMachineName(machine models.UserMachine) string {
	if machine.Machine != nil && strings.TrimSpace(machine.Machine.Name) != "" {
		return strings.TrimSpace(machine.Machine.Name)
	}
	if strings.TrimSpace(machine.Name) != "" {
		return strings.TrimSpace(machine.Name)
	}
	return "Exercicio"
}

func resolveEffectiveCategoryKey(machine models.UserMachine) string {
	if machine.Machine != nil && strings.TrimSpace(machine.Machine.CategoryKey) != "" {
		return strings.TrimSpace(machine.Machine.CategoryKey)
	}
	if strings.TrimSpace(machine.CategoryKey) != "" {
		return strings.TrimSpace(machine.CategoryKey)
	}
	return "outros"
}

func roundToOneDecimal(value float64) float64 {
	return math.Round(value*10) / 10
}
