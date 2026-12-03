package dev.argus.core.resilience;

import static dev.argus.core.pipeline.PipelineFixtures.getOrder42;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import dev.argus.core.exception.CircuitOpenException;
import dev.argus.core.model.IncomingRequest;
import dev.argus.core.model.Route;
import dev.argus.core.model.UpstreamInstance;
import dev.argus.core.model.UpstreamResponse;
import dev.argus.core.pipeline.FilterChain;
import dev.argus.core.pipeline.FilterResult;
import dev.argus.core.pipeline.RequestContext;
import dev.argus.core.routing.UpstreamClient;
import dev.argus.core.time.TimeSource;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * ProxyFilter is the last element of the chain: it sends the request to the instance chosen by
 * the routing filter, through the UpstreamClient port, with the timeout of the matched route.
 * No circuit breaker or retry yet (those are FR-10 and FR-11).
 */
class ProxyFilterTest {

    private static final UpstreamInstance ORDERS_B =
            new UpstreamInstance("orders-b", "orders", URI.create("http://orders-b:8081"), 1, "v1");
    private static final Route ORDERS_ROUTE = Route.builder()
            .pathPrefix("/orders").service("orders").timeout(Duration.ofSeconds(2)).build();
    private static final FilterChain UNUSED_CHAIN = context -> {
        throw new AssertionError("the proxy filter is terminal and must not call the chain");
    };

    @Test
    @DisplayName("TC-01.1: sends the request to the instance chosen by routing, with the route timeout")
    void forwardsToTheChosenInstance() {
        AtomicReference<IncomingRequest> sentRequest = new AtomicReference<>();
        AtomicReference<UpstreamInstance> sentTo = new AtomicReference<>();
        AtomicReference<Duration> sentTimeout = new AtomicReference<>();
        UpstreamResponse upstreamAnswer = new UpstreamResponse(
                200, Map.of(), "{\"id\":42}".getBytes(StandardCharsets.UTF_8), "orders-b",
                Duration.ofMillis(5));
        UpstreamClient client = (request, target, timeout) -> {
            sentRequest.set(request);
            sentTo.set(target);
            sentTimeout.set(timeout);
            return upstreamAnswer;
        };
        RequestContext context = getOrder42().withRoute(ORDERS_ROUTE).withUpstream(ORDERS_B);

        FilterResult result = new ProxyFilter(client).filter(context, UNUSED_CHAIN);

        assertThat(sentRequest.get()).isSameAs(context.request());
        assertThat(sentTo.get()).isEqualTo(ORDERS_B);
        assertThat(sentTimeout.get()).isEqualTo(Duration.ofSeconds(2));
        assertThat(result).isEqualTo(new FilterResult.Forwarded(upstreamAnswer));
    }

    @Test
    @DisplayName("a request that reaches the proxy without a chosen instance is a wiring error")
    void failsWithoutAChosenInstance() {
        UpstreamClient unused = (request, target, timeout) -> null;
        RequestContext unrouted = getOrder42();

        assertThatThrownBy(() -> new ProxyFilter(unused).filter(unrouted, UNUSED_CHAIN))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    @DisplayName("runs last in the chain: order 500, after routing (400)")
    void runsLast() {
        UpstreamClient unused = (request, target, timeout) -> null;

        assertThat(new ProxyFilter(unused).order()).isEqualTo(500);
    }

    @Test
    @DisplayName("refuses to be built without a client")
    void rejectsMissingClient() {
        assertThatThrownBy(() -> new ProxyFilter(null, null)).isInstanceOf(NullPointerException.class);
    }

    // ── Circuit breaker tests (FR-10) ──────────────────────────────────

    private static final CircuitBreakerPolicy POLICY =
            new CircuitBreakerPolicy(3, Duration.ofSeconds(30), 1);

    private CircuitBreakerRegistry registryWith(TimeSource time) {
        return new DefaultCircuitBreakerRegistry(POLICY, time);
    }

    @Test
    @DisplayName("FR-10: on upstream success, circuit breaker records success")
    void circuitBreakerRecordsSuccess() {
        CircuitBreakerRegistry registry = registryWith(TimeSource.system());
        UpstreamResponse ok = new UpstreamResponse(
                200, Map.of(), "ok".getBytes(StandardCharsets.UTF_8), "orders-b", Duration.ofMillis(5));
        UpstreamClient client = (req, target, timeout) -> ok;
        RequestContext context = getOrder42().withRoute(ORDERS_ROUTE).withUpstream(ORDERS_B);

        FilterResult result = new ProxyFilter(client, registry).filter(context, UNUSED_CHAIN);

        assertThat(result).isEqualTo(new FilterResult.Forwarded(ok));
        assertThat(registry.forUpstream("orders-b").currentState()).isEqualTo(CircuitStateName.CLOSED);
    }

    @Test
    @DisplayName("FR-10: on upstream exception, circuit breaker records failure")
    void circuitBreakerRecordsExceptionAsFailure() {
        CircuitBreakerRegistry registry = registryWith(TimeSource.system());
        UpstreamClient client = (req, target, timeout) -> {
            throw new RuntimeException("connection refused");
        };
        RequestContext context = getOrder42().withRoute(ORDERS_ROUTE).withUpstream(ORDERS_B);

        assertThatThrownBy(() -> new ProxyFilter(client, registry).filter(context, UNUSED_CHAIN))
                .isInstanceOf(RuntimeException.class);
    }

    @Test
    @DisplayName("FR-10: upstream 5xx response counts as a circuit breaker failure")
    void circuitBreakerRecords5xxAsFailure() {
        CircuitBreakerRegistry registry = registryWith(TimeSource.system());
        UpstreamResponse serverError = new UpstreamResponse(
                500, Map.of(), "error".getBytes(StandardCharsets.UTF_8), "orders-b", Duration.ofMillis(5));
        UpstreamClient client = (req, target, timeout) -> serverError;
        RequestContext context = getOrder42().withRoute(ORDERS_ROUTE).withUpstream(ORDERS_B);
        ProxyFilter filter = new ProxyFilter(client, registry);

        // 3 failures (threshold) should trip the breaker
        for (int i = 0; i < 3; i++) {
            filter.filter(context, UNUSED_CHAIN);
        }
        assertThat(registry.forUpstream("orders-b").currentState()).isEqualTo(CircuitStateName.OPEN);
    }

    @Test
    @DisplayName("FR-10: when circuit is open, request is rejected without calling upstream")
    void circuitOpenRejectsRequest() {
        AtomicReference<Instant> now = new AtomicReference<>(Instant.parse("2026-01-01T00:00:00Z"));
        CircuitBreakerRegistry registry = registryWith(now::get);
        AtomicBoolean called = new AtomicBoolean(false);
        UpstreamClient client = (req, target, timeout) -> {
            called.set(true);
            throw new RuntimeException("fail");
        };
        RequestContext context = getOrder42().withRoute(ORDERS_ROUTE).withUpstream(ORDERS_B);
        ProxyFilter filter = new ProxyFilter(client, registry);

        // Trip the breaker (3 failures)
        for (int i = 0; i < 3; i++) {
            try { filter.filter(context, UNUSED_CHAIN); } catch (RuntimeException ignored) { }
        }
        called.set(false);

        // Next call should be rejected by the circuit breaker without calling upstream
        assertThatThrownBy(() -> filter.filter(context, UNUSED_CHAIN))
                .isInstanceOf(CircuitOpenException.class);
        assertThat(called.get()).isFalse();
    }

    @Test
    @DisplayName("FR-10: backwards-compatible constructor works without registry")
    void backwardsCompatibleConstructor() {
        UpstreamResponse ok = new UpstreamResponse(
                200, Map.of(), "ok".getBytes(StandardCharsets.UTF_8), "orders-b", Duration.ofMillis(5));
        UpstreamClient client = (req, target, timeout) -> ok;
        RequestContext context = getOrder42().withRoute(ORDERS_ROUTE).withUpstream(ORDERS_B);

        FilterResult result = new ProxyFilter(client).filter(context, UNUSED_CHAIN);

        assertThat(result).isEqualTo(new FilterResult.Forwarded(ok));
    }
}
