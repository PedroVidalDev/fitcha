package com.pedro.fitchaadmin.client.dtos;

import java.time.Instant;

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

    public String lastPerformedText() {
        return ClientTrainingFormatter.formatDate(lastPerformedAt);
    }

    public boolean hasPhoto() {
        return photo != null && !photo.isBlank();
    }
}
