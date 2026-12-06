package dev.argus.core.ratelimit;

import dev.argus.core.exception.RateLimitExceededException;
import dev.argus.core.exception.RateLimiterUnavailableException;
import dev.argus.core.model.RateLimitAlgorithm;
import dev.argus.core.model.RateLimitPolicy;
import dev.argus.core.model.Route;
import dev.argus.core.pipeline.FilterChain;
import dev.argus.core.pipeline.FilterResult;
import dev.argus.core.pipeline.GatewayFilter;
import dev.argus.core.pipeline.RequestContext;
import dev.argus.core.routing.RouteRegistry;

import java.util.Objects;
import java.util.Optional;

/**
 * Enforces per-consumer, per-route rate limits (FR-08, FR-17). Runs after authentication (which
 * establishes the principal) and before routing (which picks the upstream).
 *
 * <p>The limit comes from the caller's plan, else from the route, else from the default. The
 * route is looked up here (read-only) so that each route has its own bucket and can choose its
 * algorithm; the routing filter still does the real routing afterwards.
 */
public final class RateLimitFilter implements GatewayFilter {

    public static final int FILTER_ORDER = 300;

    static final String LIMIT_HEADER = "X-RateLimit-Limit";
    static final String REMAINING_HEADER = "X-RateLimit-Remaining";

    private final RateLimiterFactory limiters;
    private final PlanRegistry plans;
    private final RouteRegistry routes;
    private final RateLimitPolicy defaultPolicy;

    public RateLimitFilter(RateLimiter limiter, RateLimitPolicy defaultPolicy) {
        this(limiter, PlanRegistry.EMPTY, defaultPolicy);
    }

    public RateLimitFilter(RateLimiter limiter, PlanRegistry plans, RateLimitPolicy defaultPolicy) {
        this(RateLimiterFactory.single(limiter), plans, null, defaultPolicy);
    }

    /** {@code routes} may be null; then only a route already in the context is used. */
    public RateLimitFilter(RateLimiterFactory limiters, PlanRegistry plans, RouteRegistry routes,
                           RateLimitPolicy defaultPolicy) {
        this.limiters = Objects.requireNonNull(limiters, "limiters");
        this.plans = Objects.requireNonNull(plans, "plans");
        this.routes = routes;
        this.defaultPolicy = Objects.requireNonNull(defaultPolicy, "defaultPolicy");
    }

    @Override
    public FilterResult filter(RequestContext context, FilterChain chain) {
        String consumerId = context.authenticatedPrincipal()
                .map(p -> p.consumerId())
                .orElse("anonymous");
        String planId = context.authenticatedPrincipal()
                .map(p -> p.planId())
                .orElse(null);

        Route route = findRoute(context);
        String routeId = route != null ? route.id() : "unknown";
        RateLimitPolicy policy = resolvePolicy(planId, route);
        RateLimitAlgorithm algorithm = route != null ? route.rateLimitAlgorithm() : RateLimitAlgorithm.TOKEN_BUCKET;
        RateLimitKey key = new RateLimitKey(consumerId, routeId);

        RateLimitDecision decision;
        try {
            decision = limiters.limiterFor(algorithm).tryAcquire(key, policy);
        } catch (RateLimiterUnavailableException e) {
            // Only reached without a fallback limiter: availability wins over limiting.
            return chain.proceed(context);
        }

        if (!decision.allowed()) {
            throw new RateLimitExceededException(
                    "rate limit of " + policy.capacity() + " requests per "
                            + policy.refillPeriod().toSeconds() + "s exceeded",
                    decision.retryAfter(), policy.capacity());
        }

        FilterResult result = chain.proceed(context);
        if (result instanceof FilterResult.Forwarded forwarded) {
            return new FilterResult.Forwarded(forwarded.response()
                    .withHeader(LIMIT_HEADER, String.valueOf(policy.capacity()))
                    .withHeader(REMAINING_HEADER, String.valueOf(Math.max(0, decision.remaining()))));
        }
        return result;
    }

    private Route findRoute(RequestContext context) {
        if (context.matchedRoute().isPresent()) {
            return context.matchedRoute().get();
        }
        return routes == null ? null : routes.match(context.request()).orElse(null);
    }

    private RateLimitPolicy resolvePolicy(String planId, Route route) {
        Optional<RateLimitPolicy> fromPlan = plans.policyFor(planId);
        if (fromPlan.isPresent()) {
            return fromPlan.get();
        }
        if (route != null && route.rateLimit() != null) {
            return route.rateLimit();
        }
        return defaultPolicy;
    }

    @Override
    public int order() {
        return FILTER_ORDER;
    }
}
