package dev.argus.core.ratelimit;

import dev.argus.core.exception.RateLimitExceededException;
import dev.argus.core.exception.RateLimiterUnavailableException;
import dev.argus.core.model.Principal;
import dev.argus.core.model.RateLimitPolicy;
import dev.argus.core.model.Route;
import dev.argus.core.pipeline.FilterChain;
import dev.argus.core.pipeline.FilterResult;
import dev.argus.core.pipeline.PipelineFixtures;
import dev.argus.core.pipeline.RequestContext;
import org.junit.jupiter.api.Test;

import java.time.Duration;

import static org.junit.jupiter.api.Assertions.*;

class RateLimitFilterTest {

    private final FilterResult terminalResult = PipelineFixtures.forwarded("ok");
    private final FilterChain terminal = ctx -> terminalResult;
    private final RateLimitPolicy defaultPolicy = new RateLimitPolicy(10, Duration.ofMinutes(1));

    @Test
    void allowsRequestWhenUnderLimit() {
        RateLimiter limiter = (key, policy) -> new RateLimitDecision(true, 9, Duration.ZERO);
        RateLimitFilter filter = new RateLimitFilter(limiter, defaultPolicy);

        RequestContext ctx = PipelineFixtures.getOrder42()
                .withPrincipal(new Principal("consumer-1", "key-1", "plan-free"))
                .withRoute(route("r1"));

        FilterResult result = filter.filter(ctx, terminal);
        assertSame(terminalResult, result);
    }

    @Test
    void rejectsRequestWhenOverLimit() {
        RateLimiter limiter = (key, policy) -> new RateLimitDecision(false, 0, Duration.ofSeconds(30));
        RateLimitFilter filter = new RateLimitFilter(limiter, defaultPolicy);

        RequestContext ctx = PipelineFixtures.getOrder42()
                .withPrincipal(new Principal("consumer-1", "key-1", "plan-free"))
                .withRoute(route("r1"));

        assertThrows(RateLimitExceededException.class, () -> filter.filter(ctx, terminal));
    }

    @Test
    void proceedsOnLimiterUnavailable() {
        RateLimiter limiter = (key, policy) -> {
            throw new RateLimiterUnavailableException("Redis down", null);
        };
        RateLimitFilter filter = new RateLimitFilter(limiter, defaultPolicy);

        RequestContext ctx = PipelineFixtures.getOrder42()
                .withPrincipal(new Principal("consumer-1", "key-1", "plan-free"))
                .withRoute(route("r1"));

        FilterResult result = filter.filter(ctx, terminal);
        assertSame(terminalResult, result);
    }

    @Test
    void usesAnonymousWhenNoPrincipal() {
        String[] capturedConsumerId = new String[1];
        RateLimiter limiter = (key, policy) -> {
            capturedConsumerId[0] = key.consumerId();
            return new RateLimitDecision(true, 9, Duration.ZERO);
        };
        RateLimitFilter filter = new RateLimitFilter(limiter, defaultPolicy);

        filter.filter(PipelineFixtures.getOrder42(), terminal);
        assertEquals("anonymous", capturedConsumerId[0]);
    }

    private Route route(String id) {
        return Route.builder().id(id).pathPrefix("/test").service("backend").build();
    }
}
