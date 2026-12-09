package com.pedro.fitchaadmin.client.services;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.springframework.stereotype.Service;

import com.pedro.fitchaadmin.client.dtos.ClientDTO;
import com.pedro.fitchaadmin.client.dtos.ClientMachineDetailDTO;
import com.pedro.fitchaadmin.client.dtos.ClientSummaryDTO;
import com.pedro.fitchaadmin.client.dtos.ClientTopMachineDTO;
import com.pedro.fitchaadmin.client.dtos.ClientTrainingFormatter;
import com.pedro.fitchaadmin.client.dtos.ClientUserMachineSummaryDTO;
import com.pedro.fitchaadmin.client.dtos.ClientWorkoutDTO;
import com.pedro.fitchaadmin.client.dtos.ClientWorkoutDetailDTO;
import com.pedro.fitchaadmin.client.dtos.HistoryEntryDTO;
import com.pedro.fitchaadmin.client.dtos.HistorySetDTO;
import com.pedro.fitchaadmin.client.dtos.WeeklyActivityDayDTO;
import com.pedro.fitchaadmin.client.repositories.ClientTrainingRepository;
import com.pedro.fitchaadmin.common.MediaUrlResolver;
import com.pedro.fitchaadmin.common.pagination.PageInfo;

@Service
public class ClientSummaryService {
    public static final String PERIOD_ALL = "all";
    public static final String PERIOD_3M = "3m";
    public static final String PERIOD_1Y = "1y";

    private static final int MAX_WORKOUT_DATES = 365;
    private static final int MAX_TOP_MACHINES = 5;

    private final ClientService clientService;
    private final ClientTrainingRepository trainingRepository;
    private final MediaUrlResolver mediaUrlResolver;

    public ClientSummaryService(
            ClientService clientService,
            ClientTrainingRepository trainingRepository,
            MediaUrlResolver mediaUrlResolver
    ) {
        this.clientService = clientService;
        this.trainingRepository = trainingRepository;
        this.mediaUrlResolver = mediaUrlResolver;
    }

    public ClientSummaryDTO getClientSummary(Long clientId) {
        ClientDTO client = clientService.getClientById(clientId);

        List<String> workoutDateKeys = trainingRepository.findWorkoutDatesByUserId(clientId, MAX_WORKOUT_DATES);
        List<LocalDate> workoutDates = parseWorkoutDates(workoutDateKeys);
        LocalDate todayUtc = LocalDate.now(ZoneOffset.UTC);

        int streak = computeStreak(workoutDates, todayUtc);
        int recentWorkoutDays = countDaysWithinWindow(workoutDates, todayUtc, 7);
        int monthlyWorkoutDays = countDaysWithinWindow(workoutDates, todayUtc, 30);
        String lastWorkoutLabel = workoutDates.isEmpty()
                ? null
                : ClientTrainingFormatter.formatRelativeDate(workoutDates.get(workoutDates.size() - 1), todayUtc);
        List<WeeklyActivityDayDTO> weekActivity = buildWeekActivity(workoutDateKeys, todayUtc);

        List<ClientTrainingRepository.UserMachineRow> machineRows = trainingRepository.findUserMachinesByUserId(clientId);
        Map<String, ClientTrainingRepository.MachineSummaryRow> summariesByMachine =
                trainingRepository.findMachineSummariesByUserId(clientId);

        Map<String, ClientUserMachineSummaryDTO> machineSummaryDtos = buildMachineSummaryMap(machineRows, summariesByMachine);

        int totalSessions = summariesByMachine.values().stream()
                .mapToInt(ClientTrainingRepository.MachineSummaryRow::sessionCount)
                .sum();

        List<ClientTopMachineDTO> topMachines = trainingRepository.findTopMachinesByUserId(clientId, MAX_TOP_MACHINES)
                .stream()
                .map(row -> {
                    ClientUserMachineSummaryDTO machineSummary = machineSummaryDtos.get(row.userMachineId());
                    String photo = machineSummary != null && machineSummary.hasPhoto()
                            ? machineSummary.photo()
                            : mediaUrlResolver.resolve(row.photo());
                    List<HistorySetDTO> bestSets = machineSummary != null && machineSummary.recordEntry() != null
                            ? machineSummary.recordEntry().sets()
                            : List.of();
                    return new ClientTopMachineDTO(
                            row.userMachineId(),
                            row.name(),
                            row.categoryKey(),
                            photo,
                            row.trackingType(),
                            row.requiresWeight(),
                            row.sessionCount(),
                            row.metricKind(),
                            row.bestMetricValue(),
                            row.bestMaxWeight(),
                            bestSets,
                            row.lastPerformedAt()
                    );
                })
                .toList();

        List<ClientTrainingRepository.WorkoutRow> workoutRows = trainingRepository.findWorkoutsByUserId(clientId);
        List<ClientTrainingRepository.WorkoutAssignmentRow> assignments =
                trainingRepository.findWorkoutAssignmentsByUserId(clientId);

        Map<Long, List<ClientUserMachineSummaryDTO>> machinesByWorkoutId = new HashMap<>();
        Set<String> assignedMachineIds = new HashSet<>();
        for (ClientTrainingRepository.WorkoutAssignmentRow assignment : assignments) {
            ClientUserMachineSummaryDTO machine = machineSummaryDtos.get(assignment.userMachineId());
            if (machine != null) {
                machinesByWorkoutId.computeIfAbsent(assignment.workoutId(), key -> new ArrayList<>()).add(machine);
                assignedMachineIds.add(assignment.userMachineId());
            }
        }

        List<ClientWorkoutDTO> workouts = workoutRows.stream()
                .map(w -> new ClientWorkoutDTO(
                        w.id(),
                        w.title(),
                        w.description(),
                        w.position(),
                        w.createdAt(),
                        w.updatedAt(),
                        machinesByWorkoutId.getOrDefault(w.id(), List.of())
                ))
                .toList();

        List<ClientUserMachineSummaryDTO> unassignedMachines = machineSummaryDtos.values().stream()
                .filter(m -> !assignedMachineIds.contains(m.id()))
                .toList();

        return new ClientSummaryDTO(
                client,
                streak,
                recentWorkoutDays,
                monthlyWorkoutDays,
                workoutDates.size(),
                totalSessions,
                workouts.size(),
                machineSummaryDtos.size(),
                lastWorkoutLabel,
                weekActivity,
                topMachines,
                workouts,
                unassignedMachines
        );
    }

    public ClientWorkoutDetailDTO getClientWorkoutDetail(Long clientId, Long workoutId) {
        ClientDTO client = clientService.getClientById(clientId);
        ClientTrainingRepository.WorkoutRow workoutRow = trainingRepository.findWorkoutByIdAndUserId(workoutId, clientId)
                .orElseThrow(() -> new RuntimeException("Workout with ID " + workoutId + " not found for client " + clientId));

        List<ClientTrainingRepository.WorkoutAssignmentRow> assignments =
                trainingRepository.findWorkoutAssignmentsByWorkoutId(workoutId);
        List<ClientTrainingRepository.UserMachineRow> allMachines = trainingRepository.findUserMachinesByUserId(clientId);
        Map<String, ClientTrainingRepository.MachineSummaryRow> summariesByMachine =
                trainingRepository.findMachineSummariesByUserId(clientId);

        Map<String, ClientUserMachineSummaryDTO> machineMap = buildMachineSummaryMap(allMachines, summariesByMachine);

        List<ClientUserMachineSummaryDTO> workoutMachines = new ArrayList<>();
        for (ClientTrainingRepository.WorkoutAssignmentRow assignment : assignments) {
            ClientUserMachineSummaryDTO machine = machineMap.get(assignment.userMachineId());
            if (machine != null) {
                workoutMachines.add(machine);
            }
        }

        ClientWorkoutDTO workout = new ClientWorkoutDTO(
                workoutRow.id(),
                workoutRow.title(),
                workoutRow.description(),
                workoutRow.position(),
                workoutRow.createdAt(),
                workoutRow.updatedAt(),
                workoutMachines
        );

        return new ClientWorkoutDetailDTO(client, workout);
    }

    public ClientMachineDetailDTO getClientMachineDetail(
            Long clientId,
            String userMachineId,
            String rawPeriod,
            int page,
            int size,
            Long originWorkoutId
    ) {
        ClientDTO client = clientService.getClientById(clientId);
        ClientTrainingRepository.UserMachineRow machineRow =
                trainingRepository.findUserMachineByIdAndUserId(userMachineId, clientId)
                        .orElseThrow(() -> new RuntimeException("Machine " + userMachineId + " not found for client " + clientId));

        String period = normalizePeriod(rawPeriod);
        Instant since = resolvePeriodSince(period, Instant.now());

        Map<String, List<String>> catalogImagesById = machineRow.catalogMachineId() == null || machineRow.catalogMachineId().isBlank()
                ? Map.of()
                : trainingRepository.findCatalogMachineImages(List.of(machineRow.catalogMachineId()));

        List<String> images = resolveMachineImages(machineRow, catalogImagesById);
        String primaryPhoto = images.isEmpty() ? "" : images.get(0);

        ClientTrainingRepository.MachineKeyEntriesRow keyEntries =
                trainingRepository.findMachineKeyEntries(userMachineId, clientId, machineRow.metricKind());

        int safeSize = PageInfo.normalizeSize(size);
        long totalFiltered = trainingRepository.countMachineHistoryEntries(userMachineId, clientId, since);
        int totalPages = totalFiltered == 0L ? 0 : (int) Math.ceil((double) totalFiltered / safeSize);
        int safePage = totalPages == 0 ? 1 : Math.min(PageInfo.normalizePage(page), totalPages);
        int offset = (safePage - 1) * safeSize;

        List<ClientTrainingRepository.HistoryEntryRow> pageRows = totalFiltered == 0L
                ? List.of()
                : trainingRepository.findMachineHistoryPage(userMachineId, clientId, since, offset, safeSize);

        Set<String> keyIds = new LinkedHashSet<>();
        addIfPresent(keyIds, keyEntries.firstEntryId());
        addIfPresent(keyIds, keyEntries.previousEntryId());
        addIfPresent(keyIds, keyEntries.latestEntryId());
        addIfPresent(keyIds, keyEntries.recordEntryId());

        Map<String, ClientTrainingRepository.HistoryEntryRow> keyRowsById =
                trainingRepository.findHistoryEntriesByIds(keyIds);

        Set<String> allEntryIdsForSets = new LinkedHashSet<>(keyIds);
        for (ClientTrainingRepository.HistoryEntryRow row : pageRows) {
            allEntryIdsForSets.add(row.id());
        }
        Map<String, List<HistorySetDTO>> setsByEntryId =
                trainingRepository.findSetsByHistoryEntryIds(allEntryIdsForSets);

        HistoryEntryDTO firstEntry = toHistoryEntryDto(keyRowsById.get(keyEntries.firstEntryId()), machineRow.metricKind(), setsByEntryId);
        HistoryEntryDTO previousEntry = toHistoryEntryDto(keyRowsById.get(keyEntries.previousEntryId()), machineRow.metricKind(), setsByEntryId);
        HistoryEntryDTO latestEntry = toHistoryEntryDto(keyRowsById.get(keyEntries.latestEntryId()), machineRow.metricKind(), setsByEntryId);
        HistoryEntryDTO recordEntry = toHistoryEntryDto(keyRowsById.get(keyEntries.recordEntryId()), machineRow.metricKind(), setsByEntryId);

        List<HistoryEntryDTO> historyEntries = pageRows.stream()
                .map(row -> toHistoryEntryDto(row, machineRow.metricKind(), setsByEntryId))
                .toList();

        List<ClientMachineDetailDTO.WorkoutRef> workouts = trainingRepository.findWorkoutsForUserMachine(userMachineId, clientId)
                .stream()
                .map(row -> new ClientMachineDetailDTO.WorkoutRef(row.id(), row.title()))
                .toList();

        ClientMachineDetailDTO.WorkoutRef originWorkout = null;
        if (originWorkoutId != null) {
            originWorkout = workouts.stream()
                    .filter(w -> originWorkoutId.equals(w.id()))
                    .findFirst()
                    .orElse(null);
        }

        ClientUserMachineSummaryDTO machineSummary = new ClientUserMachineSummaryDTO(
                machineRow.id(),
                machineRow.catalogMachineId(),
                machineRow.name(),
                machineRow.description(),
                machineRow.categoryKey(),
                machineRow.trackingType(),
                machineRow.requiresWeight(),
                machineRow.metricKind(),
                primaryPhoto,
                images,
                keyEntries.totalSessions(),
                latestEntry == null ? null : latestEntry.performedAt(),
                recordEntry,
                latestEntry
        );

        Map<String, String> queryParams = new LinkedHashMap<>();
        if (!PERIOD_ALL.equals(period)) {
            queryParams.put("period", period);
        }
        if (originWorkout != null) {
            queryParams.put("workoutId", String.valueOf(originWorkout.id()));
        }

        PageInfo historyPageInfo = PageInfo.from(
                safePage,
                safeSize,
                totalFiltered,
                "/clients/" + clientId + "/machines/" + userMachineId,
                queryParams
        );

        return new ClientMachineDetailDTO(
                client,
                machineSummary,
                workouts,
                originWorkout,
                recordEntry,
                firstEntry,
                previousEntry,
                latestEntry,
                keyEntries.totalSessions(),
                period,
                historyEntries,
                historyPageInfo
        );
    }

    public String normalizePeriod(String rawPeriod) {
        if (rawPeriod == null || rawPeriod.isBlank()) {
            return PERIOD_ALL;
        }
        return switch (rawPeriod.trim().toLowerCase(Locale.ROOT)) {
            case PERIOD_3M -> PERIOD_3M;
            case PERIOD_1Y -> PERIOD_1Y;
            default -> PERIOD_ALL;
        };
    }

    private Instant resolvePeriodSince(String period, Instant now) {
        if (PERIOD_3M.equals(period)) {
            return now.atOffset(ZoneOffset.UTC).minusMonths(3).toInstant();
        }
        if (PERIOD_1Y.equals(period)) {
            return now.atOffset(ZoneOffset.UTC).minusYears(1).toInstant();
        }
        return null;
    }

    private Map<String, ClientUserMachineSummaryDTO> buildMachineSummaryMap(
            List<ClientTrainingRepository.UserMachineRow> machineRows,
            Map<String, ClientTrainingRepository.MachineSummaryRow> summariesByMachine
    ) {
        Set<String> catalogIds = new LinkedHashSet<>();
        for (ClientTrainingRepository.UserMachineRow row : machineRows) {
            if (row.catalogMachineId() != null && !row.catalogMachineId().isBlank()) {
                catalogIds.add(row.catalogMachineId());
            }
        }
        Map<String, List<String>> catalogImagesById = trainingRepository.findCatalogMachineImages(catalogIds);

        Set<String> entryIds = new LinkedHashSet<>();
        for (ClientTrainingRepository.MachineSummaryRow summary : summariesByMachine.values()) {
            addIfPresent(entryIds, summary.latestEntryId());
            addIfPresent(entryIds, summary.recordEntryId());
        }
        Map<String, ClientTrainingRepository.HistoryEntryRow> entriesById =
                trainingRepository.findHistoryEntriesByIds(entryIds);
        Map<String, List<HistorySetDTO>> setsByEntryId =
                trainingRepository.findSetsByHistoryEntryIds(entryIds);

        Map<String, ClientUserMachineSummaryDTO> result = new LinkedHashMap<>();
        for (ClientTrainingRepository.UserMachineRow row : machineRows) {
            List<String> images = resolveMachineImages(row, catalogImagesById);
            String primaryPhoto = images.isEmpty() ? "" : images.get(0);

            ClientTrainingRepository.MachineSummaryRow summary = summariesByMachine.get(row.id());
            HistoryEntryDTO recordEntry = summary == null
                    ? null
                    : toHistoryEntryDto(entriesById.get(summary.recordEntryId()), row.metricKind(), setsByEntryId);
            HistoryEntryDTO latestEntry = summary == null
                    ? null
                    : toHistoryEntryDto(entriesById.get(summary.latestEntryId()), row.metricKind(), setsByEntryId);

            result.put(row.id(), new ClientUserMachineSummaryDTO(
                    row.id(),
                    row.catalogMachineId(),
                    row.name(),
                    row.description(),
                    row.categoryKey(),
                    row.trackingType(),
                    row.requiresWeight(),
                    row.metricKind(),
                    primaryPhoto,
                    images,
                    summary == null ? 0 : summary.sessionCount(),
                    summary == null ? null : summary.lastPerformedAt(),
                    recordEntry,
                    latestEntry
            ));
        }
        return result;
    }

    private List<String> resolveMachineImages(
            ClientTrainingRepository.UserMachineRow row,
            Map<String, List<String>> catalogImagesById
    ) {
        LinkedHashSet<String> unique = new LinkedHashSet<>();
        addResolved(unique, row.userPhoto());
        addResolved(unique, row.catalogPhoto());
        if (row.catalogMachineId() != null) {
            for (String url : catalogImagesById.getOrDefault(row.catalogMachineId(), List.of())) {
                addResolved(unique, url);
            }
        }
        return new ArrayList<>(unique);
    }

    private void addResolved(Set<String> target, String rawUrl) {
        String resolved = mediaUrlResolver.resolve(rawUrl);
        if (!resolved.isBlank()) {
            target.add(resolved);
        }
    }

    private HistoryEntryDTO toHistoryEntryDto(
            ClientTrainingRepository.HistoryEntryRow row,
            String metricKind,
            Map<String, List<HistorySetDTO>> setsByEntryId
    ) {
        if (row == null) {
            return null;
        }
        return new HistoryEntryDTO(
                row.id(),
                row.userMachineId(),
                row.performedAt(),
                metricKind,
                setsByEntryId.getOrDefault(row.id(), List.of())
        );
    }

    private void addIfPresent(Collection<String> target, String value) {
        if (value != null && !value.isBlank()) {
            target.add(value);
        }
    }

    static List<LocalDate> parseWorkoutDates(List<String> keys) {
        if (keys == null || keys.isEmpty()) {
            return List.of();
        }
        List<LocalDate> dates = new ArrayList<>(keys.size());
        for (String key : keys) {
            if (key == null || key.isBlank()) {
                continue;
            }
            try {
                dates.add(LocalDate.parse(key.trim()));
            } catch (Exception ignored) {
            }
        }
        return dates;
    }

    static int computeStreak(List<LocalDate> sortedDates, LocalDate today) {
        if (sortedDates == null || sortedDates.isEmpty()) {
            return 0;
        }

        LocalDate latest = sortedDates.get(sortedDates.size() - 1);
        LocalDate yesterday = today.minusDays(1);
        if (!latest.equals(today) && !latest.equals(yesterday)) {
            return 0;
        }

        int streak = 1;
        LocalDate cursor = latest;
        for (int index = sortedDates.size() - 2; index >= 0; index--) {
            LocalDate expected = cursor.minusDays(1);
            if (!sortedDates.get(index).equals(expected)) {
                break;
            }
            streak++;
            cursor = sortedDates.get(index);
        }
        return streak;
    }

    static int countDaysWithinWindow(List<LocalDate> dates, LocalDate today, int windowDays) {
        int count = 0;
        for (LocalDate date : dates) {
            long diff = ChronoUnit.DAYS.between(date, today);
            if (diff >= 0 && diff < windowDays) {
                count++;
            }
        }
        return count;
    }

    static List<WeeklyActivityDayDTO> buildWeekActivity(List<String> workoutDateKeys, LocalDate today) {
        Set<String> trainedSet = workoutDateKeys == null ? Set.of() : new HashSet<>(workoutDateKeys);
        List<WeeklyActivityDayDTO> days = new ArrayList<>(7);
        for (int offset = 6; offset >= 0; offset--) {
            LocalDate date = today.minusDays(offset);
            String key = date.toString();
            days.add(new WeeklyActivityDayDTO(
                    key,
                    ClientTrainingFormatter.weekdayShort(date),
                    date.getDayOfMonth(),
                    trainedSet.contains(key),
                    offset == 0
            ));
        }
        return days;
    }
}
