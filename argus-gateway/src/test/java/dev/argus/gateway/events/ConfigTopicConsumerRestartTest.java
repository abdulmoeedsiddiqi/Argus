package dev.argus.gateway.events;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import dev.argus.core.events.ConfigurationListener;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Supplier;
import org.apache.kafka.clients.consumer.Consumer;
import org.apache.kafka.clients.consumer.ConsumerRecords;
import org.apache.kafka.common.Node;
import org.apache.kafka.common.PartitionInfo;
import org.apache.kafka.common.TopicPartition;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * D-08 (SE431 M2 inspection): a failure in the configuration consumer must not leave the instance
 * serving on frozen configuration. On an unexpected error it closes the readiness gate and
 * reconnects, instead of logging once and letting the background thread die with the gate open.
 *
 * <p>This is a pure unit test: a fake Kafka consumer drives the failure, so no broker is needed.
 */
class ConfigTopicConsumerRestartTest {

    private static final Duration TIMEOUT = Duration.ofSeconds(10);
    private final String topic = "config-" + UUID.randomUUID();
    private final ReadinessGate gate = ReadinessGate.closed();
    private final ConfigurationListener noop = change -> { };
    private ConfigTopicConsumer consumer;

    @AfterEach
    void stopConsumer() {
        if (consumer != null) {
            consumer.stop();
        }
    }

    @Test
    @DisplayName("D-08: when the poll loop fails, the gate is closed and the consumer reconnects")
    void failureClosesTheGateAndRestarts() {
        AtomicInteger creations = new AtomicInteger();

        Supplier<Consumer<String, String>> factory = () -> {
            int n = creations.incrementAndGet();
            return n == 1 ? firstConsumerThatOpensThenFails() : consumerThatNeverBecomesReady();
        };

        consumer = new ConfigTopicConsumer(
                topic, List.of(noop), new ConfigChangeReader(), gate, Duration.ofMillis(10), factory);
        consumer.start();

        // The first consumer replays an empty topic (gate opens), then its next poll throws.
        // The fix must then close the gate and create a second consumer (reconnect).
        long deadline = System.currentTimeMillis() + TIMEOUT.toMillis();
        while (creations.get() < 2 && System.currentTimeMillis() < deadline) {
            sleep(25);
        }
        assertThat(creations.get())
                .as("the consumer reconnected (created a new Kafka consumer) after the failure")
                .isGreaterThanOrEqualTo(2);
        assertThat(gate.isOpen())
                .as("readiness gate is closed again while the consumer is down")
                .isFalse();
    }

    private static void sleep(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    /** Replays an empty topic (so the gate opens), then throws on the following poll. */
    @SuppressWarnings("unchecked")
    private Consumer<String, String> firstConsumerThatOpensThenFails() {
        Consumer<String, String> c = mock(Consumer.class);
        TopicPartition tp = new TopicPartition(topic, 0);
        when(c.partitionsFor(anyString(), any()))
                .thenReturn(List.of(new PartitionInfo(topic, 0, Node.noNode(), new Node[0], new Node[0])));
        when(c.endOffsets(anyCollection())).thenReturn(Map.of(tp, 0L));
        when(c.position(any())).thenReturn(0L);
        AtomicInteger polls = new AtomicInteger();
        when(c.poll(any(Duration.class))).thenAnswer(invocation -> {
            if (polls.getAndIncrement() == 0) {
                return ConsumerRecords.empty();   // empty replay -> the gate opens
            }
            throw new RuntimeException("broker dropped the connection");
        });
        return c;
    }

    /** A replacement consumer whose topic never appears, so it stays in waitForTopic (gate closed). */
    @SuppressWarnings("unchecked")
    private Consumer<String, String> consumerThatNeverBecomesReady() {
        Consumer<String, String> c = mock(Consumer.class);
        when(c.partitionsFor(anyString(), any())).thenReturn(null);
        return c;
    }
}
