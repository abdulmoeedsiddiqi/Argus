package dev.argus.core.pipeline;

import dev.argus.core.model.IncomingRequest;
import dev.argus.core.model.Principal;
import dev.argus.core.model.Route;
import dev.argus.core.model.UpstreamInstance;
import java.util.Objects;
import java.util.Optional;

/**
 * Per-request state that flows through the filter chain.
 * Filters never mutate a context; they derive a new one with the "with" methods,
 * so a context can never be observed half-updated.
 *
 * <p>{@code upstream} is the instance chosen by the routing filter; the proxy filter sends the
 * request to it. {@code trace} is shared by all contexts of one request and remembers what the
 * "with" methods added, for the recording filter.
 */
public record RequestContext(
        IncomingRequest request, Principal principal, Route route, UpstreamInstance upstream,
        RequestTrace trace) {

    public RequestContext {
        Objects.requireNonNull(request, "request");
        Objects.requireNonNull(trace, "trace");
    }

    public static RequestContext of(IncomingRequest request) {
        return new RequestContext(request, null, null, null, new RequestTrace());
    }

    public RequestContext withPrincipal(Principal newPrincipal) {
        trace.record(Objects.requireNonNull(newPrincipal));
        return new RequestContext(request, newPrincipal, route, upstream, trace);
    }

    public RequestContext withRoute(Route newRoute) {
        trace.record(Objects.requireNonNull(newRoute));
        return new RequestContext(request, principal, newRoute, upstream, trace);
    }

    public RequestContext withUpstream(UpstreamInstance newUpstream) {
        trace.record(Objects.requireNonNull(newUpstream));
        return new RequestContext(request, principal, route, newUpstream, trace);
    }

    public Optional<Principal> authenticatedPrincipal() {
        return Optional.ofNullable(principal);
    }

    public Optional<Route> matchedRoute() {
        return Optional.ofNullable(route);
    }

    public Optional<UpstreamInstance> selectedUpstream() {
        return Optional.ofNullable(upstream);
    }
}
