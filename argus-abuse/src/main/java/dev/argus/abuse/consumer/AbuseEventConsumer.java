package dev.argus.abuse.consumer;

import dev.argus.abuse.detection.DetectionRule;
import dev.argus.contracts.EnforcementDecision;
import dev.argus.contracts.RequestEvent;
import dev.argus.contracts.Topics;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Consumes request events from all gateway instances and runs each event through
 * the configured detection rules. When a rule is violated, publishes a block decision
 * to the enforcement topic so every gateway instance blocks the offending key.
 */
@Component
public class AbuseEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(AbuseEventConsumer.class);

    private final List<DetectionRule> rules;
    private final KafkaTemplate<String, EnforcementDecision> enforcementProducer;
    private final Set<String> alreadyBlocked = ConcurrentHashMap.newKeySet();

    public AbuseEventConsumer(List<DetectionRule> rules,
                              KafkaTemplate<String, EnforcementDecision> enforcementProducer) {
        this.rules = rules;
        this.enforcementProducer = enforcementProducer;
    }

    @KafkaListener(topics = Topics.REQUEST_EVENTS, groupId = "abuse-detection")
    public void onRequestEvent(RequestEvent event) {
        for (DetectionRule rule : rules) {
            rule.accept(event);

            String keyId = event.apiKeyId();
            if (keyId != null && !alreadyBlocked.contains(keyId) && rule.isViolated(keyId)) {
                log.warn("Abuse detected by rule '{}' for key {}", rule.name(), keyId);
                publishBlock(keyId, rule.name());
                alreadyBlocked.add(keyId);
            }
        }
    }

    private void publishBlock(String apiKeyId, String reason) {
        EnforcementDecision decision = new EnforcementDecision(
                apiKeyId, EnforcementDecision.Action.BLOCK, reason,
                "abuse-detection", Instant.now(), null
        );
        enforcementProducer.send(Topics.ENFORCEMENT, apiKeyId, decision);
        log.info("Published BLOCK decision for key {} (reason: {})", apiKeyId, reason);
    }
}
