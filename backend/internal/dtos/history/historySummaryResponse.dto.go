package dtos

import "fitcha/internal/models"

type MachineHistorySummaryResponseType struct {
	Latest       *HistoryEntryResponseType  `json:"latest"`
	Previous     *HistoryEntryResponseType  `json:"previous"`
	First        *HistoryEntryResponseType  `json:"first"`
	Record       *HistoryEntryResponseType  `json:"record"`
	SessionCount int                        `json:"sessionCount"`
	Recent       []HistoryEntryResponseType `json:"recent"`
}

type HistorySummaryResponseType struct {
	WorkoutDates []string                                     `json:"workoutDates"`
	ByMachine    map[string]MachineHistorySummaryResponseType `json:"byMachine"`
}

func fromOptionalHistoryEntryModel(entry *models.HistoryEntry) *HistoryEntryResponseType {
	if entry == nil {
		return nil
	}

	mapped := FromHistoryEntryModel(*entry)
	return &mapped
}

func FromMachineHistorySummary(
	latest *models.HistoryEntry,
	previous *models.HistoryEntry,
	first *models.HistoryEntry,
	record *models.HistoryEntry,
	sessionCount int,
	recent []models.HistoryEntry,
) MachineHistorySummaryResponseType {
	recentResponses := make([]HistoryEntryResponseType, 0, len(recent))
	for _, entry := range recent {
		recentResponses = append(recentResponses, FromHistoryEntryModel(entry))
	}

	return MachineHistorySummaryResponseType{
		Latest:       fromOptionalHistoryEntryModel(latest),
		Previous:     fromOptionalHistoryEntryModel(previous),
		First:        fromOptionalHistoryEntryModel(first),
		Record:       fromOptionalHistoryEntryModel(record),
		SessionCount: sessionCount,
		Recent:       recentResponses,
	}
}
