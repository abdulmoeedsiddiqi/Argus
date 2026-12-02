package dev.argus.core.ratelimit;

import dev.argus.core.model.RateLimitPolicy;
import dev.argus.core.time.TimeSource;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

class LocalTokenBucketLimiterTest {

    private final AtomicReference<Instant> clock = new AtomicReference<>(Instant.parse("2026-01-01T00:00:00Z"));
    private final TimeSource timeSource = clock::get;
    private final RateLimitPolicy policy = new RateLimitPolicy(3, Duration.ofSeconds(10));

    @Test
    void allowsRequestsUpToCapacity() {
        LocalTokenBucketLimiter limiter = new LocalTokenBucketLimiter(timeSource);
        RateLimitKey key = new RateLimitKey("c1", "r1");

        assertTrue(limiter.tryAcquire(key, policy).allowed());
        assertTrue(limiter.tryAcquire(key, policy).allowed());
        assertTrue(limiter.tryAcquire(key, policy).allowed());
        assertFalse(limiter.tryAcquire(key, policy).allowed());
    }

    @Test
    void refillsAfterPeriod() {
        LocalTokenBucketLimiter limiter = new LocalTokenBucketLimiter(timeSource);
        RateLimitKey key = new RateLimitKey("c1", "r1");

        for (int i = 0; i < 3; i++) limiter.tryAcquire(key, policy);
        assertFalse(limiter.tryAcquire(key, policy).allowed());

        clock.set(clock.get().plusSeconds(10));
        assertTrue(limiter.tryAcquire(key, policy).allowed());
    }

    @Test
    void isolatesDifferentKeys() {
        LocalTokenBucketLimiter limiter = new LocalTokenBucketLimiter(timeSource);
        RateLimitKey k1 = new RateLimitKey("c1", "r1");
        RateLimitKey k2 = new RateLimitKey("c2", "r1");

        for (int i = 0; i < 3; i++) limiter.tryAcquire(k1, policy);
        assertFalse(limiter.tryAcquire(k1, policy).allowed());
        assertTrue(limiter.tryAcquire(k2, policy).allowed());
    }

    @Test
    void reportsRetryAfterWhenDenied() {
        LocalTokenBucketLimiter limiter = new LocalTokenBucketLimiter(timeSource);
        RateLimitKey key = new RateLimitKey("c1", "r1");

        for (int i = 0; i < 3; i++) limiter.tryAcquire(key, policy);
        RateLimitDecision denied = limiter.tryAcquire(key, policy);
        assertFalse(denied.allowed());
        assertTrue(denied.retryAfter().getSeconds() > 0);
    }
}
