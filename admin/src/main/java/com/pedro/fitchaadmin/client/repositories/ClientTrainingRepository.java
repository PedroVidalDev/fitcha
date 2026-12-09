package com.pedro.fitchaadmin.client.repositories;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Repository;

import com.pedro.fitchaadmin.client.dtos.HistorySetDTO;

@Repository
public class ClientTrainingRepository {
    private final NamedParameterJdbcTemplate jdbc;

    public ClientTrainingRepository(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<String> findWorkoutDatesByUserId(Long userId, int limit) {
        String sql = """
                SELECT day_key
                FROM (
                    SELECT DISTINCT TO_CHAR(he.performed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD') AS day_key
                    FROM tb_history_entries he
                    JOIN tb_user_machines um ON um.id = he.user_machine_id
                    WHERE um.user_id = :userId
                    ORDER BY day_key DESC
                    LIMIT :limit
                ) recent_days
                ORDER BY day_key ASC
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("userId", userId)
                .addValue("limit", Math.max(1, limit));

        return jdbc.queryForList(sql, params, String.class);
    }

    public List<TopMachineRow> findTopMachinesByUserId(Long userId, int limit) {
        String sql = """
                WITH entry_scores AS (
                    SELECT
                        um.id AS user_machine_id,
                        um.machine_id AS catalog_machine_id,
                        COALESCE(NULLIF(cm.name, ''), um.name) AS name,
                        COALESCE(NULLIF(cm.category_key, ''), um.category_key) AS category_key,
                        COALESCE(NULLIF(um.photo, ''), NULLIF(cm.photo, ''), '') AS photo,
                        COALESCE(NULLIF(cm.tracking_type, ''), NULLIF(um.tracking_type, ''), 'sets') AS tracking_type,
                        CASE WHEN cm.id IS NOT NULL THEN cm.requires_weight ELSE um.requires_weight END AS requires_weight,
                        he.id AS entry_id,
                        he.performed_at,
                        CASE
                            WHEN COALESCE(NULLIF(cm.tracking_type, ''), NULLIF(um.tracking_type, ''), 'sets') = 'duration' THEN 'duration'
                            WHEN NOT (CASE WHEN cm.id IS NOT NULL THEN cm.requires_weight ELSE um.requires_weight END) THEN 'reps'
                            ELSE 'weight'
                        END AS metric_kind,
                        CASE
                            WHEN COALESCE(NULLIF(cm.tracking_type, ''), NULLIF(um.tracking_type, ''), 'sets') = 'duration'
                                THEN COALESCE(SUM(hs.duration_seconds), 0)::double precision
                            WHEN NOT (CASE WHEN cm.id IS NOT NULL THEN cm.requires_weight ELSE um.requires_weight END)
                                THEN COALESCE(SUM(hs.reps), 0)::double precision
                            ELSE COALESCE(SUM(CASE WHEN hs.reps > 0 THEN hs.weight * hs.reps ELSE hs.weight END), 0)::double precision
                        END AS metric_score,
                        COALESCE(MAX(hs.weight), 0)::double precision AS max_weight
                    FROM tb_history_entries he
                    JOIN tb_user_machines um ON um.id = he.user_machine_id
                    LEFT JOIN tb_machines cm ON cm.id = um.machine_id
                    LEFT JOIN tb_history_sets hs ON hs.history_entry_id = he.id
                    WHERE um.user_id = :userId
                    GROUP BY
                        um.id,
                        um.machine_id,
                        cm.id,
                        cm.name,
                        cm.category_key,
                        cm.photo,
                        cm.tracking_type,
                        cm.requires_weight,
                        um.name,
                        um.category_key,
                        um.photo,
                        um.tracking_type,
                        um.requires_weight,
                        he.id,
                        he.performed_at
                ),
                machine_stats AS (
                    SELECT
                        user_machine_id,
                        COUNT(*)::int AS session_count,
                        MAX(performed_at) AS last_performed_at
                    FROM entry_scores
                    GROUP BY user_machine_id
                ),
                best_per_machine AS (
                    SELECT
                        user_machine_id,
                        catalog_machine_id,
                        name,
                        category_key,
                        photo,
                        tracking_type,
                        requires_weight,
                        metric_kind,
                        metric_score AS best_metric_value,
                        max_weight AS best_max_weight,
                        ROW_NUMBER() OVER (
                            PARTITION BY user_machine_id
                            ORDER BY metric_score DESC, max_weight DESC, performed_at DESC, entry_id DESC
                        ) AS rn
                    FROM entry_scores
                )
                SELECT
                    b.user_machine_id,
                    b.catalog_machine_id,
                    b.name,
                    b.category_key,
                    b.photo,
                    b.tracking_type,
                    b.requires_weight,
                    s.session_count,
                    b.metric_kind,
                    b.best_metric_value,
                    b.best_max_weight,
                    s.last_performed_at
                FROM best_per_machine b
                JOIN machine_stats s ON s.user_machine_id = b.user_machine_id
                WHERE b.rn = 1
                ORDER BY s.session_count DESC, s.last_performed_at DESC, b.best_metric_value DESC
                LIMIT :limit
                """;

        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("userId", userId)
                .addValue("limit", Math.max(1, limit));

        return jdbc.query(sql, params, (rs, rowNum) -> new TopMachineRow(
                rs.getString("user_machine_id"),
                rs.getString("catalog_machine_id"),
                rs.getString("name"),
                rs.getString("category_key"),
                rs.getString("photo"),
                rs.getString("tracking_type"),
                rs.getBoolean("requires_weight"),
                rs.getInt("session_count"),
                rs.getString("metric_kind"),
                rs.getDouble("best_metric_value"),
                rs.getDouble("best_max_weight"),
                toInstant(rs.getTimestamp("last_performed_at"))
        ));
    }

    public List<WorkoutRow> findWorkoutsByUserId(Long userId) {
        String sql = """
                SELECT id, title, COALESCE(description, '') AS description, position, created_at, updated_at
                FROM tb_workouts
                WHERE user_id = :userId
                ORDER BY position ASC, created_at ASC, id ASC
                """;
        return jdbc.query(sql, new MapSqlParameterSource("userId", userId), (rs, rowNum) -> new WorkoutRow(
                rs.getLong("id"),
                rs.getString("title"),
                rs.getString("description"),
                rs.getInt("position"),
                toInstant(rs.getTimestamp("created_at")),
                toInstant(rs.getTimestamp("updated_at"))
        ));
    }

    public Optional<WorkoutRow> findWorkoutByIdAndUserId(Long workoutId, Long userId) {
        String sql = """
                SELECT id, title, COALESCE(description, '') AS description, position, created_at, updated_at
                FROM tb_workouts
                WHERE id = :workoutId AND user_id = :userId
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("workoutId", workoutId)
                .addValue("userId", userId);

        List<WorkoutRow> rows = jdbc.query(sql, params, (rs, rowNum) -> new WorkoutRow(
                rs.getLong("id"),
                rs.getString("title"),
                rs.getString("description"),
                rs.getInt("position"),
                toInstant(rs.getTimestamp("created_at")),
                toInstant(rs.getTimestamp("updated_at"))
        ));
        return rows.stream().findFirst();
    }

    public List<WorkoutAssignmentRow> findWorkoutAssignmentsByUserId(Long userId) {
        String sql = """
                SELECT wm.workout_id, wm.user_machine_id, wm.position
                FROM tb_workout_machines wm
                JOIN tb_workouts w ON w.id = wm.workout_id
                WHERE w.user_id = :userId
                ORDER BY wm.workout_id ASC, wm.position ASC, wm.id ASC
                """;
        return jdbc.query(sql, new MapSqlParameterSource("userId", userId), (rs, rowNum) -> new WorkoutAssignmentRow(
                rs.getLong("workout_id"),
                rs.getString("user_machine_id"),
                rs.getInt("position")
        ));
    }

    public List<WorkoutAssignmentRow> findWorkoutAssignmentsByWorkoutId(Long workoutId) {
        String sql = """
                SELECT workout_id, user_machine_id, position
                FROM tb_workout_machines
                WHERE workout_id = :workoutId
                ORDER BY position ASC, id ASC
                """;
        return jdbc.query(sql, new MapSqlParameterSource("workoutId", workoutId), (rs, rowNum) -> new WorkoutAssignmentRow(
                rs.getLong("workout_id"),
                rs.getString("user_machine_id"),
                rs.getInt("position")
        ));
    }

    public List<WorkoutRefRow> findWorkoutsForUserMachine(String userMachineId, Long userId) {
        String sql = """
                SELECT w.id, w.title
                FROM tb_workout_machines wm
                JOIN tb_workouts w ON w.id = wm.workout_id
                WHERE wm.user_machine_id = :userMachineId
                  AND w.user_id = :userId
                ORDER BY w.position ASC, w.created_at ASC, w.id ASC
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("userMachineId", userMachineId)
                .addValue("userId", userId);
        return jdbc.query(sql, params, (rs, rowNum) -> new WorkoutRefRow(
                rs.getLong("id"),
                rs.getString("title")
        ));
    }

    public List<UserMachineRow> findUserMachinesByUserId(Long userId) {
        String sql = """
                SELECT
                    um.id,
                    um.machine_id AS catalog_machine_id,
                    COALESCE(NULLIF(cm.name, ''), um.name, '') AS name,
                    COALESCE(NULLIF(um.description, ''), NULLIF(cm.description, ''), '') AS description,
                    COALESCE(NULLIF(cm.category_key, ''), um.category_key, '') AS category_key,
                    COALESCE(NULLIF(cm.tracking_type, ''), NULLIF(um.tracking_type, ''), 'sets') AS tracking_type,
                    CASE WHEN cm.id IS NOT NULL THEN cm.requires_weight ELSE um.requires_weight END AS requires_weight,
                    COALESCE(um.photo, '') AS user_photo,
                    COALESCE(cm.photo, '') AS catalog_photo
                FROM tb_user_machines um
                LEFT JOIN tb_machines cm ON cm.id = um.machine_id
                WHERE um.user_id = :userId
                ORDER BY LOWER(COALESCE(NULLIF(cm.name, ''), um.name, '')) ASC, um.id ASC
                """;
        return jdbc.query(sql, new MapSqlParameterSource("userId", userId), (rs, rowNum) -> mapUserMachineRow(rs));
    }

    public Optional<UserMachineRow> findUserMachineByIdAndUserId(String userMachineId, Long userId) {
        String sql = """
                SELECT
                    um.id,
                    um.machine_id AS catalog_machine_id,
                    COALESCE(NULLIF(cm.name, ''), um.name, '') AS name,
                    COALESCE(NULLIF(um.description, ''), NULLIF(cm.description, ''), '') AS description,
                    COALESCE(NULLIF(cm.category_key, ''), um.category_key, '') AS category_key,
                    COALESCE(NULLIF(cm.tracking_type, ''), NULLIF(um.tracking_type, ''), 'sets') AS tracking_type,
                    CASE WHEN cm.id IS NOT NULL THEN cm.requires_weight ELSE um.requires_weight END AS requires_weight,
                    COALESCE(um.photo, '') AS user_photo,
                    COALESCE(cm.photo, '') AS catalog_photo
                FROM tb_user_machines um
                LEFT JOIN tb_machines cm ON cm.id = um.machine_id
                WHERE um.id = :userMachineId AND um.user_id = :userId
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("userMachineId", userMachineId)
                .addValue("userId", userId);
        return jdbc.query(sql, params, (rs, rowNum) -> mapUserMachineRow(rs)).stream().findFirst();
    }

    public Map<String, MachineSummaryRow> findMachineSummariesByUserId(Long userId) {
        String countSql = """
                SELECT he.user_machine_id, COUNT(*)::int AS session_count, MAX(he.performed_at) AS last_performed_at
                FROM tb_history_entries he
                JOIN tb_user_machines um ON um.id = he.user_machine_id
                WHERE um.user_id = :userId
                GROUP BY he.user_machine_id
                """;
        Map<String, MachineSummaryAccumulator> accumulators = new LinkedHashMap<>();
        jdbc.query(countSql, new MapSqlParameterSource("userId", userId), rs -> {
            String machineId = rs.getString("user_machine_id");
            MachineSummaryAccumulator acc = new MachineSummaryAccumulator(
                    machineId,
                    rs.getInt("session_count"),
                    toInstant(rs.getTimestamp("last_performed_at"))
            );
            accumulators.put(machineId, acc);
        });

        if (accumulators.isEmpty()) {
            return Collections.emptyMap();
        }

        String latestSql = """
                WITH ranked AS (
                    SELECT
                        he.user_machine_id,
                        he.id,
                        ROW_NUMBER() OVER (
                            PARTITION BY he.user_machine_id
                            ORDER BY he.performed_at DESC, he.id DESC
                        ) AS rn_desc
                    FROM tb_history_entries he
                    JOIN tb_user_machines um ON um.id = he.user_machine_id
                    WHERE um.user_id = :userId
                )
                SELECT user_machine_id, id
                FROM ranked
                WHERE rn_desc = 1
                """;
        jdbc.query(latestSql, new MapSqlParameterSource("userId", userId), rs -> {
            MachineSummaryAccumulator acc = accumulators.get(rs.getString("user_machine_id"));
            if (acc != null) {
                acc.latestEntryId = rs.getString("id");
            }
        });

        String recordSql = """
                WITH scored AS (
                    SELECT
                        he.user_machine_id,
                        he.id,
                        he.performed_at,
                        CASE
                            WHEN COALESCE(NULLIF(cm.tracking_type, ''), NULLIF(um.tracking_type, ''), 'sets') = 'duration'
                                THEN COALESCE(SUM(hs.duration_seconds), 0)::double precision
                            WHEN NOT (CASE WHEN cm.id IS NOT NULL THEN cm.requires_weight ELSE um.requires_weight END)
                                THEN COALESCE(SUM(hs.reps), 0)::double precision
                            ELSE COALESCE(SUM(CASE WHEN hs.reps > 0 THEN hs.weight * hs.reps ELSE hs.weight END), 0)::double precision
                        END AS metric_score,
                        COALESCE(MAX(hs.weight), 0)::double precision AS max_weight
                    FROM tb_history_entries he
                    JOIN tb_user_machines um ON um.id = he.user_machine_id
                    LEFT JOIN tb_machines cm ON cm.id = um.machine_id
                    LEFT JOIN tb_history_sets hs ON hs.history_entry_id = he.id
                    WHERE um.user_id = :userId
                    GROUP BY he.user_machine_id, he.id, he.performed_at, cm.id, cm.tracking_type, cm.requires_weight, um.tracking_type, um.requires_weight
                ),
                ranked_records AS (
                    SELECT
                        user_machine_id,
                        id,
                        ROW_NUMBER() OVER (
                            PARTITION BY user_machine_id
                            ORDER BY metric_score DESC, max_weight DESC, performed_at DESC, id DESC
                        ) AS rn
                    FROM scored
                )
                SELECT user_machine_id, id
                FROM ranked_records
                WHERE rn = 1
                """;
        jdbc.query(recordSql, new MapSqlParameterSource("userId", userId), rs -> {
            MachineSummaryAccumulator acc = accumulators.get(rs.getString("user_machine_id"));
            if (acc != null) {
                acc.recordEntryId = rs.getString("id");
            }
        });

        Map<String, MachineSummaryRow> result = new LinkedHashMap<>();
        accumulators.forEach((key, acc) -> result.put(key, new MachineSummaryRow(
                acc.userMachineId,
                acc.sessionCount,
                acc.lastPerformedAt,
                acc.latestEntryId,
                acc.recordEntryId
        )));
        return result;
    }

    public MachineKeyEntriesRow findMachineKeyEntries(String userMachineId, Long userId, String metricKind) {
        String countSql = """
                SELECT COUNT(*)::int
                FROM tb_history_entries he
                JOIN tb_user_machines um ON um.id = he.user_machine_id
                WHERE he.user_machine_id = :userMachineId AND um.user_id = :userId
                """;
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("userMachineId", userMachineId)
                .addValue("userId", userId);
        Integer count = jdbc.queryForObject(countSql, params, Integer.class);
        int totalSessions = count == null ? 0 : count;
        if (totalSessions == 0) {
            return new MachineKeyEntriesRow(0, null, null, null, null);
        }

        String rankedSql = """
                WITH ranked AS (
                    SELECT
                        he.id,
                        ROW_NUMBER() OVER (ORDER BY he.performed_at ASC, he.id ASC) AS rn_asc,
                        ROW_NUMBER() OVER (ORDER BY he.performed_at DESC, he.id DESC) AS rn_desc
                    FROM tb_history_entries he
                    JOIN tb_user_machines um ON um.id = he.user_machine_id
                    WHERE he.user_machine_id = :userMachineId AND um.user_id = :userId
                )
                SELECT id, rn_asc, rn_desc
                FROM ranked
                WHERE rn_asc = 1 OR rn_desc <= 2
                """;
        String[] firstHolder = new String[1];
        String[] latestHolder = new String[1];
        String[] previousHolder = new String[1];
        jdbc.query(rankedSql, params, rs -> {
            String entryId = rs.getString("id");
            if (rs.getInt("rn_asc") == 1) {
                firstHolder[0] = entryId;
            }
            int rnDesc = rs.getInt("rn_desc");
            if (rnDesc == 1) {
                latestHolder[0] = entryId;
            } else if (rnDesc == 2) {
                previousHolder[0] = entryId;
            }
        });

        String metricExpr = switch (metricKind == null ? "weight" : metricKind) {
            case "duration" -> "COALESCE(SUM(hs.duration_seconds), 0)";
            case "reps" -> "COALESCE(SUM(hs.reps), 0)";
            default -> "COALESCE(SUM(CASE WHEN hs.reps > 0 THEN hs.weight * hs.reps ELSE hs.weight END), 0)";
        };
        String recordSql = """
                SELECT he.id
                FROM tb_history_entries he
                JOIN tb_user_machines um ON um.id = he.user_machine_id
                LEFT JOIN tb_history_sets hs ON hs.history_entry_id = he.id
                WHERE he.user_machine_id = :userMachineId AND um.user_id = :userId
                GROUP BY he.id, he.performed_at
                ORDER BY %s DESC, COALESCE(MAX(hs.weight), 0) DESC, he.performed_at DESC, he.id DESC
                LIMIT 1
                """.formatted(metricExpr);

        List<String> recordIds = jdbc.queryForList(recordSql, params, String.class);
        String recordId = recordIds.isEmpty() ? null : recordIds.get(0);

        return new MachineKeyEntriesRow(
                totalSessions,
                firstHolder[0],
                previousHolder[0],
                latestHolder[0],
                recordId
        );
    }

    public long countMachineHistoryEntries(String userMachineId, Long userId, Instant since) {
        StringBuilder sql = new StringBuilder("""
                SELECT COUNT(*)
                FROM tb_history_entries he
                JOIN tb_user_machines um ON um.id = he.user_machine_id
                WHERE he.user_machine_id = :userMachineId AND um.user_id = :userId
                """);
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("userMachineId", userMachineId)
                .addValue("userId", userId);
        if (since != null) {
            sql.append(" AND he.performed_at >= :since");
            params.addValue("since", Timestamp.from(since));
        }

        Long total = jdbc.queryForObject(sql.toString(), params, Long.class);
        return total == null ? 0L : total;
    }

    public List<HistoryEntryRow> findMachineHistoryPage(
            String userMachineId,
            Long userId,
            Instant since,
            int offset,
            int limit
    ) {
        StringBuilder sql = new StringBuilder("""
                SELECT he.id, he.user_machine_id, he.performed_at
                FROM tb_history_entries he
                JOIN tb_user_machines um ON um.id = he.user_machine_id
                WHERE he.user_machine_id = :userMachineId AND um.user_id = :userId
                """);
        MapSqlParameterSource params = new MapSqlParameterSource()
                .addValue("userMachineId", userMachineId)
                .addValue("userId", userId)
                .addValue("offset", Math.max(0, offset))
                .addValue("limit", Math.max(1, limit));
        if (since != null) {
            sql.append(" AND he.performed_at >= :since");
            params.addValue("since", Timestamp.from(since));
        }
        sql.append(" ORDER BY he.performed_at DESC, he.id DESC OFFSET :offset LIMIT :limit");

        return jdbc.query(sql.toString(), params, (rs, rowNum) -> new HistoryEntryRow(
                rs.getString("id"),
                rs.getString("user_machine_id"),
                toInstant(rs.getTimestamp("performed_at"))
        ));
    }

    public Map<String, HistoryEntryRow> findHistoryEntriesByIds(Collection<String> entryIds) {
        if (entryIds == null || entryIds.isEmpty()) {
            return Collections.emptyMap();
        }
        String sql = """
                SELECT id, user_machine_id, performed_at
                FROM tb_history_entries
                WHERE id IN (:ids)
                """;
        Map<String, HistoryEntryRow> map = new HashMap<>();
        jdbc.query(sql, new MapSqlParameterSource("ids", entryIds), rs -> {
            HistoryEntryRow row = new HistoryEntryRow(
                    rs.getString("id"),
                    rs.getString("user_machine_id"),
                    toInstant(rs.getTimestamp("performed_at"))
            );
            map.put(row.id(), row);
        });
        return map;
    }

    public Map<String, List<HistorySetDTO>> findSetsByHistoryEntryIds(Collection<String> entryIds) {
        if (entryIds == null || entryIds.isEmpty()) {
            return Collections.emptyMap();
        }
        String sql = """
                SELECT history_entry_id, position, weight, reps, duration_seconds
                FROM tb_history_sets
                WHERE history_entry_id IN (:ids)
                ORDER BY history_entry_id ASC, position ASC, id ASC
                """;
        Map<String, List<HistorySetDTO>> result = new HashMap<>();
        jdbc.query(sql, new MapSqlParameterSource("ids", entryIds), rs -> {
            String entryId = rs.getString("history_entry_id");
            result.computeIfAbsent(entryId, key -> new ArrayList<>()).add(new HistorySetDTO(
                    rs.getInt("position"),
                    rs.getDouble("weight"),
                    rs.getInt("reps"),
                    rs.getInt("duration_seconds")
            ));
        });
        return result;
    }

    public Map<String, List<String>> findCatalogMachineImages(Collection<String> catalogMachineIds) {
        if (catalogMachineIds == null || catalogMachineIds.isEmpty()) {
            return Collections.emptyMap();
        }
        String sql = """
                SELECT machine_id, url
                FROM tb_machine_images
                WHERE machine_id IN (:ids)
                ORDER BY machine_id ASC, position ASC, id ASC
                """;
        Map<String, List<String>> result = new HashMap<>();
        jdbc.query(sql, new MapSqlParameterSource("ids", catalogMachineIds), rs -> {
            String machineId = rs.getString("machine_id");
            String url = rs.getString("url");
            if (url != null && !url.isBlank()) {
                result.computeIfAbsent(machineId, key -> new ArrayList<>()).add(url.trim());
            }
        });
        return result;
    }

    private UserMachineRow mapUserMachineRow(java.sql.ResultSet rs) throws java.sql.SQLException {
        String trackingType = rs.getString("tracking_type");
        if (trackingType == null || trackingType.isBlank()) {
            trackingType = "sets";
        }
        boolean requiresWeight = !"duration".equalsIgnoreCase(trackingType) && rs.getBoolean("requires_weight");
        String metricKind = "duration".equalsIgnoreCase(trackingType)
                ? "duration"
                : (requiresWeight ? "weight" : "reps");

        return new UserMachineRow(
                rs.getString("id"),
                rs.getString("catalog_machine_id"),
                rs.getString("name"),
                rs.getString("description"),
                rs.getString("category_key"),
                trackingType,
                requiresWeight,
                metricKind,
                rs.getString("user_photo"),
                rs.getString("catalog_photo")
        );
    }

    private Instant toInstant(Timestamp timestamp) {
        return timestamp == null ? null : timestamp.toInstant();
    }

    public record TopMachineRow(
            String userMachineId,
            String catalogMachineId,
            String name,
            String categoryKey,
            String photo,
            String trackingType,
            boolean requiresWeight,
            int sessionCount,
            String metricKind,
            double bestMetricValue,
            double bestMaxWeight,
            Instant lastPerformedAt
    ) {
    }

    public record WorkoutRow(
            Long id,
            String title,
            String description,
            int position,
            Instant createdAt,
            Instant updatedAt
    ) {
    }

    public record WorkoutAssignmentRow(
            Long workoutId,
            String userMachineId,
            int position
    ) {
    }

    public record WorkoutRefRow(
            Long id,
            String title
    ) {
    }

    public record UserMachineRow(
            String id,
            String catalogMachineId,
            String name,
            String description,
            String categoryKey,
            String trackingType,
            boolean requiresWeight,
            String metricKind,
            String userPhoto,
            String catalogPhoto
    ) {
    }

    public record MachineSummaryRow(
            String userMachineId,
            int sessionCount,
            Instant lastPerformedAt,
            String latestEntryId,
            String recordEntryId
    ) {
    }

    public record MachineKeyEntriesRow(
            int totalSessions,
            String firstEntryId,
            String previousEntryId,
            String latestEntryId,
            String recordEntryId
    ) {
    }

    public record HistoryEntryRow(
            String id,
            String userMachineId,
            Instant performedAt
    ) {
    }

    private static final class MachineSummaryAccumulator {
        final String userMachineId;
        final int sessionCount;
        final Instant lastPerformedAt;
        String latestEntryId;
        String recordEntryId;

        MachineSummaryAccumulator(String userMachineId, int sessionCount, Instant lastPerformedAt) {
            this.userMachineId = userMachineId;
            this.sessionCount = sessionCount;
            this.lastPerformedAt = lastPerformedAt;
        }
    }
}
