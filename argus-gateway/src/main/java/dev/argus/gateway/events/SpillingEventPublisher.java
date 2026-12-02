package dev.argus.gateway.events;

import dev.argus.contracts.RequestEvent;
import dev.argus.core.events.EventPublisher;
import dev.argus.core.exception.EventPublishException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.util.Objects;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Decorator: when the wrapped publisher fails, events are spilled to an in-memory queue
 * and replayed on the next successful publish. This avoids losing events when Kafka
 * has a brief outage.
 */
public final class SpillingEventPublisher implements EventPublisher {

    private static final Logger log = LoggerFactory.getLogger(SpillingEventPublisher.class);
    private static final int MAX_SPILL_SIZE = 10_000;

    private final EventPublisher delegate;
    private final Queue<RequestEvent> spillQueue = new ConcurrentLinkedQueue<>();
    private final AtomicInteger spillCount = new AtomicInteger(0);

    public SpillingEventPublisher(EventPublisher delegate) {
        this.delegate = Objects.requireNonNull(delegate, "delegate");
    }

    @Override
    public void publish(RequestEvent event) {
        try {
            delegate.publish(event);
            replaySpilled();
        } catch (EventPublishException e) {
            spill(event);
        }
    }

    private void spill(RequestEvent event) {
        if (spillCount.get() < MAX_SPILL_SIZE) {
            spillQueue.add(event);
            spillCount.incrementAndGet();
            log.debug("Event spilled to memory queue (size={})", spillCount.get());
        } else {
            log.warn("Spill queue full ({}), dropping event {}", MAX_SPILL_SIZE, event.eventId());
        }
    }

    private void replaySpilled() {
        RequestEvent spilled;
        while ((spilled = spillQueue.poll()) != null) {
            spillCount.decrementAndGet();
            try {
                delegate.publish(spilled);
            } catch (EventPublishException e) {
                spillQueue.add(spilled);
                spillCount.incrementAndGet();
                break;
            }
        }
    }

    public int spillQueueSize() {
        return spillCount.get();
    }
}
