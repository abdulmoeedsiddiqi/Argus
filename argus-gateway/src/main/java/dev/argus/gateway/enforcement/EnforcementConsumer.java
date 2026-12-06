package dev.argus.gateway.enforcement;

import dev.argus.contracts.EnforcementDecision;
import dev.argus.contracts.Topics;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

/**
 * Consumes enforcement decisions from Kafka and updates the local cache.
 * Observer pattern: the metering and abuse services publish decisions;
 * this consumer applies them to the gateway's in-memory view.
 */
@Component
@ConditionalOnProperty(name = "argus.config.source", havingValue = "kafka")
public class EnforcementConsumer {

    private static final Logger log = LoggerFactory.getLogger(EnforcementConsumer.class);

    private final EnforcementCache cache;

    public EnforcementConsumer(EnforcementCache cache) {
        this.cache = cache;
    }

    // The enforcement topic is compacted and keyed by API key: it holds the current block state
    // for every key. Every gateway instance must therefore read the WHOLE topic, exactly like
    // ConfigTopicConsumer does for configuration. A single shared consumer group would let Kafka
    // hand the one partition to just ONE instance; the other two would never see a block. Giving
    // each process its own group (fresh UUID per boot) makes every instance replay the complete
    // topic from the beginning on startup and then tail it, so all three enforce consistently.
    @KafkaListener(
            topics = Topics.ENFORCEMENT,
            groupId = "gateway-enforcement-#{T(java.util.UUID).randomUUID()}")
    public void onDecision(EnforcementDecision decision) {
        log.info("Enforcement decision for key {}: {}", decision.apiKeyId(), decision.action());
        cache.apply(decision);
    }
}
