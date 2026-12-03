package dev.argus.core.ratelimit;

import dev.argus.core.model.RateLimitAlgorithm;

/** Factory Method (FR-17): gives the rate limiter that implements a route's algorithm. */
@FunctionalInterface
public interface RateLimiterFactory {

    RateLimiter limiterFor(RateLimitAlgorithm algorithm);

    /** Every algorithm uses the same limiter; for tests and single-algorithm setups. */
    static RateLimiterFactory single(RateLimiter limiter) {
        return algorithm -> limiter;
    }
}
