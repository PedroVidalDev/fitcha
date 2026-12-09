package com.pedro.fitchaadmin.client.dtos;

import java.time.Instant;
import java.util.List;
import java.util.stream.Collectors;

public record ClientTopMachineDTO(
        String userMachineId,
        String name,
        String categoryKey,
        String photo,
        String trackingType,
        boolean requiresWeight,
        int sessionCount,
        String metricKind,
        double bestMetricValue,
        double bestMaxWeight,
        List<HistorySetDTO> bestSets,
        Instant lastPerformedAt
) {
    public String categoryLabel() {
        return ClientTrainingFormatter.categoryLabel(categoryKey);
    }

    public String bestMetricText() {
        return ClientTrainingFormatter.formatMetric(metricKind, bestMetricValue);
    }

    public String bestMaxWeightText() {
        return ClientTrainingFormatter.formatWeight(bestMaxWeight);
    }

    public boolean isWeightMetric() {
        return "weight".equalsIgnoreCase(metricKind);
    }

    public boolean hasBestSets() {
        return bestSets != null && !bestSets.isEmpty();
    }

    public String bestSetsSummaryText() {
        if (!hasBestSets()) {
            return "";
        }
        return bestSets.stream()
                .map(set -> set.formatted(metricKind))
                .collect(Collectors.joining(" · "));
    }

    public String lastPerformedText() {
        return ClientTrainingFormatter.formatDate(lastPerformedAt);
    }

    public boolean hasPhoto() {
        return photo != null && !photo.isBlank();
    }
}
