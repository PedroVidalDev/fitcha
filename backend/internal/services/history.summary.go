package services

import (
	"errors"
	"fitcha/internal/models"
	"strings"
	"time"
)

const maxSummaryWorkoutDates = 365

type MachineHistorySummaryResult struct {
	Latest       *models.HistoryEntry
	Previous     *models.HistoryEntry
	First        *models.HistoryEntry
	Record       *models.HistoryEntry
	SessionCount int
	Recent       []models.HistoryEntry
}

type HistorySummaryResult struct {
	WorkoutDates []string
	ByMachine    map[string]MachineHistorySummaryResult
}

func ParseHistoryPeriod(rawPeriod string, now time.Time) (*time.Time, error) {
	period := strings.ToLower(strings.TrimSpace(rawPeriod))
	switch period {
	case "", "all":
		return nil, nil
	case "3m":
		since := now.UTC().AddDate(0, -3, 0)
		return &since, nil
	case "1y":
		since := now.UTC().AddDate(-1, 0, 0)
		return &since, nil
	default:
		return nil, errors.New("periodo de historico invalido")
	}
}

func (s *HistoryService) GetSummaryByUserID(userID uint) (HistorySummaryResult, error) {
	summaryData, err := s.history.FindSummaryDataByUserID(userID, maxSummaryWorkoutDates)
	if err != nil {
		return HistorySummaryResult{}, err
	}

	byMachine := make(map[string]MachineHistorySummaryResult, len(summaryData.Machines))
	for _, machineData := range summaryData.Machines {
		recent := make([]models.HistoryEntry, 0, len(machineData.RecentIDs))
		for _, id := range machineData.RecentIDs {
			if entry, ok := summaryData.EntriesByID[id]; ok {
				recent = append(recent, entry)
			}
		}

		var latest *models.HistoryEntry
		var previous *models.HistoryEntry
		if len(recent) > 0 {
			entry := recent[len(recent)-1]
			latest = &entry
		}
		if len(recent) > 1 {
			entry := recent[len(recent)-2]
			previous = &entry
		}

		var first *models.HistoryEntry
		if entry, ok := summaryData.EntriesByID[machineData.FirstID]; ok {
			copyEntry := entry
			first = &copyEntry
		}

		var record *models.HistoryEntry
		if entry, ok := summaryData.EntriesByID[machineData.RecordID]; ok {
			copyEntry := entry
			record = &copyEntry
		}

		byMachine[machineData.MachineID] = MachineHistorySummaryResult{
			Latest:       latest,
			Previous:     previous,
			First:        first,
			Record:       record,
			SessionCount: machineData.SessionCount,
			Recent:       recent,
		}
	}

	return HistorySummaryResult{
		WorkoutDates: summaryData.WorkoutDates,
		ByMachine:    byMachine,
	}, nil
}
