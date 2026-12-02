package dev.argus.abuse.detection;

import dev.argus.contracts.RequestEvent;

import java.time.Duration;
import java.time.Instant;
import java.util.Queue;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentLinkedQueue;

/**
 * Detects a burst of failed authentication attempts from a single API key
 * across all gateway instances. If the count exceeds the threshold within
 * the time window, the key should be blocked.
 */
public final class FailedAuthBurstRule implements DetectionRule {

    private final int threshold;
    private final Duration window;
    private final ConcurrentHashMap<String, Queue<Instant>> failures = new ConcurrentHashMap<>();

    public FailedAuthBurstRule(int threshold, Duration window) {
        this.threshold = threshold;
        this.window = window;
    }

    @Override
    public String name() {
        return "failed-auth-burst";
    }

    @Override
    public void accept(RequestEvent event) {
        if (!event.isAuthenticationFailure()) return;
        String key = event.apiKeyId() != null ? event.apiKeyId() : "unknown";
        failures.computeIfAbsent(key, k -> new ConcurrentLinkedQueue<>()).add(event.occurredAt());
    }

    @Override
    public boolean isViolated(String apiKeyId) {
        Queue<Instant> queue = failures.get(apiKeyId);
        if (queue == null) return false;
        Instant cutoff = Instant.now().minus(window);
        queue.removeIf(t -> t.isBefore(cutoff));
        return queue.size() >= threshold;
    }

    @Override
    public void reset(String apiKeyId) {
        failures.remove(apiKeyId);
    }
}
