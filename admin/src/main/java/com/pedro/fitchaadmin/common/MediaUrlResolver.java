package com.pedro.fitchaadmin.common;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class MediaUrlResolver {
    private final String baseUrl;

    public MediaUrlResolver(@Value("${app.media.base-url:}") String baseUrl) {
        String trimmed = baseUrl == null ? "" : baseUrl.trim();
        this.baseUrl = trimmed.endsWith("/") ? trimmed.substring(0, trimmed.length() - 1) : trimmed;
    }

    public String resolve(String rawUrl) {
        if (rawUrl == null) {
            return "";
        }

        String trimmed = rawUrl.trim();
        if (trimmed.isEmpty()) {
            return "";
        }

        if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("data:")) {
            return trimmed;
        }

        if (trimmed.startsWith("/") && !baseUrl.isEmpty()) {
            return baseUrl + trimmed;
        }

        return trimmed;
    }
}
