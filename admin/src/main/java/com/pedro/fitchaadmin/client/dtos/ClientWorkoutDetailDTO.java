package com.pedro.fitchaadmin.client.dtos;

public record ClientWorkoutDetailDTO(
        ClientDTO client,
        ClientWorkoutDTO workout
) {
}
