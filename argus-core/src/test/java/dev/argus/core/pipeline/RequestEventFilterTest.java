package dev.argus.core.pipeline;

import static dev.argus.core.pipeline.PipelineFixtures.forwarded;
import static dev.argus.core.pipeline.PipelineFixtures.getOrder42;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.argus.contracts.RequestEvent;
import dev.argus.core.events.EventPublisher;
import dev.argus.core.exception.AuthenticationFailedException;
import dev.argus.core.model.Principal;
import dev.argus.core.model.Route;
import dev.argus.core.time.TimeSource;
import java.time.Instant;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * The recording filter runs first (order 0) and publishes one RequestEvent per request,
 * whatever the outcome. It reads what later filters learned from the shared RequestTrace,
 * so it can still report the caller and route even when a later filter rejects by throwing.
 */
class RequestEventFilterTest {

    private static final Route ORDERS = Route.builder()
            .id("orders").pathPrefix("/orders").service("orders").build();
    private static final TimeSource FIXED = () -> Instant.parse("2026-12-03T10:00:00Z");

    @Test
    @DisplayName("FR: a forwarded request publishes an event with the response status and caller")
    void forwardedRequestPublishesEvent() {
        AtomicReference<RequestEvent> published = new AtomicReference<>();
        EventPublisher publisher = published::set;
        RequestEventFilter filter = new RequestEventFilter(publisher, FIXED, "gateway-1");

        FilterChain chain = context -> {
            context.withPrincipal(new Principal("acme", "key-1", "pro")).withRoute(ORDERS);
            return forwarded("{\"id\":42}");
        };

        filter.filter(getOrder42(), chain);

        RequestEvent event = published.get();
        assertThat(event).isNotNull();
        assertThat(event.status()).isEqualTo(200);
        assertThat(event.rejectionReason()).isNull();
        assertThat(event.apiKeyId()).isEqualTo("key-1");
        assertThat(event.consumerId()).isEqualTo("acme");
        assertThat(event.routeId()).isEqualTo("orders");
        assertThat(event.method()).isEqualTo("GET");
        assertThat(event.gatewayInstanceId()).isEqualTo("gateway-1");
        assertThat(event.eventId()).isNotNull();
        assertThat(event.schemaVersion()).isEqualTo(RequestEvent.CURRENT_SCHEMA_VERSION);
    }

    @Test
    @DisplayName("FR: a request rejected by a thrown exception is still recorded, then re-thrown")
    void rejectedRequestIsRecordedAndRethrown() {
        AtomicReference<RequestEvent> published = new AtomicReference<>();
        EventPublisher publisher = published::set;
        RequestEventFilter filter = new RequestEventFilter(publisher, FIXED, "gateway-1");

        FilterChain chain = context -> {
            throw new AuthenticationFailedException("the credential is invalid");
        };

        assertThatThrownBy(() -> filter.filter(getOrder42(), chain))
                .isInstanceOf(AuthenticationFailedException.class);

        RequestEvent event = published.get();
        assertThat(event).isNotNull();
        assertThat(event.status()).isEqualTo(401);
        assertThat(event.rejectionReason()).isEqualTo("AUTHENTICATION_FAILED");
        assertThat(event.isAuthenticationFailure()).isTrue();
    }

    @Test
    @DisplayName("runs first in the chain: order 0, before authentication (100)")
    void runsFirst() {
        RequestEventFilter filter = new RequestEventFilter(event -> { }, FIXED, "gateway-1");
        assertThat(filter.order()).isEqualTo(0);
    }

    @Test
    @DisplayName("a failing publisher never breaks the request path")
    void publisherFailureDoesNotBreakRequest() {
        EventPublisher exploding = event -> {
            throw new RuntimeException("kafka down");
        };
        RequestEventFilter filter = new RequestEventFilter(exploding, FIXED, "gateway-1");

        FilterResult result = filter.filter(getOrder42(), context -> forwarded("{}"));

        assertThat(result).isInstanceOf(FilterResult.Forwarded.class);
    }
}
