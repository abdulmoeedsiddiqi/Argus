package dev.argus.core.ratelimit;

import dev.argus.core.exception.RateLimiterUnavailableException;
import dev.argus.core.model.RateLimitPolicy;

import java.util.Objects;

/**
 * Decorator: tries the primary (Redis-backed) limiter first; on unavailability, falls back to the
 * local (in-memory) limiter so rate limiting degrades gracefully when Redis is down (FR-09).
 *
 * <p>During the fallback each instance allows only its share of the limit: capacity divided by
 * the number of gateway instances, rounded down, at least 1. Together the instances then stay
 * close to the real limit instead of allowing it once per instance (QR-20).
 */
public final class FallbackRateLimiter implements RateLimiter {

    private final RateLimiter primary;
    private final RateLimiter fallback;
    private final int instanceCount;

    public FallbackRateLimiter(RateLimiter primary, RateLimiter fallback) {
        this(primary, fallback, 1);
    }

    public FallbackRateLimiter(RateLimiter primary, RateLimiter fallback, int instanceCount) {
        this.primary = Objects.requireNonNull(primary, "primary");
        this.fallback = Objects.requireNonNull(fallback, "fallback");
        if (instanceCount < 1) {
            throw new IllegalArgumentException("instanceCount must be >= 1");
        }
        this.instanceCount = instanceCount;
    }

    @Override
    public RateLimitDecision tryAcquire(RateLimitKey key, RateLimitPolicy policy)
            throws RateLimiterUnavailableException {
        try {
            return primary.tryAcquire(key, policy);
        } catch (RateLimiterUnavailableException e) {
            return fallback.tryAcquire(key, localShare(policy));
        }
    }

    RateLimitPolicy localShare(RateLimitPolicy policy) {
        int share = Math.max(1, policy.capacity() / instanceCount);
        return new RateLimitPolicy(share, policy.refillPeriod());
    }
}
