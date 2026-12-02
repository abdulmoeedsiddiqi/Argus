package dev.argus.core.ratelimit;

import dev.argus.core.model.RateLimitPolicy;
import dev.argus.core.time.TimeSource;

import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantLock;

/**
 * Sliding-window rate limiter (FR-17). Counts requests in a sliding window that moves
 * with real time, giving smoother rate control than the fixed-window token bucket.
 * Uses {@link ReentrantLock} to avoid pinning virtual threads.
 */
public final class SlidingWindowRateLimiter implements RateLimiter {

    private final TimeSource timeSource;
    private final ConcurrentHashMap<String, Window> windows = new ConcurrentHashMap<>();

    public SlidingWindowRateLimiter(TimeSource timeSource) {
        this.timeSource = Objects.requireNonNull(timeSource, "timeSource");
    }

    @Override
    public RateLimitDecision tryAcquire(RateLimitKey key, RateLimitPolicy policy) {
        String storageKey = key.asStorageKey();
        Window window = windows.computeIfAbsent(storageKey, k -> new Window());
        return window.tryAcquire(policy, timeSource.now());
    }

    private static final class Window {
        private final ReentrantLock lock = new ReentrantLock();
        private long previousCount;
        private long currentCount;
        private Instant currentWindowStart;

        RateLimitDecision tryAcquire(RateLimitPolicy policy, Instant now) {
            lock.lock();
            try {
                Duration period = policy.refillPeriod();

                if (currentWindowStart == null) {
                    currentWindowStart = now;
                }

                Duration elapsed = Duration.between(currentWindowStart, now);

                if (elapsed.compareTo(period.multipliedBy(2)) >= 0) {
                    previousCount = 0;
                    currentCount = 0;
                    currentWindowStart = now;
                    elapsed = Duration.ZERO;
                } else if (elapsed.compareTo(period) >= 0) {
                    previousCount = currentCount;
                    currentCount = 0;
                    currentWindowStart = currentWindowStart.plus(period);
                    elapsed = Duration.between(currentWindowStart, now);
                }

                double weight = 1.0 - ((double) elapsed.toMillis() / period.toMillis());
                if (weight < 0) weight = 0;
                long estimate = (long) (previousCount * weight) + currentCount;

                if (estimate >= policy.capacity()) {
                    Duration retryAfter = period.minus(elapsed);
                    if (retryAfter.isNegative()) retryAfter = Duration.ZERO;
                    return new RateLimitDecision(false, 0, retryAfter);
                }

                currentCount++;
                long remaining = policy.capacity() - estimate - 1;
                return new RateLimitDecision(true, remaining, Duration.ZERO);
            } finally {
                lock.unlock();
            }
        }
    }
}
