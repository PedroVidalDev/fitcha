package com.pedro.fitchaadmin.client.dtos;

public record WeeklyActivityDayDTO(
        String key,
        String weekdayLabel,
        int dayNumber,
        boolean trained,
        boolean today
) {
}
