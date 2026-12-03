package dev.argus.gateway.ratelimit;

import dev.argus.contracts.ConfigChange;
import dev.argus.contracts.ConfigChange.EntityType;
import dev.argus.contracts.PlanConfig;
import dev.argus.core.events.ConfigurationListener;
import dev.argus.core.model.RateLimitPolicy;
import dev.argus.core.ratelimit.InMemoryPlanRegistry;
import dev.argus.gateway.events.ConfigChangeReader;

import java.time.Duration;
import java.util.Objects;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Observer (FR-12 / M3): applies PLAN changes from the configuration topic to the plan registry,
 * so a rate limit edited in the Admin console takes effect on every gateway instance. The
 * rate-limit filter reads the policy a plan grants when it checks a request.
 */
public final class PlanConfigApplier implements ConfigurationListener {

    private static final Logger LOG = LoggerFactory.getLogger(PlanConfigApplier.class);

    private final InMemoryPlanRegistry plans;
    private final ConfigChangeReader reader = new ConfigChangeReader();

    public PlanConfigApplier(InMemoryPlanRegistry plans) {
        this.plans = Objects.requireNonNull(plans, "plans");
    }

    @Override
    public void onChange(ConfigChange change) {
        if (change.entityType() != EntityType.PLAN) {
            return;
        }
        try {
            if (change.isDeletion()) {
                plans.remove(change.entityId());
                return;
            }
            PlanConfig config = reader.payload(change, PlanConfig.class);
            plans.put(config.id(), toPolicy(config));
        } catch (RuntimeException invalid) {
            // A bad record must not stop the gateway: keep the known plans and say so.
            LOG.warn("ignored configuration change {}: {}", change.key(), invalid.getMessage());
        }
    }

    private static RateLimitPolicy toPolicy(PlanConfig config) {
        return new RateLimitPolicy(config.rateCapacity(), Duration.ofMillis(config.ratePeriodMs()));
    }
}
