package com.pedro.fitchaadmin.machine.dtos;

import java.time.Instant;
import java.util.List;

import com.pedro.fitchaadmin.machine.entities.Machine;

public record MachineDTO(
        String id,
        String slug,
        String name,
        String description,
        String photo,
        List<String> images,
        String categoryKey,
        String substitutionGroup,
        String trackingType,
        boolean requiresWeight,
        List<String> aliases,
        Instant createdAt,
        Instant updatedAt
) {
    public MachineDTO(Machine machine, String primaryPhoto, List<String> resolvedImages) {
        this(
                machine.getId(),
                machine.getSlug(),
                machine.getName(),
                machine.getDescription(),
                primaryPhoto == null ? "" : primaryPhoto,
                resolvedImages == null ? List.of() : List.copyOf(resolvedImages),
                machine.getCategoryKey(),
                machine.getSubstitutionGroup(),
                machine.getTrackingType(),
                machine.isRequiresWeight(),
                List.copyOf(machine.getAliases()),
                machine.getCreatedAt(),
                machine.getUpdatedAt()
        );
    }

    public MachineDTO(Machine machine) {
        this(
                machine,
                machine.getPhoto(),
                machine.getPhoto() == null || machine.getPhoto().isBlank() ? List.of() : List.of(machine.getPhoto())
        );
    }

    public static MachineDTO empty() {
        return new MachineDTO(
                null, "", "", "", "", List.of(), "peito", "", "sets", true, List.of(), null, null
        );
    }

    public String aliasesText() {
        return String.join(", ", aliases);
    }

    public String primaryPhoto() {
        if (photo != null && !photo.isBlank()) {
            return photo;
        }
        return images.isEmpty() ? "" : images.get(0);
    }

    public boolean hasImages() {
        return !images.isEmpty();
    }

    public int imageCount() {
        return images.size();
    }
}
