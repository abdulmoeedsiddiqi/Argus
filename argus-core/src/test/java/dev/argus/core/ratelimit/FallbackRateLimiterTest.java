package dev.argus.core.ratelimit;

import dev.argus.core.exception.RateLimiterUnavailableException;
import dev.argus.core.model.RateLimitPolicy;
import org.junit.jupiter.api.Test;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.*;

class FallbackRateLimiterTest {

    private final RateLimitPolicy policy = new RateLimitPolicy(10, Duration.ofMinutes(1));
    private final RateLimitKey key = new RateLimitKey("c1", "r1");

    @Test
    void delegatesToPrimaryWhenAvailable() {
        RateLimitDecision expected = new RateLimitDecision(true, 9, Duration.ZERO);
        RateLimiter primary = (k, p) -> expected;
        RateLimiter fallback = (k, p) -> { fail("fallback should not be called"); return null; };

        FallbackRateLimiter limiter = new FallbackRateLimiter(primary, fallback);
        assertSame(expected, limiter.tryAcquire(key, policy));
    }

    @Test
    void fallsBackWhenPrimaryUnavailable() {
        RateLimitDecision expected = new RateLimitDecision(true, 5, Duration.ZERO);
        RateLimiter primary = (k, p) -> { throw new RateLimiterUnavailableException("down", null); };
        RateLimiter fallback = (k, p) -> expected;

        FallbackRateLimiter limiter = new FallbackRateLimiter(primary, fallback);
        assertSame(expected, limiter.tryAcquire(key, policy));
    }
}
