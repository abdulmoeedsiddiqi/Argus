package dev.argus.core.resilience;

import java.util.concurrent.Semaphore;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Half-open state: a limited number of trial calls are permitted. If they all succeed,
 * the breaker closes. A single failure reopens the breaker.
 */
public final class HalfOpenState implements CircuitState {

    private final AtomicInteger successes = new AtomicInteger(0);
    private final Semaphore permits;

    public HalfOpenState() {
        this.permits = new Semaphore(0);
    }

    @Override
    public CircuitStateName name() {
        return CircuitStateName.HALF_OPEN;
    }

    @Override
    public boolean allowsCall(CircuitBreakerContext context) {
        permits.drainPermits();
        int maxTrials = context.policy().halfOpenTrialCalls();
        if (successes.get() < maxTrials) {
            return true;
        }
        return false;
    }

    @Override
    public void onSuccess(CircuitBreakerContext context) {
        int count = successes.incrementAndGet();
        if (count >= context.policy().halfOpenTrialCalls()) {
            context.transition(this, new ClosedState());
        }
    }

    @Override
    public void onFailure(CircuitBreakerContext context) {
        context.transition(this, new OpenState(context.timeSource().now()));
    }
}
