package dev.argus.core.resilience;

import java.time.Duration;
import java.time.Instant;

/**
 * Open state: all calls are rejected immediately. After the configured open duration
 * elapses, the breaker transitions to Half-Open to allow trial calls.
 */
public final class OpenState implements CircuitState {

    private final Instant openedAt;

    public OpenState(Instant openedAt) {
        this.openedAt = openedAt;
    }

    @Override
    public CircuitStateName name() {
        return CircuitStateName.OPEN;
    }

    @Override
    public boolean allowsCall(CircuitBreakerContext context) {
        Duration elapsed = Duration.between(openedAt, context.timeSource().now());
        if (elapsed.compareTo(context.policy().openDuration()) >= 0) {
            context.transition(this, new HalfOpenState());
            return false;
        }
        return false;
    }

    @Override
    public void onSuccess(CircuitBreakerContext context) {
        // no calls reach this state
    }

    @Override
    public void onFailure(CircuitBreakerContext context) {
        // no calls reach this state
    }

    public Instant openedAt() {
        return openedAt;
    }
}
