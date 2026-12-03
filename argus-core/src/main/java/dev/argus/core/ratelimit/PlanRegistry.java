package dev.argus.core.ratelimit;

import dev.argus.core.model.RateLimitPolicy;

import java.util.Optional;

/** Read-only port: the rate-limit policy that a plan grants the consumers on it. */
public interface PlanRegistry {

    /** Empty registry: no plan has a policy, so callers fall back to route or default limits. */
    PlanRegistry EMPTY = planId -> Optional.empty();

    Optional<RateLimitPolicy> policyFor(String planId);
}
