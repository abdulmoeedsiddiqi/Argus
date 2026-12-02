package dev.argus.gateway.enforcement;

import dev.argus.contracts.EnforcementDecision;
import dev.argus.core.events.EnforcementView;

import java.time.Instant;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory cache of enforcement decisions consumed from the {@code gateway.enforcement}
 * Kafka topic. The gateway reads this cache on every request (via EnforcementFilter)
 * to block abusive or over-quota consumers without calling the metering service.
 */
public final class EnforcementCache implements EnforcementView {

    private final ConcurrentHashMap<String, EnforcementDecision> decisions = new ConcurrentHashMap<>();

    public void apply(EnforcementDecision decision) {
        if (decision.action() == EnforcementDecision.Action.CLEAR) {
            decisions.remove(decision.apiKeyId());
        } else {
            decisions.put(decision.apiKeyId(), decision);
        }
    }

    @Override
    public Optional<String> blockReason(String apiKeyId) {
        EnforcementDecision decision = decisions.get(apiKeyId);
        if (decision == null) {
            return Optional.empty();
        }
        if (decision.expiresAt() != null && decision.expiresAt().isBefore(Instant.now())) {
            decisions.remove(apiKeyId);
            return Optional.empty();
        }
        return Optional.of(decision.reason() != null ? decision.reason() : decision.action().name());
    }
}
