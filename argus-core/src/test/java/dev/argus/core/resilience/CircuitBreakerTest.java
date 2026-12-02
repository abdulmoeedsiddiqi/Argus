package dev.argus.core.resilience;

import dev.argus.core.exception.CircuitOpenException;
import dev.argus.core.time.TimeSource;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicReference;

import static org.junit.jupiter.api.Assertions.*;

class CircuitBreakerTest {

    private final AtomicReference<Instant> clock = new AtomicReference<>(Instant.parse("2026-01-01T00:00:00Z"));
    private final TimeSource timeSource = clock::get;
    private final CircuitBreakerPolicy policy = new CircuitBreakerPolicy(3, Duration.ofSeconds(30), 1);

    @Test
    void startsInClosedState() {
        CircuitBreaker cb = new CircuitBreaker("upstream-1", policy, timeSource);
        assertEquals(CircuitStateName.CLOSED, cb.currentState());
    }

    @Test
    void opensAfterThresholdFailures() {
        CircuitBreaker cb = new CircuitBreaker("upstream-1", policy, timeSource);

        for (int i = 0; i < 3; i++) {
            cb.acquirePermission();
            cb.onFailure();
        }

        assertEquals(CircuitStateName.OPEN, cb.currentState());
        assertThrows(CircuitOpenException.class, cb::acquirePermission);
    }

    @Test
    void transitionsToHalfOpenAfterTimeout() {
        CircuitBreaker cb = new CircuitBreaker("upstream-1", policy, timeSource);

        for (int i = 0; i < 3; i++) {
            cb.acquirePermission();
            cb.onFailure();
        }
        assertEquals(CircuitStateName.OPEN, cb.currentState());

        clock.set(clock.get().plusSeconds(31));
        assertThrows(CircuitOpenException.class, cb::acquirePermission);
        assertEquals(CircuitStateName.HALF_OPEN, cb.currentState());
    }

    @Test
    void closesOnSuccessInHalfOpen() {
        CircuitBreaker cb = new CircuitBreaker("upstream-1", policy, timeSource);

        for (int i = 0; i < 3; i++) {
            cb.acquirePermission();
            cb.onFailure();
        }

        clock.set(clock.get().plusSeconds(31));
        assertThrows(CircuitOpenException.class, cb::acquirePermission);
        cb.acquirePermission();
        cb.onSuccess();

        assertEquals(CircuitStateName.CLOSED, cb.currentState());
    }

    @Test
    void reopensOnFailureInHalfOpen() {
        CircuitBreaker cb = new CircuitBreaker("upstream-1", policy, timeSource);

        for (int i = 0; i < 3; i++) {
            cb.acquirePermission();
            cb.onFailure();
        }

        clock.set(clock.get().plusSeconds(31));
        assertThrows(CircuitOpenException.class, cb::acquirePermission);
        cb.acquirePermission();
        cb.onFailure();

        assertEquals(CircuitStateName.OPEN, cb.currentState());
    }

    @Test
    void successResetsFailureCountInClosed() {
        CircuitBreaker cb = new CircuitBreaker("upstream-1", policy, timeSource);

        cb.acquirePermission();
        cb.onFailure();
        cb.acquirePermission();
        cb.onFailure();
        cb.acquirePermission();
        cb.onSuccess();

        assertEquals(CircuitStateName.CLOSED, cb.currentState());
        cb.acquirePermission();
    }
}
