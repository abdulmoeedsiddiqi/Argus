package dev.argus.core.resilience;

import dev.argus.core.exception.CircuitOpenException;
import dev.argus.core.time.TimeSource;

import java.util.Objects;
import java.util.concurrent.atomic.AtomicReference;

/**
 * State pattern context: holds the current {@link CircuitState} in an {@link AtomicReference}
 * so transitions are thread-safe (compare-and-set). Requests check {@code allowsCall} before
 * attempting the upstream and report the outcome with {@code onSuccess}/{@code onFailure}.
 */
public final class CircuitBreaker implements CircuitBreakerContext {

    private final String upstreamId;
    private final CircuitBreakerPolicy policy;
    private final TimeSource timeSource;
    private final AtomicReference<CircuitState> state;

    public CircuitBreaker(String upstreamId, CircuitBreakerPolicy policy, TimeSource timeSource) {
        this.upstreamId = Objects.requireNonNull(upstreamId, "upstreamId");
        this.policy = Objects.requireNonNull(policy, "policy");
        this.timeSource = Objects.requireNonNull(timeSource, "timeSource");
        this.state = new AtomicReference<>(new ClosedState());
    }

    public void acquirePermission() {
        if (!state.get().allowsCall(this)) {
            throw new CircuitOpenException("Circuit breaker is open for upstream: " + upstreamId, null);
        }
    }

    public void onSuccess() {
        state.get().onSuccess(this);
    }

    public void onFailure() {
        state.get().onFailure(this);
    }

    public CircuitStateName currentState() {
        return state.get().name();
    }

    public String upstreamId() {
        return upstreamId;
    }

    @Override
    public CircuitBreakerPolicy policy() {
        return policy;
    }

    @Override
    public TimeSource timeSource() {
        return timeSource;
    }

    @Override
    public boolean transition(CircuitState expected, CircuitState next) {
        return state.compareAndSet(expected, next);
    }
}
