package dev.argus.gateway.config;

import dev.argus.contracts.RequestEvent;
import dev.argus.core.events.EventPublisher;
import dev.argus.core.pipeline.GatewayFilter;
import dev.argus.core.pipeline.RequestEventFilter;
import dev.argus.core.time.TimeSource;
import dev.argus.gateway.events.KafkaEventPublisher;
import dev.argus.gateway.events.SpillingEventPublisher;
import java.util.HashMap;
import java.util.Map;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.common.serialization.StringSerializer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.kafka.core.DefaultKafkaProducerFactory;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.kafka.support.serializer.JsonSerializer;

/**
 * Wires the request-event path: every request is published to Kafka so the metering and abuse
 * detection services can see traffic from all gateway instances. Active only when the gateway
 * reads its configuration from Kafka ({@code argus.config.source=kafka}); in static mode (used by
 * the unit/integration tests) no broker is present and these beans stay out of the context, so the
 * {@link RequestEventFilter} is simply absent from the chain.
 */
@Configuration
@ConditionalOnProperty(name = "argus.config.source", havingValue = "kafka")
public class EventPublisherConfiguration {

    @Bean
    KafkaTemplate<String, RequestEvent> requestEventKafkaTemplate(
            @Value("${spring.kafka.bootstrap-servers:localhost:9092}") String bootstrapServers) {
        Map<String, Object> props = new HashMap<>();
        props.put(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrapServers);
        props.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class);
        props.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, JsonSerializer.class);
        return new KafkaTemplate<>(new DefaultKafkaProducerFactory<>(props));
    }

    @Bean
    EventPublisher eventPublisher(KafkaTemplate<String, RequestEvent> requestEventKafkaTemplate) {
        return new SpillingEventPublisher(new KafkaEventPublisher(requestEventKafkaTemplate));
    }

    @Bean
    GatewayFilter requestEventFilter(
            EventPublisher eventPublisher,
            TimeSource timeSource,
            @Value("${argus.config.instance-id:gateway}") String instanceId) {
        return new RequestEventFilter(eventPublisher, timeSource, instanceId);
    }
}
