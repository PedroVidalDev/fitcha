package com.pedro.fitchaadmin.client.dtos;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

public record HistoryEntryDTO(
        String id,
        String userMachineId,
        Instant performedAt,
        String metricKind,
        List<HistorySetDTO> sets
) {
    public double totalMetricValue() {
        if (sets == null || sets.isEmpty()) {
            return 0;
        }
        if ("duration".equalsIgnoreCase(metricKind)) {
            return sets.stream().mapToInt(HistorySetDTO::durationSeconds).sum();
        }
        if ("reps".equalsIgnoreCase(metricKind)) {
            return sets.stream().mapToInt(HistorySetDTO::reps).sum();
        }
        return sets.stream()
                .mapToDouble(set -> set.reps() > 0 ? set.weight() * set.reps() : set.weight())
                .sum();
    }

    public double maxWeight() {
        if (sets == null || sets.isEmpty()) {
            return 0;
        }
        return sets.stream().mapToDouble(HistorySetDTO::weight).max().orElse(0);
    }

    public int totalReps() {
        if (sets == null || sets.isEmpty()) {
            return 0;
        }
        return sets.stream().mapToInt(HistorySetDTO::reps).sum();
    }

    public String formattedMetric() {
        return ClientTrainingFormatter.formatMetric(metricKind, totalMetricValue());
    }

    public String formattedMaxWeight() {
        return ClientTrainingFormatter.formatWeight(maxWeight());
    }

    public String performedAtDateText() {
        return ClientTrainingFormatter.formatDate(performedAt);
    }

    public String performedAtDateTimeText() {
        return ClientTrainingFormatter.formatDateTime(performedAt);
    }

    public String setsSummaryText() {
        if (sets == null || sets.isEmpty()) {
            return "Sem séries registradas";
        }
        return sets.stream()
                .map(set -> set.formatted(metricKind))
                .collect(Collectors.joining(" · "));
    }

    public boolean isWeightMetric() {
        return "weight".equalsIgnoreCase(metricKind);
    }
}
