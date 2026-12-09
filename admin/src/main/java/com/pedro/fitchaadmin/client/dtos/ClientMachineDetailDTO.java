package com.pedro.fitchaadmin.client.dtos;

import java.util.List;

import com.pedro.fitchaadmin.common.pagination.PageInfo;

public record ClientMachineDetailDTO(
        ClientDTO client,
        ClientUserMachineSummaryDTO machine,
        List<WorkoutRef> workouts,
        WorkoutRef originWorkout,
        HistoryEntryDTO recordEntry,
        HistoryEntryDTO firstEntry,
        HistoryEntryDTO previousEntry,
        HistoryEntryDTO latestEntry,
        int totalSessions,
        String period,
        List<HistoryEntryDTO> historyEntries,
        PageInfo historyPageInfo
) {
    public record WorkoutRef(Long id, String title) {
    }

    public boolean isRecordEntry(String entryId) {
        return recordEntry != null && recordEntry.id() != null && recordEntry.id().equals(entryId);
    }

    public String metricLabel() {
        if ("duration".equalsIgnoreCase(machine.metricKind())) {
            return "Duração total";
        }
        if ("reps".equalsIgnoreCase(machine.metricKind())) {
            return "Repetições totais";
        }
        return "Volume total";
    }
}
