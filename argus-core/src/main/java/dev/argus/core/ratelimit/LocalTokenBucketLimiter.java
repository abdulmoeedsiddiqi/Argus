package dev.argus.core.ratelimit;

import dev.argus.core.model.RateLimitPolicy;
import dev.argus.core.time.TimeSource;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

/**
 * Local (single-instance) token-bucket rate limiter. Each bucket is identified by
 * a {@link RateLimitKey} and refills to full capacity every {@code refillPeriod}.
 * Uses {@link ReentrantLock} instead of {@code synchronized} to avoid pinning virtual threads.
 */
public final class LocalTokenBucketLimiter implements RateLimiter {

    private final TimeSource timeSource;
    private final ConcurrentHashMap<String, Bucket> buckets = new ConcurrentHashMap<>();

    public LocalTokenBucketLimiter(TimeSource timeSource) {
        this.timeSource = Objects.requireNonNull(timeSource, "timeSource");
    }

    @Override
    public RateLimitDecision tryAcquire(RateLimitKey key, RateLimitPolicy policy) {
        String storageKey = key.asStorageKey();
        Bucket bucket = buckets.computeIfAbsent(storageKey, k -> new Bucket(policy.capacity(), timeSource.now()));
        return bucket.tryConsume(policy, timeSource.now());
    }

    private static final class Bucket {
        private final ReentrantLock lock = new ReentrantLock();
        private long tokens;
        private Instant windowStart;

        Bucket(long initialTokens, Instant windowStart) {
            this.tokens = initialTokens;
            this.windowStart = windowStart;
        }

        RateLimitDecision tryConsume(RateLimitPolicy policy, Instant now) {
            lock.lock();
            try {
                Duration elapsed = Duration.between(windowStart, now);
                if (elapsed.compareTo(policy.refillPeriod()) >= 0) {
                    tokens = policy.capacity();
                    windowStart = now;
                }

                if (tokens > 0) {
                    tokens--;
                    return new RateLimitDecision(true, tokens, Duration.ZERO);
                }

                Duration retryAfter = policy.refillPeriod().minus(elapsed);
                if (retryAfter.isNegative()) {
                    retryAfter = Duration.ZERO;
                }
                return new RateLimitDecision(false, 0, retryAfter);
            } finally {
                lock.unlock();
            }
        }
    }
}
