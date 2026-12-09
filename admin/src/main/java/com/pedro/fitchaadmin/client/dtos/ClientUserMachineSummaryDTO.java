package com.pedro.fitchaadmin.client.dtos;

import java.time.Instant;
import java.util.List;

public record ClientUserMachineSummaryDTO(
        String id,
        String catalogMachineId,
        String name,
        String description,
        String categoryKey,
        String trackingType,
        boolean requiresWeight,
        String metricKind,
        String photo,
        List<String> images,
        int sessionCount,
        Instant lastPerformedAt,
        HistoryEntryDTO recordEntry,
        HistoryEntryDTO latestEntry
) {
    public String categoryLabel() {
        return ClientTrainingFormatter.categoryLabel(categoryKey);
    }

    public String trackingLabel() {
        return ClientTrainingFormatter.trackingLabel(trackingType, requiresWeight);
    }

    public boolean hasPhoto() {
        return photo != null && !photo.isBlank();
    }

    public boolean hasImages() {
        return images != null && !images.isEmpty();
    }

    public int imageCount() {
        return images == null ? 0 : images.size();
    }

    public boolean hasRecord() {
        return recordEntry != null;
    }

    public boolean hasLatest() {
        return latestEntry != null;
    }

    public String lastPerformedText() {
        return ClientTrainingFormatter.formatDate(lastPerformedAt);
    }

    public boolean isCustom() {
        return catalogMachineId == null || catalogMachineId.isBlank();
    }
}
