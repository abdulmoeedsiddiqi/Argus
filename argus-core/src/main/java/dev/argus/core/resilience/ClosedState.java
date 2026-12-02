package dev.argus.core.resilience;

import java.util.concurrent.atomic.AtomicInteger;

/**
 * Closed state: requests flow normally. Consecutive failures are counted;
 * when they reach the threshold the breaker transitions to Open.
 */
public final class ClosedState implements CircuitState {

    private final AtomicInteger consecutiveFailures = new AtomicInteger(0);

    @Override
    public CircuitStateName name() {
        return CircuitStateName.CLOSED;
    }

    @Override
    public boolean allowsCall(CircuitBreakerContext context) {
        return true;
    }

    @Override
    public void onSuccess(CircuitBreakerContext context) {
        consecutiveFailures.set(0);
    }

    @Override
    public void onFailure(CircuitBreakerContext context) {
        int failures = consecutiveFailures.incrementAndGet();
        if (failures >= context.policy().failureThreshold()) {
            context.transition(this, new OpenState(context.timeSource().now()));
        }
    }
}
