package dev.argus.core.exception;

import java.time.Duration;

/**
 * Short-term rate limit exceeded (429). Carries how long the client should wait and the limit it
 * hit, so the gateway can answer with Retry-After and X-RateLimit headers (FR-08).
 */
public class RateLimitExceededException extends ClientRejectionException {

    private static final long serialVersionUID = 1L;

    private final transient Duration retryAfter;
    private final long limit;

    public RateLimitExceededException(String message) {
        this(message, Duration.ofSeconds(1), 0);
    }

    public RateLimitExceededException(String message, Duration retryAfter, long limit) {
        super(429, message);
        this.retryAfter = retryAfter == null || retryAfter.isNegative() ? Duration.ZERO : retryAfter;
        this.limit = limit;
    }

    public Duration retryAfter() {
        return retryAfter;
    }

    /** Requests allowed per window, or 0 if unknown. */
    public long limit() {
        return limit;
    }
}
