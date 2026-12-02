package dev.argus.gateway.enforcement;

import dev.argus.contracts.EnforcementDecision;
import org.junit.jupiter.api.Test;

import java.time.Instant;

import static org.junit.jupiter.api.Assertions.*;

class EnforcementCacheTest {

    @Test
    void emptyByDefault() {
        EnforcementCache cache = new EnforcementCache();
        assertTrue(cache.blockReason("key-1").isEmpty());
    }

    @Test
    void blocksAfterBlockDecision() {
        EnforcementCache cache = new EnforcementCache();
        cache.apply(new EnforcementDecision(
                "key-1", EnforcementDecision.Action.BLOCK, "abuse detected",
                "abuse-service", Instant.now(), null));

        assertTrue(cache.blockReason("key-1").isPresent());
        assertEquals("abuse detected", cache.blockReason("key-1").get());
    }

    @Test
    void clearsAfterClearDecision() {
        EnforcementCache cache = new EnforcementCache();
        cache.apply(new EnforcementDecision(
                "key-1", EnforcementDecision.Action.BLOCK, "abuse",
                "abuse-service", Instant.now(), null));
        cache.apply(new EnforcementDecision(
                "key-1", EnforcementDecision.Action.CLEAR, null,
                "admin", Instant.now(), null));

        assertTrue(cache.blockReason("key-1").isEmpty());
    }

    @Test
    void expiredDecisionIsIgnored() {
        EnforcementCache cache = new EnforcementCache();
        cache.apply(new EnforcementDecision(
                "key-1", EnforcementDecision.Action.QUOTA_EXCEEDED, "over quota",
                "metering", Instant.now(), Instant.now().minusSeconds(60)));

        assertTrue(cache.blockReason("key-1").isEmpty());
    }

    @Test
    void quotaExceededBlocks() {
        EnforcementCache cache = new EnforcementCache();
        cache.apply(new EnforcementDecision(
                "key-1", EnforcementDecision.Action.QUOTA_EXCEEDED, "monthly limit reached",
                "metering", Instant.now(), Instant.now().plusSeconds(3600)));

        assertTrue(cache.blockReason("key-1").isPresent());
        assertEquals("monthly limit reached", cache.blockReason("key-1").get());
    }
}
