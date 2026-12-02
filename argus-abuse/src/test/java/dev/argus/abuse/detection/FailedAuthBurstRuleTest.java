package dev.argus.abuse.detection;

import dev.argus.contracts.RequestEvent;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class FailedAuthBurstRuleTest {

    private final Instant now = Instant.now();

    @Test
    void notViolatedWithNoEvents() {
        FailedAuthBurstRule rule = new FailedAuthBurstRule(3, Duration.ofMinutes(5));
        assertFalse(rule.isViolated("key-1"));
    }

    @Test
    void violatedAfterThresholdFailures() {
        FailedAuthBurstRule rule = new FailedAuthBurstRule(3, Duration.ofMinutes(5));

        for (int i = 0; i < 3; i++) {
            rule.accept(authFailure("key-1", now.plusSeconds(i)));
        }

        assertTrue(rule.isViolated("key-1"));
    }

    @Test
    void notViolatedBelowThreshold() {
        FailedAuthBurstRule rule = new FailedAuthBurstRule(3, Duration.ofMinutes(5));

        rule.accept(authFailure("key-1", now));
        rule.accept(authFailure("key-1", now.plusSeconds(1)));

        assertFalse(rule.isViolated("key-1"));
    }

    @Test
    void ignoresNonAuthFailures() {
        FailedAuthBurstRule rule = new FailedAuthBurstRule(3, Duration.ofMinutes(5));

        for (int i = 0; i < 5; i++) {
            rule.accept(successEvent("key-1", now.plusSeconds(i)));
        }

        assertFalse(rule.isViolated("key-1"));
    }

    @Test
    void resetClearsState() {
        FailedAuthBurstRule rule = new FailedAuthBurstRule(3, Duration.ofMinutes(5));

        for (int i = 0; i < 3; i++) {
            rule.accept(authFailure("key-1", now.plusSeconds(i)));
        }
        assertTrue(rule.isViolated("key-1"));

        rule.reset("key-1");
        assertFalse(rule.isViolated("key-1"));
    }

    @Test
    void isolatesDifferentKeys() {
        FailedAuthBurstRule rule = new FailedAuthBurstRule(3, Duration.ofMinutes(5));

        for (int i = 0; i < 3; i++) {
            rule.accept(authFailure("key-1", now.plusSeconds(i)));
        }

        assertTrue(rule.isViolated("key-1"));
        assertFalse(rule.isViolated("key-2"));
    }

    @Test
    void nameIsCorrect() {
        FailedAuthBurstRule rule = new FailedAuthBurstRule(3, Duration.ofMinutes(5));
        assertEquals("failed-auth-burst", rule.name());
    }

    private RequestEvent authFailure(String apiKeyId, Instant at) {
        return new RequestEvent(UUID.randomUUID(), 1, "gw-1", "req-1",
                apiKeyId, null, "r1", "GET", 401, "AUTHENTICATION_FAILED", 5, at);
    }

    private RequestEvent successEvent(String apiKeyId, Instant at) {
        return new RequestEvent(UUID.randomUUID(), 1, "gw-1", "req-1",
                apiKeyId, "consumer-1", "r1", "GET", 200, null, 10, at);
    }
}
