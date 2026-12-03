package dev.argus.core.ratelimit;

import dev.argus.core.model.RateLimitPolicy;

import java.util.HashMap;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicReference;

/**
 * The gateway's in-memory copy of the plan limits, filled from the configuration topic.
 *
 * <p>Thread-safety: an immutable map behind an {@link AtomicReference}. Request threads read the
 * current map without locking; an update builds a complete new map and swaps it in.
 */
public final class InMemoryPlanRegistry implements PlanRegistry {

    private final AtomicReference<Map<String, RateLimitPolicy>> byId =
            new AtomicReference<>(Map.of());

    @Override
    public Optional<RateLimitPolicy> policyFor(String planId) {
        if (planId == null) {
            return Optional.empty();
        }
        return Optional.ofNullable(byId.get().get(planId));
    }

    public void put(String planId, RateLimitPolicy policy) {
        Objects.requireNonNull(planId, "planId");
        Objects.requireNonNull(policy, "policy");
        byId.updateAndGet(current -> {
            Map<String, RateLimitPolicy> next = new HashMap<>(current);
            next.put(planId, policy);
            return Map.copyOf(next);
        });
    }

    public void remove(String planId) {
        Objects.requireNonNull(planId, "planId");
        byId.updateAndGet(current -> {
            if (!current.containsKey(planId)) {
                return current;
            }
            Map<String, RateLimitPolicy> next = new HashMap<>(current);
            next.remove(planId);
            return Map.copyOf(next);
        });
    }
}
