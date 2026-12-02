package dev.argus.gateway.enforcement;

import dev.argus.contracts.EnforcementDecision;
import dev.argus.contracts.Topics;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/**
 * Consumes enforcement decisions from Kafka and updates the local cache.
 * Observer pattern: the metering and abuse services publish decisions;
 * this consumer applies them to the gateway's in-memory view.
 */
@Component
public class EnforcementConsumer {

    private static final Logger log = LoggerFactory.getLogger(EnforcementConsumer.class);

    private final EnforcementCache cache;

    public EnforcementConsumer(EnforcementCache cache) {
        this.cache = cache;
    }

    @KafkaListener(topics = Topics.ENFORCEMENT, groupId = "gateway-enforcement")
    public void onDecision(EnforcementDecision decision) {
        log.info("Enforcement decision for key {}: {}", decision.apiKeyId(), decision.action());
        cache.apply(decision);
    }
}
