package com.pedro.fitchaadmin.client.dtos;

import java.time.Instant;
import java.util.Locale;

import com.pedro.fitchaadmin.client.entities.Client;

public record ClientDTO(
        Long id,
        String name,
        String email,
        String avatar,
        long credits,
        boolean verified,
        Instant createdAt,
        Instant updatedAt
) {
    public ClientDTO(Client client, String resolvedAvatar) {
        this(
                client.getId(),
                client.getName(),
                client.getEmail(),
                resolvedAvatar == null ? "" : resolvedAvatar.trim(),
                client.getCredits(),
                client.isVerified(),
                client.getCreatedAt(),
                client.getUpdatedAt()
        );
    }

    public ClientDTO(Client client) {
        this(client, client.getAvatar());
    }

    public static ClientDTO empty() {
        return new ClientDTO(null, "", "", "", 0, false, null, null);
    }

    public boolean hasAvatar() {
        return avatar != null && !avatar.isBlank();
    }

    public String initial() {
        if (name == null || name.isBlank()) {
            return "?";
        }
        return name.trim().substring(0, 1).toUpperCase(Locale.ROOT);
    }
}
