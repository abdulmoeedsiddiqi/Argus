package dev.argus.core.resilience;

import dev.argus.core.time.TimeSource;

import java.util.Map;
import java.util.Objects;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

/**
 * Thread-safe registry that lazily creates one {@link CircuitBreaker} per upstream id,
 * all sharing the same policy and time source.
 */
public final class DefaultCircuitBreakerRegistry implements CircuitBreakerRegistry {

    private final CircuitBreakerPolicy policy;
    private final TimeSource timeSource;
    private final ConcurrentMap<String, CircuitBreaker> breakers = new ConcurrentHashMap<>();

    public DefaultCircuitBreakerRegistry(CircuitBreakerPolicy policy, TimeSource timeSource) {
        this.policy = Objects.requireNonNull(policy, "policy");
        this.timeSource = Objects.requireNonNull(timeSource, "timeSource");
    }

    @Override
    public CircuitBreaker forUpstream(String upstreamId) {
        return breakers.computeIfAbsent(upstreamId,
                id -> new CircuitBreaker(id, policy, timeSource));
    }

    public Map<String, CircuitStateName> snapshot() {
        Map<String, CircuitStateName> result = new ConcurrentHashMap<>();
        breakers.forEach((id, breaker) -> result.put(id, breaker.currentState()));
        return result;
    }

    public void resetAll() {
        breakers.clear();
    }
}
