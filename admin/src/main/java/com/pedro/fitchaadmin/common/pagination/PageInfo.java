package com.pedro.fitchaadmin.common.pagination;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.springframework.data.domain.Page;
import org.springframework.web.util.UriComponentsBuilder;

public record PageInfo(
        int currentPage,
        int totalPages,
        long totalElements,
        int pageSize,
        long startItem,
        long endItem,
        boolean hasPrevious,
        boolean hasNext,
        List<Integer> pageNumbers,
        String basePath,
        Map<String, String> queryParams
) {
    public static final int DEFAULT_PAGE_SIZE = 20;
    public static final int MIN_PAGE_SIZE = 5;
    public static final int MAX_PAGE_SIZE = 100;

    public static int normalizePage(int page) {
        return Math.max(1, page);
    }

    public static int normalizeSize(int size) {
        if (size <= 0) {
            return DEFAULT_PAGE_SIZE;
        }
        return Math.max(MIN_PAGE_SIZE, Math.min(MAX_PAGE_SIZE, size));
    }

    public static PageInfo from(Page<?> page, String basePath, Map<String, String> rawParams) {
        return from(page.getNumber() + 1, page.getSize(), page.getTotalElements(), basePath, rawParams);
    }

    public static PageInfo from(
            int requestedPage,
            int pageSize,
            long totalElements,
            String basePath,
            Map<String, String> rawParams
    ) {
        int safeSize = normalizeSize(pageSize);
        long safeTotal = Math.max(0L, totalElements);
        int totalPages = safeTotal == 0L ? 0 : (int) Math.ceil((double) safeTotal / safeSize);
        int currentPage = totalPages == 0 ? 1 : Math.min(normalizePage(requestedPage), totalPages);
        long startItem = safeTotal == 0L ? 0L : ((long) (currentPage - 1) * safeSize) + 1L;
        long endItem = safeTotal == 0L ? 0L : Math.min((long) currentPage * safeSize, safeTotal);

        Map<String, String> cleanParams = new LinkedHashMap<>();
        if (rawParams != null) {
            rawParams.forEach((key, value) -> {
                if (key != null && !key.isBlank() && value != null && !value.isBlank()) {
                    cleanParams.put(key, value.trim());
                }
            });
        }

        return new PageInfo(
                currentPage,
                totalPages,
                safeTotal,
                safeSize,
                startItem,
                endItem,
                totalPages > 0 && currentPage > 1,
                totalPages > 0 && currentPage < totalPages,
                buildPageNumbers(currentPage, totalPages),
                basePath == null ? "" : basePath,
                Collections.unmodifiableMap(cleanParams)
        );
    }

    public boolean showPagination() {
        return totalElements > 0;
    }

    public String urlForPage(int targetPage) {
        UriComponentsBuilder builder = UriComponentsBuilder.fromPath(basePath);
        queryParams.forEach(builder::queryParam);
        builder.queryParam("page", Math.max(1, targetPage));
        builder.queryParam("size", pageSize);
        return builder.encode().toUriString();
    }

    private static List<Integer> buildPageNumbers(int currentPage, int totalPages) {
        if (totalPages <= 1) {
            return List.of();
        }

        List<Integer> result = new ArrayList<>();
        if (totalPages <= 7) {
            for (int page = 1; page <= totalPages; page++) {
                result.add(page);
            }
            return result;
        }

        result.add(1);

        int windowStart = Math.max(2, currentPage - 1);
        int windowEnd = Math.min(totalPages - 1, currentPage + 1);

        if (currentPage <= 3) {
            windowStart = 2;
            windowEnd = 4;
        } else if (currentPage >= totalPages - 2) {
            windowStart = totalPages - 3;
            windowEnd = totalPages - 1;
        }

        if (windowStart > 2) {
            result.add(-1);
        }

        for (int page = windowStart; page <= windowEnd; page++) {
            result.add(page);
        }

        if (windowEnd < totalPages - 1) {
            result.add(-1);
        }

        result.add(totalPages);
        return result;
    }
}
