package dev.argus.gateway.events;

import dev.argus.contracts.RequestEvent;
import dev.argus.contracts.Topics;
import dev.argus.core.events.EventPublisher;
import dev.argus.core.exception.EventPublishException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.core.KafkaTemplate;

import java.util.Objects;

/**
 * Adapter: publishes request events to the Kafka topic so the metering and abuse
 * detection services can aggregate traffic from all gateway instances.
 */
public final class KafkaEventPublisher implements EventPublisher {

    private static final Logger log = LoggerFactory.getLogger(KafkaEventPublisher.class);

    private final KafkaTemplate<String, RequestEvent> kafka;

    public KafkaEventPublisher(KafkaTemplate<String, RequestEvent> kafka) {
        this.kafka = Objects.requireNonNull(kafka, "kafka");
    }

    @Override
    public void publish(RequestEvent event) {
        try {
            kafka.send(Topics.REQUEST_EVENTS, event.apiKeyId(), event);
        } catch (Exception e) {
            log.warn("Failed to publish event to Kafka: {}", e.getMessage());
            throw new EventPublishException("Kafka publish failed", e);
        }
    }
}
