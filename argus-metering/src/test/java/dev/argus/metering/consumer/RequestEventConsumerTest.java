package dev.argus.metering.consumer;

import dev.argus.contracts.EnforcementDecision;
import dev.argus.contracts.RequestEvent;
import dev.argus.metering.persistence.UsageLedgerRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.kafka.core.KafkaTemplate;

import dev.argus.contracts.Topics;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class RequestEventConsumerTest {

    @Mock
    private UsageLedgerRepository ledger;

    @Mock
    private KafkaTemplate<String, EnforcementDecision> enforcementProducer;

    @InjectMocks
    private RequestEventConsumer consumer;

    @Test
    void recordsNewEvent() {
        RequestEvent event = requestEvent("consumer-1", "key-1");
        when(ledger.recordEvent(any(), any(), any(), any(), anyInt(), anyLong(), any()))
                .thenReturn(true);
        when(ledger.monthlyUsage(any(), any())).thenReturn(5L);

        consumer.onRequestEvent(event);

        verify(ledger).recordEvent(
                eq(event.eventId()), eq("consumer-1"), eq("r1"),
                eq("GET"), eq(200), eq(10L), eq(event.occurredAt()));
    }

    @Test
    void ignoresDuplicateEvent() {
        RequestEvent event = requestEvent("consumer-1", "key-1");
        when(ledger.recordEvent(any(), any(), any(), any(), anyInt(), anyLong(), any()))
                .thenReturn(false);

        consumer.onRequestEvent(event);

        verify(ledger, never()).monthlyUsage(any(), any());
    }

    @Test
    void skipsQuotaCheckForAnonymousRequests() {
        RequestEvent event = new RequestEvent(UUID.randomUUID(), 1, "gw-1", "req-1",
                null, null, "r1", "GET", 200, null, 10, Instant.now());
        when(ledger.recordEvent(any(), any(), any(), any(), anyInt(), anyLong(), any()))
                .thenReturn(true);

        consumer.onRequestEvent(event);

        verify(ledger, never()).monthlyUsage(any(), any());
    }

    @Test
    void publishesQuotaExceededWhenUsageReachesQuota() {
        RequestEvent event = requestEvent("consumer-1", "key-1");
        when(ledger.recordEvent(any(), any(), any(), any(), anyInt(), anyLong(), any()))
                .thenReturn(true);
        when(ledger.monthlyUsage(any(), any())).thenReturn(100L);
        when(ledger.monthlyQuota("consumer-1")).thenReturn(Optional.of(100L));

        consumer.onRequestEvent(event);

        ArgumentCaptor<EnforcementDecision> sent = ArgumentCaptor.forClass(EnforcementDecision.class);
        verify(enforcementProducer).send(eq(Topics.ENFORCEMENT), eq("key-1"), sent.capture());
        assertThat(sent.getValue().action()).isEqualTo(EnforcementDecision.Action.QUOTA_EXCEEDED);
        assertThat(sent.getValue().apiKeyId()).isEqualTo("key-1");
    }

    @Test
    void doesNotPublishWhenUnderQuota() {
        RequestEvent event = requestEvent("consumer-1", "key-1");
        when(ledger.recordEvent(any(), any(), any(), any(), anyInt(), anyLong(), any()))
                .thenReturn(true);
        when(ledger.monthlyUsage(any(), any())).thenReturn(50L);
        when(ledger.monthlyQuota("consumer-1")).thenReturn(Optional.of(100L));

        consumer.onRequestEvent(event);

        verify(enforcementProducer, never()).send(any(), any(), any());
    }

    @Test
    void blocksEachKeyAtMostOnce() {
        RequestEvent event = requestEvent("consumer-1", "key-1");
        when(ledger.recordEvent(any(), any(), any(), any(), anyInt(), anyLong(), any()))
                .thenReturn(true);
        when(ledger.monthlyUsage(any(), any())).thenReturn(150L);
        when(ledger.monthlyQuota("consumer-1")).thenReturn(Optional.of(100L));

        consumer.onRequestEvent(event);
        consumer.onRequestEvent(requestEvent("consumer-1", "key-1"));

        verify(enforcementProducer, times(1)).send(any(), any(), any());
    }

    private RequestEvent requestEvent(String consumerId, String apiKeyId) {
        return new RequestEvent(UUID.randomUUID(), 1, "gw-1", "req-1",
                apiKeyId, consumerId, "r1", "GET", 200, null, 10, Instant.now());
    }
}
