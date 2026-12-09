package com.pedro.fitchaadmin.machine.services;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import com.pedro.fitchaadmin.common.MediaUrlResolver;
import com.pedro.fitchaadmin.common.pagination.PageInfo;
import com.pedro.fitchaadmin.machine.dtos.CreateMachineDTO;
import com.pedro.fitchaadmin.machine.dtos.MachineDTO;
import com.pedro.fitchaadmin.machine.dtos.UpdateMachineDTO;
import com.pedro.fitchaadmin.machine.entities.Machine;
import com.pedro.fitchaadmin.machine.entities.MachineImage;
import com.pedro.fitchaadmin.machine.repositories.MachineImageRepository;
import com.pedro.fitchaadmin.machine.repositories.MachineRepository;

@Service
public class MachineService {
    private static final Set<String> CATEGORY_KEYS = Set.of(
            "peito", "costas", "pernas", "ombros", "biceps", "triceps", "antebraco", "core", "cardio"
    );
    private static final Set<String> TRACKING_TYPES = Set.of("sets", "duration");

    private final MachineRepository repository;
    private final MachineImageRepository imageRepository;
    private final MachineImageService imageService;
    private final MediaUrlResolver mediaUrlResolver;

    public MachineService(
            MachineRepository repository,
            MachineImageRepository imageRepository,
            MachineImageService imageService,
            MediaUrlResolver mediaUrlResolver
    ) {
        this.repository = repository;
        this.imageRepository = imageRepository;
        this.imageService = imageService;
        this.mediaUrlResolver = mediaUrlResolver;
    }

    public Page<MachineDTO> getMachines(String query, String category, int page, int size) {
        int safePage = PageInfo.normalizePage(page);
        int safeSize = PageInfo.normalizeSize(size);
        String normalizedQuery = normalizeText(query);
        String normalizedCategory = normalizeCategoryFilter(category);
        String pattern = normalizedQuery.isEmpty() ? "" : "%" + normalizedQuery.toLowerCase(Locale.ROOT) + "%";

        Page<Machine> result = repository.searchPage(pattern, normalizedCategory, PageRequest.of(safePage - 1, safeSize));
        if (result.getTotalPages() > 0 && safePage > result.getTotalPages()) {
            result = repository.searchPage(pattern, normalizedCategory, PageRequest.of(result.getTotalPages() - 1, safeSize));
        }

        List<Machine> machines = result.getContent();
        if (machines.isEmpty()) {
            return new PageImpl<>(List.of(), result.getPageable(), result.getTotalElements());
        }

        List<String> machineIds = machines.stream().map(Machine::getId).toList();
        Map<String, List<MachineImage>> imagesByMachineId = new HashMap<>();
        for (MachineImage img : imageRepository.findByMachineIdInOrderByMachineIdAscPositionAscIdAsc(machineIds)) {
            imagesByMachineId.computeIfAbsent(img.getMachineId(), key -> new ArrayList<>()).add(img);
        }

        List<MachineDTO> dtos = machines.stream()
                .map(machine -> toDto(machine, imagesByMachineId.getOrDefault(machine.getId(), List.of())))
                .toList();

        return new PageImpl<>(dtos, result.getPageable(), result.getTotalElements());
    }

    public MachineDTO getMachineById(String id) {
        Machine machine = findMachine(id);
        List<MachineImage> images = imageRepository.findByMachineIdOrderByPositionAscIdAsc(machine.getId());
        return toDto(machine, images);
    }

    @Transactional
    public MachineDTO createMachine(CreateMachineDTO createMachineDTO, List<MultipartFile> photos) {
        List<String> uploadedImages = convertUploads(photos);
        String primaryPhoto = uploadedImages.isEmpty() ? "" : uploadedImages.get(0);

        CreateMachineDTO normalized = normalizeCreate(createMachineDTO, primaryPhoto);
        if (repository.existsBySlug(normalized.slug())) {
            throw new IllegalArgumentException("Já existe uma máquina cadastrada com este slug.");
        }

        Machine machine = new Machine(normalized);
        repository.save(machine);
        List<MachineImage> savedImages = syncMachineImages(machine.getId(), uploadedImages);

        return toDto(machine, savedImages);
    }

    @Transactional
    public MachineDTO updateMachine(
            String id,
            UpdateMachineDTO updateMachineDTO,
            List<MultipartFile> photos,
            List<Integer> removeImageIndexes
    ) {
        Machine machine = findMachine(id);
        List<MachineImage> currentImageEntities = imageRepository.findByMachineIdOrderByPositionAscIdAsc(id);
        List<String> existingImages = collectUniqueRawImages(machine.getPhoto(), currentImageEntities);

        Set<Integer> indexesToRemove = removeImageIndexes == null
                ? new HashSet<>()
                : new HashSet<>(removeImageIndexes);
        if (updateMachineDTO.removePhoto() && indexesToRemove.isEmpty() && !existingImages.isEmpty()) {
            indexesToRemove.add(0);
        }

        LinkedHashSet<String> finalImagesSet = new LinkedHashSet<>();
        for (int index = 0; index < existingImages.size(); index++) {
            if (!indexesToRemove.contains(index)) {
                finalImagesSet.add(existingImages.get(index));
            }
        }
        finalImagesSet.addAll(convertUploads(photos));

        List<String> finalImages = new ArrayList<>(finalImagesSet);
        String primaryPhoto = finalImages.isEmpty() ? "" : finalImages.get(0);

        UpdateMachineDTO normalized = normalizeUpdate(
                new UpdateMachineDTO(
                        updateMachineDTO.slug(),
                        updateMachineDTO.name(),
                        updateMachineDTO.description(),
                        primaryPhoto,
                        finalImages.isEmpty(),
                        updateMachineDTO.categoryKey(),
                        updateMachineDTO.substitutionGroup(),
                        updateMachineDTO.trackingType(),
                        updateMachineDTO.requiresWeight(),
                        updateMachineDTO.aliases()
                ),
                primaryPhoto
        );

        if (repository.existsBySlugAndIdNot(normalized.slug(), id)) {
            throw new IllegalArgumentException("Já existe uma máquina cadastrada com este slug.");
        }

        machine.updateFields(normalized);
        repository.save(machine);
        List<MachineImage> savedImages = syncMachineImages(id, finalImages);

        return toDto(machine, savedImages);
    }

    @Transactional
    public void deleteMachine(String id) {
        Machine machine = findMachine(id);
        imageRepository.deleteByMachineId(id);
        repository.delete(machine);
    }

    public long countMachines() {
        return repository.count();
    }

    public String normalizeCategoryFilter(String category) {
        String normalized = normalizeText(category).toLowerCase(Locale.ROOT);
        return CATEGORY_KEYS.contains(normalized) ? normalized : "";
    }

    private List<String> convertUploads(List<MultipartFile> photos) {
        if (photos == null || photos.isEmpty()) {
            return List.of();
        }

        List<String> uploaded = new ArrayList<>();
        for (MultipartFile file : photos) {
            String dataUri = imageService.toDataUri(file);
            if (dataUri != null && !dataUri.isBlank()) {
                uploaded.add(dataUri);
            }
        }
        return uploaded;
    }

    private List<MachineImage> syncMachineImages(String machineId, List<String> urls) {
        imageRepository.deleteByMachineId(machineId);
        imageRepository.flush();

        if (urls == null || urls.isEmpty()) {
            return List.of();
        }

        List<MachineImage> entities = new ArrayList<>(urls.size());
        for (int position = 0; position < urls.size(); position++) {
            entities.add(new MachineImage(machineId, urls.get(position), position));
        }

        return imageRepository.saveAll(entities);
    }

    private MachineDTO toDto(Machine machine, List<MachineImage> imageEntities) {
        List<String> rawImages = collectUniqueRawImages(machine.getPhoto(), imageEntities);
        List<String> resolvedImages = rawImages.stream()
                .map(mediaUrlResolver::resolve)
                .filter(url -> !url.isBlank())
                .distinct()
                .toList();

        String resolvedPrimary = mediaUrlResolver.resolve(machine.getPhoto());
        if (resolvedPrimary.isBlank() && !resolvedImages.isEmpty()) {
            resolvedPrimary = resolvedImages.get(0);
        }

        return new MachineDTO(machine, resolvedPrimary, resolvedImages);
    }

    private List<String> collectUniqueRawImages(String primaryPhoto, List<MachineImage> imageEntities) {
        LinkedHashSet<String> unique = new LinkedHashSet<>();
        if (primaryPhoto != null && !primaryPhoto.isBlank()) {
            unique.add(primaryPhoto.trim());
        }
        if (imageEntities != null) {
            for (MachineImage image : imageEntities) {
                if (image != null && image.getUrl() != null && !image.getUrl().isBlank()) {
                    unique.add(image.getUrl().trim());
                }
            }
        }
        return unique.isEmpty() ? Collections.emptyList() : new ArrayList<>(unique);
    }

    private Machine findMachine(String id) {
        return repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Machine with ID " + id + " not found!"));
    }

    private CreateMachineDTO normalizeCreate(CreateMachineDTO input, String photo) {
        MachineFields fields = normalizeFields(
                input.slug(),
                input.name(),
                input.description(),
                input.categoryKey(),
                input.substitutionGroup(),
                input.trackingType(),
                input.requiresWeight(),
                input.aliases()
        );

        return new CreateMachineDTO(
                fields.slug(), fields.name(), fields.description(), photo, fields.categoryKey(),
                fields.substitutionGroup(), fields.trackingType(), fields.requiresWeight(), fields.aliases()
        );
    }

    private UpdateMachineDTO normalizeUpdate(UpdateMachineDTO input, String photo) {
        MachineFields fields = normalizeFields(
                input.slug(),
                input.name(),
                input.description(),
                input.categoryKey(),
                input.substitutionGroup(),
                input.trackingType(),
                input.requiresWeight(),
                input.aliases()
        );

        return new UpdateMachineDTO(
                fields.slug(), fields.name(), fields.description(), photo, input.removePhoto(), fields.categoryKey(),
                fields.substitutionGroup(), fields.trackingType(), fields.requiresWeight(), fields.aliases()
        );
    }

    private MachineFields normalizeFields(
            String slug,
            String name,
            String description,
            String categoryKey,
            String substitutionGroup,
            String trackingType,
            boolean requiresWeight,
            List<String> aliases
    ) {
        String normalizedName = required(name, "Informe o nome da máquina.");
        String normalizedSlug = slugify(slug);
        String normalizedCategoryKey = required(categoryKey, "Informe a categoria da máquina.").toLowerCase(Locale.ROOT);
        String normalizedTrackingType = required(trackingType, "Informe o tipo de registro.").toLowerCase(Locale.ROOT);

        if (!CATEGORY_KEYS.contains(normalizedCategoryKey)) {
            throw new IllegalArgumentException("A categoria da máquina é inválida.");
        }

        if (!TRACKING_TYPES.contains(normalizedTrackingType)) {
            throw new IllegalArgumentException("O tipo de registro é inválido.");
        }

        return new MachineFields(
                normalizedSlug,
                normalizedName,
                normalizeText(description),
                normalizedCategoryKey,
                normalizeText(substitutionGroup),
                normalizedTrackingType,
                "duration".equals(normalizedTrackingType) ? false : requiresWeight,
                normalizeAliases(aliases)
        );
    }

    private String slugify(String value) {
        String normalized = Normalizer.normalize(required(value, "Informe o slug da máquina."), Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-")
                .replaceAll("(^-|-$)", "");

        if (normalized.isBlank() || normalized.length() > 120) {
            throw new IllegalArgumentException("O slug deve ter entre 1 e 120 caracteres.");
        }

        return normalized;
    }

    private String required(String value, String message) {
        String normalized = normalizeText(value);
        if (normalized.isBlank()) {
            throw new IllegalArgumentException(message);
        }
        return normalized;
    }

    private String normalizeText(String value) {
        return value == null ? "" : value.trim();
    }

    private List<String> normalizeAliases(List<String> aliases) {
        if (aliases == null) {
            return List.of();
        }

        return aliases.stream()
                .map(this::normalizeText)
                .filter(alias -> !alias.isBlank())
                .distinct()
                .toList();
    }

    public List<String> parseAliases(String value) {
        if (value == null || value.isBlank()) {
            return List.of();
        }

        return Arrays.stream(value.split("[,\\n]"))
                .toList();
    }

    private record MachineFields(
            String slug,
            String name,
            String description,
            String categoryKey,
            String substitutionGroup,
            String trackingType,
            boolean requiresWeight,
            List<String> aliases
    ) {
    }
}
