package dev.argus.core.ratelimit;

import dev.argus.core.exception.RateLimiterUnavailableException;
import dev.argus.core.model.RateLimitPolicy;

import java.util.Objects;

/**
 * Decorator: tries the primary (Redis-backed) limiter first; on unavailability,
 * falls back to the local (in-memory) limiter so rate limiting degrades gracefully
 * when Redis is down.
 */
public final class FallbackRateLimiter implements RateLimiter {

    private final RateLimiter primary;
    private final RateLimiter fallback;

    public FallbackRateLimiter(RateLimiter primary, RateLimiter fallback) {
        this.primary = Objects.requireNonNull(primary, "primary");
        this.fallback = Objects.requireNonNull(fallback, "fallback");
    }

    @Override
    public RateLimitDecision tryAcquire(RateLimitKey key, RateLimitPolicy policy)
            throws RateLimiterUnavailableException {
        try {
            return primary.tryAcquire(key, policy);
        } catch (RateLimiterUnavailableException e) {
            return fallback.tryAcquire(key, policy);
        }
    }
}
