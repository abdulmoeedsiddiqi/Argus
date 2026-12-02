package dev.argus.core.pipeline;

import dev.argus.core.events.EnforcementView;
import dev.argus.core.exception.AccessBlockedException;
import dev.argus.core.model.Principal;
import org.junit.jupiter.api.Test;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

class EnforcementFilterTest {

    private final FilterResult terminalResult = PipelineFixtures.forwarded("ok");
    private final FilterChain terminal = ctx -> terminalResult;

    @Test
    void allowsRequestWhenNoBlockReason() {
        EnforcementView view = apiKeyId -> Optional.empty();
        EnforcementFilter filter = new EnforcementFilter(view);

        RequestContext ctx = PipelineFixtures.getOrder42()
                .withPrincipal(new Principal("consumer-1", "key-1", "plan-free"));

        FilterResult result = filter.filter(ctx, terminal);
        assertSame(terminalResult, result);
    }

    @Test
    void blocksRequestWhenReasonPresent() {
        EnforcementView view = apiKeyId -> Optional.of("quota exceeded");
        EnforcementFilter filter = new EnforcementFilter(view);

        RequestContext ctx = PipelineFixtures.getOrder42()
                .withPrincipal(new Principal("consumer-1", "key-1", "plan-free"));

        AccessBlockedException ex = assertThrows(AccessBlockedException.class,
                () -> filter.filter(ctx, terminal));
        assertTrue(ex.getMessage().contains("quota exceeded"));
    }

    @Test
    void skipsCheckWhenNoPrincipal() {
        EnforcementView view = apiKeyId -> {
            fail("should not be called for anonymous requests");
            return Optional.empty();
        };
        EnforcementFilter filter = new EnforcementFilter(view);

        FilterResult result = filter.filter(PipelineFixtures.getOrder42(), terminal);
        assertSame(terminalResult, result);
    }

    @Test
    void orderIs200() {
        EnforcementFilter filter = new EnforcementFilter(k -> Optional.empty());
        assertEquals(200, filter.order());
    }
}
