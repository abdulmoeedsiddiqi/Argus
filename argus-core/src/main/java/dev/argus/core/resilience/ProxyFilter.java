package dev.argus.core.resilience;

import dev.argus.core.model.Route;
import dev.argus.core.model.UpstreamInstance;
import dev.argus.core.model.UpstreamResponse;
import dev.argus.core.pipeline.FilterChain;
import dev.argus.core.pipeline.FilterResult;
import dev.argus.core.pipeline.GatewayFilter;
import dev.argus.core.pipeline.RequestContext;
import dev.argus.core.routing.UpstreamClient;
import java.util.Objects;

/**
 * Last filter of the chain: sends the request to the instance chosen by the routing filter,
 * through the {@link UpstreamClient} port, with the timeout of the matched route, and returns
 * the upstream's response.
 *
 * <p>When a {@link CircuitBreakerRegistry} is provided, each upstream instance gets its own
 * circuit breaker. The breaker is checked before calling the upstream and updated after.
 */
public final class ProxyFilter implements GatewayFilter {

    public static final int FILTER_ORDER = 500;

    private final UpstreamClient client;
    private final CircuitBreakerRegistry breakerRegistry;

    public ProxyFilter(UpstreamClient client, CircuitBreakerRegistry breakerRegistry) {
        this.client = Objects.requireNonNull(client, "client");
        this.breakerRegistry = breakerRegistry;
    }

    public ProxyFilter(UpstreamClient client) {
        this(client, null);
    }

    @Override
    public FilterResult filter(RequestContext context, FilterChain chain) {
        UpstreamInstance target = context.selectedUpstream().orElseThrow(() ->
                new IllegalStateException("no upstream chosen: the routing filter must run first"));
        Route route = context.matchedRoute().orElseThrow(() ->
                new IllegalStateException("no route matched: the routing filter must run first"));

        if (breakerRegistry == null) {
            UpstreamResponse response = client.send(context.request(), target, route.timeout());
            return new FilterResult.Forwarded(response);
        }

        CircuitBreaker breaker = breakerRegistry.forUpstream(target.id());
        breaker.acquirePermission();
        try {
            UpstreamResponse response = client.send(context.request(), target, route.timeout());
            if (response.status() >= 500) {
                breaker.onFailure();
            } else {
                breaker.onSuccess();
            }
            return new FilterResult.Forwarded(response);
        } catch (Exception e) {
            breaker.onFailure();
            throw e;
        }
    }

    @Override
    public int order() {
        return FILTER_ORDER;
    }
}
