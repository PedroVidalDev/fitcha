package com.pedro.fitchaadmin.client.dtos;

import java.text.DecimalFormat;
import java.text.DecimalFormatSymbols;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Locale;

public final class ClientTrainingFormatter {
    private static final Locale PT_BR = Locale.forLanguageTag("pt-BR");
    private static final DateTimeFormatter DATE_FORMATTER =
            DateTimeFormatter.ofPattern("dd/MM/yyyy").withZone(ZoneId.systemDefault());
    private static final DateTimeFormatter DATE_TIME_FORMATTER =
            DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm").withZone(ZoneId.systemDefault());
    private static final DateTimeFormatter LOCAL_DATE_SHORT =
            DateTimeFormatter.ofPattern("dd/MM");

    private ClientTrainingFormatter() {
    }

    public static String categoryLabel(String categoryKey) {
        if (categoryKey == null || categoryKey.isBlank()) {
            return "Outro";
        }
        return switch (categoryKey.trim().toLowerCase(Locale.ROOT)) {
            case "peito" -> "Peito";
            case "costas" -> "Costas";
            case "pernas" -> "Pernas";
            case "ombros" -> "Ombros";
            case "biceps" -> "Bíceps";
            case "triceps" -> "Tríceps";
            case "antebraco" -> "Antebraço";
            case "core" -> "Core";
            case "cardio" -> "Cardio";
            default -> categoryKey;
        };
    }

    public static String trackingLabel(String trackingType, boolean requiresWeight) {
        if ("duration".equalsIgnoreCase(trackingType)) {
            return "Duração";
        }
        return requiresWeight ? "Séries com carga" : "Séries sem carga";
    }

    public static String formatMetric(String metricKind, double value) {
        if ("duration".equalsIgnoreCase(metricKind)) {
            return formatDuration((int) Math.round(value));
        }
        if ("reps".equalsIgnoreCase(metricKind)) {
            return Math.round(value) + " reps";
        }
        return formatNumber(value) + " kg";
    }

    public static String formatWeight(double weight) {
        return formatNumber(weight) + " kg";
    }

    public static String formatDuration(int totalSeconds) {
        int safe = Math.max(0, totalSeconds);
        int hours = safe / 3600;
        int minutes = (safe % 3600) / 60;
        int seconds = safe % 60;

        if (hours > 0) {
            return minutes > 0
                    ? String.format("%dh %02dm", hours, minutes)
                    : hours + "h";
        }
        if (minutes > 0) {
            return seconds > 0
                    ? String.format("%dm %02ds", minutes, seconds)
                    : minutes + "m";
        }
        return seconds + "s";
    }

    public static String formatNumber(double value) {
        DecimalFormatSymbols symbols = new DecimalFormatSymbols(PT_BR);
        if (Math.abs(value - Math.rint(value)) < 0.005) {
            DecimalFormat integerFormat = new DecimalFormat("#,##0", symbols);
            return integerFormat.format(Math.round(value));
        }
        DecimalFormat decimalFormat = new DecimalFormat("#,##0.#", symbols);
        return decimalFormat.format(value);
    }

    public static String formatDate(Instant instant) {
        return instant == null ? "—" : DATE_FORMATTER.format(instant);
    }

    public static String formatDateTime(Instant instant) {
        return instant == null ? "—" : DATE_TIME_FORMATTER.format(instant);
    }

    public static String formatRelativeDate(LocalDate date, LocalDate today) {
        if (date == null) {
            return null;
        }
        long diff = ChronoUnit.DAYS.between(date, today);
        if (diff == 0) {
            return "Hoje";
        }
        if (diff == 1) {
            return "Ontem";
        }
        if (diff > 1 && diff < 7) {
            return "Há " + diff + " dias";
        }
        return LOCAL_DATE_SHORT.format(date) + "/" + date.getYear();
    }

    public static String weekdayShort(LocalDate date) {
        return switch (date.getDayOfWeek()) {
            case SUNDAY -> "Dom";
            case MONDAY -> "Seg";
            case TUESDAY -> "Ter";
            case WEDNESDAY -> "Qua";
            case THURSDAY -> "Qui";
            case FRIDAY -> "Sex";
            case SATURDAY -> "Sáb";
        };
    }
}
