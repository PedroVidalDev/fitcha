package com.pedro.fitchaadmin.client.dtos;

public record HistorySetDTO(
        int position,
        double weight,
        int reps,
        int durationSeconds
) {
    public String formatted(String metricKind) {
        if ("duration".equalsIgnoreCase(metricKind)) {
            return ClientTrainingFormatter.formatDuration(durationSeconds);
        }
        if ("reps".equalsIgnoreCase(metricKind)) {
            return reps + " reps";
        }
        if (reps > 0) {
            return ClientTrainingFormatter.formatWeight(weight) + " × " + reps;
        }
        return ClientTrainingFormatter.formatWeight(weight);
    }
}
