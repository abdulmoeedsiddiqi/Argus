package dev.argus.core.resilience;

import dev.argus.core.exception.CircuitOpenException;
import dev.argus.core.time.TimeSource;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;

class ConcurrentCircuitBreakerTest {

    @Test
    void stateTransitionsAreThreadSafe() throws InterruptedException {
        TimeSource clock = () -> Instant.parse("2026-01-01T00:00:00Z");
        CircuitBreakerPolicy policy = new CircuitBreakerPolicy(5, Duration.ofSeconds(30), 1);
        CircuitBreaker cb = new CircuitBreaker("upstream-1", policy, clock);

        int threads = 20;
        AtomicInteger rejections = new AtomicInteger();
        CountDownLatch start = new CountDownLatch(1);
        CountDownLatch done = new CountDownLatch(threads);

        try (ExecutorService pool = Executors.newVirtualThreadPerTaskExecutor()) {
            for (int t = 0; t < threads; t++) {
                pool.submit(() -> {
                    try {
                        start.await();
                        for (int i = 0; i < 50; i++) {
                            try {
                                cb.acquirePermission();
                                cb.onFailure();
                            } catch (CircuitOpenException e) {
                                rejections.incrementAndGet();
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

        assertEquals(CircuitStateName.OPEN, cb.currentState());
        assertTrue(rejections.get() > 0, "Some requests should have been rejected by the open breaker");
    }
}
