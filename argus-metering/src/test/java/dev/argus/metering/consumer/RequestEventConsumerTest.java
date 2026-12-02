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

import java.time.Instant;
import java.util.UUID;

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

    private RequestEvent requestEvent(String consumerId, String apiKeyId) {
        return new RequestEvent(UUID.randomUUID(), 1, "gw-1", "req-1",
                apiKeyId, consumerId, "r1", "GET", 200, null, 10, Instant.now());
    }
}
