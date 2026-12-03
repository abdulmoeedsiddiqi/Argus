package dev.argus.core.pipeline;

import dev.argus.core.model.Principal;
import dev.argus.core.model.Route;
import dev.argus.core.model.UpstreamInstance;
import java.util.Optional;

/**
 * What the pipeline has learned about one request so far: who sent it, which route it matched and
 * which backend copy was chosen. Every {@link RequestContext} derived for the same request shares
 * one trace, so the recording filter at the start of the chain can still report these facts when a
 * later filter rejects the request by throwing.
 *
 * <p>Thread-safety: one trace per request, written and read only by that request's own thread.
 */
public final class RequestTrace {

    private Principal principal;
    private Route route;
    private UpstreamInstance upstream;

    void record(Principal newPrincipal) {
        this.principal = newPrincipal;
    }

    void record(Route newRoute) {
        this.route = newRoute;
    }

    void record(UpstreamInstance newUpstream) {
        this.upstream = newUpstream;
    }

    public Optional<Principal> principal() {
        return Optional.ofNullable(principal);
    }

    public Optional<Route> route() {
        return Optional.ofNullable(route);
    }

    public Optional<UpstreamInstance> upstream() {
        return Optional.ofNullable(upstream);
    }
}
