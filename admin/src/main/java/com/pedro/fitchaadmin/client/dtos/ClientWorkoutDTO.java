package com.pedro.fitchaadmin.client.dtos;

import java.time.Instant;
import java.util.List;

public record ClientWorkoutDTO(
        Long id,
        String title,
        String description,
        int position,
        Instant createdAt,
        Instant updatedAt,
        List<ClientUserMachineSummaryDTO> machines
) {
    public int machineCount() {
        return machines == null ? 0 : machines.size();
    }

    public int totalSessions() {
        if (machines == null) {
            return 0;
        }
        return machines.stream().mapToInt(ClientUserMachineSummaryDTO::sessionCount).sum();
    }

    public boolean hasDescription() {
        return description != null && !description.isBlank();
    }
}
