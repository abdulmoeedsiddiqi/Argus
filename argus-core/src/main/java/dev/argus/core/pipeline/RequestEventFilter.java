package dev.argus.core.pipeline;

import dev.argus.contracts.RequestEvent;
import dev.argus.core.events.EventPublisher;
import dev.argus.core.exception.ClientRejectionException;
import dev.argus.core.exception.UpstreamException;
import dev.argus.core.model.Principal;
import dev.argus.core.model.Route;
import dev.argus.core.time.TimeSource;
import java.time.Duration;
import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/**
 * Runs first in the chain (order 0) and publishes exactly one {@link RequestEvent} for every
 * request, whether it was forwarded or rejected. Because it wraps the whole chain, it measures
 * the full latency and sees every outcome, including a later filter that rejects by throwing.
 *
 * <p>It reads the caller, route and chosen instance from the shared {@link RequestTrace} rather
 * than from its own context, so these facts are present even though this filter ran before the
 * filters that learned them. Publishing never blocks or breaks the request: a failure to publish
 * is swallowed here and absorbed by the {@link EventPublisher} (a spilling decorator in the
 * gateway), so the caller always gets their response.
 */
public final class RequestEventFilter implements GatewayFilter {

    public static final int FILTER_ORDER = 0;

    private final EventPublisher publisher;
    private final TimeSource timeSource;
    private final String gatewayInstanceId;

    public RequestEventFilter(EventPublisher publisher, TimeSource timeSource,
                              String gatewayInstanceId) {
        this.publisher = Objects.requireNonNull(publisher, "publisher");
        this.timeSource = Objects.requireNonNull(timeSource, "timeSource");
        this.gatewayInstanceId = Objects.requireNonNull(gatewayInstanceId, "gatewayInstanceId");
    }

    @Override
    public FilterResult filter(RequestContext context, FilterChain chain) {
        Instant start = timeSource.now();
        int status;
        String rejectionReason = null;
        FilterResult result = null;
        RuntimeException thrown = null;
        try {
            result = chain.proceed(context);
            status = statusOf(result);
            if (result instanceof FilterResult.Rejected rejected) {
                rejectionReason = rejected.reason().name();
            }
        } catch (RuntimeException e) {
            thrown = e;
            status = httpStatusOf(e);
            rejectionReason = RejectionReason.of(e).name();
        }

        long latencyMillis = Duration.between(start, timeSource.now()).toMillis();
        publishQuietly(buildEvent(context, status, rejectionReason, latencyMillis));

        if (thrown != null) {
            throw thrown;
        }
        return result;
    }

    private RequestEvent buildEvent(RequestContext context, int status, String rejectionReason,
                                    long latencyMillis) {
        RequestTrace trace = context.trace();
        String apiKeyId = trace.principal().map(Principal::apiKeyId).orElse(null);
        String consumerId = trace.principal().map(Principal::consumerId).orElse(null);
        String routeId = trace.route().map(Route::id).orElse(null);
        return new RequestEvent(
                UUID.randomUUID(),
                RequestEvent.CURRENT_SCHEMA_VERSION,
                gatewayInstanceId,
                context.request().requestId(),
                apiKeyId,
                consumerId,
                routeId,
                context.request().method().name(),
                status,
                rejectionReason,
                latencyMillis,
                context.request().receivedAt());
    }

    private static int statusOf(FilterResult result) {
        return switch (result) {
            case FilterResult.Forwarded forwarded -> forwarded.response().status();
            case FilterResult.Rejected rejected -> rejected.httpStatus();
        };
    }

    private static int httpStatusOf(RuntimeException e) {
        if (e instanceof ClientRejectionException c) {
            return c.httpStatus();
        }
        if (e instanceof UpstreamException u) {
            return u.httpStatus();
        }
        return 500;
    }

    private void publishQuietly(RequestEvent event) {
        try {
            publisher.publish(event);
        } catch (RuntimeException ignored) {
            // The request path must never fail because telemetry could not be published.
        }
    }

    @Override
    public int order() {
        return FILTER_ORDER;
    }
}
