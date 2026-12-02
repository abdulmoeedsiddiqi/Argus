package dev.argus.core.ratelimit;

import dev.argus.core.model.RateLimitPolicy;
import dev.argus.core.time.TimeSource;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;

class ConcurrentRateLimitTest {

    @Test
    void tokenBucketNeverExceedsCapacityUnderContention() throws InterruptedException {
        TimeSource fixedClock = () -> Instant.parse("2026-01-01T00:00:00Z");
        LocalTokenBucketLimiter limiter = new LocalTokenBucketLimiter(fixedClock);
        RateLimitPolicy policy = new RateLimitPolicy(100, Duration.ofSeconds(60));
        RateLimitKey key = new RateLimitKey("contention-consumer", "route-1");

        int threads = 20;
        int requestsPerThread = 50;
        AtomicInteger allowed = new AtomicInteger();
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch done = new CountDownLatch(threads);

        try (ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int t = 0; t < threads; t++) {
                pool.submit(() -> {
                    try {
                        start.await();
                        for (int i = 0; i < requestsPerThread; i++) {
                            if (limiter.tryAcquire(key, policy).allowed()) {
                                allowed.incrementAndGet();
                            }
                        }
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    } finally {
                        done.countDown();
                    }
                });
            }
            start.countDown();
            done.await();
        }

        assertEquals(100, allowed.get(),
                "Exactly capacity requests should be allowed, got " + allowed.get());
    }

    @Test
    void slidingWindowNeverExceedsCapacityUnderContention() throws InterruptedException {
        TimeSource fixedClock = () -> Instant.parse("2026-01-01T00:00:00Z");
        SlidingWindowRateLimiter limiter = new SlidingWindowRateLimiter(fixedClock);
        RateLimitPolicy policy = new RateLimitPolicy(100, Duration.ofSeconds(60));
        RateLimitKey key = new RateLimitKey("contention-consumer", "route-1");

        int threads = 20;
        int requestsPerThread = 50;
        AtomicInteger allowed = new AtomicInteger();
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch done = new CountDownLatch(threads);

        try (ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int t = 0; t < threads; t++) {
                pool.submit(() -> {
                    try {
                        start.await();
                        for (int i = 0; i < requestsPerThread; i++) {
                            if (limiter.tryAcquire(key, policy).allowed()) {
                                allowed.incrementAndGet();
                            }
                        }
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    } finally {
                        done.countDown();
                    }
                });
            }
            start.countDown();
            done.await();
        }

        assertEquals(100, allowed.get(),
                "Exactly capacity requests should be allowed, got " + allowed.get());
    }
}
