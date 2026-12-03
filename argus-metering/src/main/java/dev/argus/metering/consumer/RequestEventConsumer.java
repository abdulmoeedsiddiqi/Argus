package dev.argus.metering.consumer;

import dev.argus.contracts.EnforcementDecision;
import dev.argus.contracts.RequestEvent;
import dev.argus.contracts.Topics;
import dev.argus.metering.persistence.UsageLedgerRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;

import java.time.Instant;
import java.time.YearMonth;
import java.time.ZoneOffset;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Consumes request events from all gateway instances, records each one exactly once
 * (idempotent by eventId), and publishes an enforcement decision when a consumer
 * exceeds their monthly quota.
 */
@Component
public class RequestEventConsumer {

    private static final Logger log = LoggerFactory.getLogger(RequestEventConsumer.class);

    private final UsageLedgerRepository ledger;
    private final KafkaTemplate<String, EnforcementDecision> enforcementProducer;
    private final Set<String> alreadyBlocked = ConcurrentHashMap.newKeySet();

    public RequestEventConsumer(UsageLedgerRepository ledger,
                                KafkaTemplate<String, EnforcementDecision> enforcementProducer) {
        this.ledger = ledger;
        this.enforcementProducer = enforcementProducer;
    }

    @KafkaListener(topics = Topics.REQUEST_EVENTS, groupId = "metering")
    public void onRequestEvent(RequestEvent event) {
        boolean isNew = ledger.recordEvent(
                event.eventId(), event.consumerId(), event.routeId(),
                event.method(), event.status(), event.latencyMillis(), event.occurredAt()
        );

        if (!isNew) {
            log.debug("Duplicate event {} ignored", event.eventId());
            return;
        }

        if (event.consumerId() != null) {
            checkQuota(event.consumerId(), event.apiKeyId());
        }
    }

    private void checkQuota(String consumerId, String apiKeyId) {
        YearMonth currentMonth = YearMonth.now(ZoneOffset.UTC);
        long usage = ledger.monthlyUsage(consumerId, currentMonth);
        Optional<Long> quota = ledger.monthlyQuota(consumerId);
        log.debug("Consumer {} monthly usage: {} (quota: {})", consumerId, usage, quota.orElse(null));

        if (apiKeyId != null && quota.isPresent() && usage >= quota.get()
                && alreadyBlocked.add(apiKeyId)) {
            publishQuotaExceeded(apiKeyId, usage, quota.get());
        }
    }

    private void publishQuotaExceeded(String apiKeyId, long usage, long quota) {
        EnforcementDecision decision = new EnforcementDecision(
                apiKeyId, EnforcementDecision.Action.QUOTA_EXCEEDED,
                "monthly quota exceeded (" + usage + "/" + quota + ")",
                "metering", Instant.now(), null);
        enforcementProducer.send(Topics.ENFORCEMENT, apiKeyId, decision);
        log.info("Published QUOTA_EXCEEDED for key {} ({}/{})", apiKeyId, usage, quota);
    }
}
