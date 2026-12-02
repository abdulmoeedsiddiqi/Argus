package dev.argus.core.ratelimit;

import dev.argus.core.exception.RateLimitExceededException;
import dev.argus.core.exception.RateLimiterUnavailableException;
import dev.argus.core.model.RateLimitPolicy;
import dev.argus.core.model.Route;
import dev.argus.core.pipeline.FilterChain;
import dev.argus.core.pipeline.FilterResult;
import dev.argus.core.pipeline.GatewayFilter;
import dev.argus.core.pipeline.RequestContext;

import java.time.Duration;
import java.util.Objects;

/**
 * Enforces per-consumer rate limits on the matched route. Runs after authentication
 * (which establishes the principal) and before routing (which picks the upstream).
 */
public final class RateLimitFilter implements GatewayFilter {

    public static final int ORDER = 300;

    private final RateLimiter limiter;
    private final RateLimitPolicy defaultPolicy;

    public RateLimitFilter(RateLimiter limiter, RateLimitPolicy defaultPolicy) {
        this.limiter = Objects.requireNonNull(limiter, "limiter");
        this.defaultPolicy = Objects.requireNonNull(defaultPolicy, "defaultPolicy");
    }

    @Override
    public FilterResult filter(RequestContext context, FilterChain chain) {
        String consumerId = context.authenticatedPrincipal()
                .map(p -> p.consumerId())
                .orElse("anonymous");

        Route route = context.matchedRoute().orElse(null);
        String routeId = route != null ? route.id() : "unknown";
        RateLimitPolicy policy = resolvePolicy(route);
        RateLimitKey key = new RateLimitKey(consumerId, routeId);

        RateLimitDecision decision;
        try {
            decision = limiter.tryAcquire(key, policy);
        } catch (RateLimiterUnavailableException e) {
            return chain.proceed(context);
        }

        if (!decision.allowed()) {
            throw new RateLimitExceededException("Rate limit exceeded");
        }

        return chain.proceed(context);
    }

    private RateLimitPolicy resolvePolicy(Route route) {
        if (route != null && route.rateLimit() != null) {
            return route.rateLimit();
        }
        return defaultPolicy;
    }

    @Override
    public int order() {
        return ORDER;
    }
}
