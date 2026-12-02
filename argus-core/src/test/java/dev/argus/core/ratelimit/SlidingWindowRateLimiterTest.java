package dev.argus.core.ratelimit;

import dev.argus.core.model.RateLimitPolicy;
import dev.argus.core.time.TimeSource;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

class SlidingWindowRateLimiterTest {

    private final AtomicReference<Instant> clock = new AtomicReference<>(Instant.parse("2026-01-01T00:00:00Z"));
    private final TimeSource timeSource = clock::get;
    private final RateLimitPolicy policy = new RateLimitPolicy(5, Duration.ofSeconds(10));

    @Test
    void allowsRequestsUpToCapacity() {
        SlidingWindowRateLimiter limiter = new SlidingWindowRateLimiter(timeSource);
        RateLimitKey key = new RateLimitKey("c1", "r1");

        for (int i = 0; i < 5; i++) {
            assertTrue(limiter.tryAcquire(key, policy).allowed(), "request " + i);
        }
        assertFalse(limiter.tryAcquire(key, policy).allowed());
    }

    @Test
    void slidingWindowAccountsForPreviousWindow() {
        SlidingWindowRateLimiter limiter = new SlidingWindowRateLimiter(timeSource);
        RateLimitKey key = new RateLimitKey("c1", "r1");

        for (int i = 0; i < 5; i++) limiter.tryAcquire(key, policy);

        clock.set(clock.get().plusSeconds(15));
        assertTrue(limiter.tryAcquire(key, policy).allowed());
    }

    @Test
    void resetsAfterTwoFullPeriods() {
        SlidingWindowRateLimiter limiter = new SlidingWindowRateLimiter(timeSource);
        RateLimitKey key = new RateLimitKey("c1", "r1");

        for (int i = 0; i < 5; i++) limiter.tryAcquire(key, policy);
        assertFalse(limiter.tryAcquire(key, policy).allowed());

        clock.set(clock.get().plusSeconds(20));
        for (int i = 0; i < 5; i++) {
            assertTrue(limiter.tryAcquire(key, policy).allowed(), "request " + i + " after full reset");
        }
    }

    @Test
    void isolatesDifferentKeys() {
        SlidingWindowRateLimiter limiter = new SlidingWindowRateLimiter(timeSource);
        RateLimitKey k1 = new RateLimitKey("c1", "r1");
        RateLimitKey k2 = new RateLimitKey("c2", "r1");

        for (int i = 0; i < 5; i++) limiter.tryAcquire(k1, policy);
        assertFalse(limiter.tryAcquire(k1, policy).allowed());
        assertTrue(limiter.tryAcquire(k2, policy).allowed());
    }
}
