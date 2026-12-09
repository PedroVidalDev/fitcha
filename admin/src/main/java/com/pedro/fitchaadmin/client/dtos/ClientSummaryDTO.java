package com.pedro.fitchaadmin.client.dtos;

import java.util.List;

public record ClientSummaryDTO(
        ClientDTO client,
        int streak,
        int recentWorkoutDays,
        int monthlyWorkoutDays,
        int totalWorkoutDays,
        int totalSessions,
        int totalWorkouts,
        int totalMachines,
        String lastWorkoutLabel,
        List<WeeklyActivityDayDTO> weekActivity,
        List<ClientTopMachineDTO> topMachines,
        List<ClientWorkoutDTO> workouts,
        List<ClientUserMachineSummaryDTO> unassignedMachines
) {
    public boolean hasLastWorkout() {
        return lastWorkoutLabel != null && !lastWorkoutLabel.isBlank();
    }
}
