package dev.argus.core.model;

/** How a route counts requests against a consumer's limit (FR-08 token bucket, FR-17 sliding window). */
public enum RateLimitAlgorithm {
    TOKEN_BUCKET,
    SLIDING_WINDOW
}
