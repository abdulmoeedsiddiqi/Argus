package dev.argus.core.model;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * S-03 (SE431 M2 SonarQube finding, {@code java:S6218}): a record with a {@code byte[]} field
 * must override {@code equals}, {@code hashCode} and {@code toString}, otherwise the
 * auto-generated versions compare and hash the array by reference — two "logically identical"
 * requests are reported as different, and {@code toString} prints {@code [B@abc123} instead of
 * the body. These tests pin the content-based behaviour.
 */
class IncomingRequestTest {

    private static final Instant NOW = Instant.parse("2026-12-05T10:00:00Z");

    @Test
    @DisplayName("S-03: two requests with equal-content bodies are equal (byte[] compared by content)")
    void equalContentIsEqual() {
        IncomingRequest a = request("hello".getBytes(StandardCharsets.UTF_8));
        IncomingRequest b = request("hello".getBytes(StandardCharsets.UTF_8));

        assertThat(a).isEqualTo(b);
        assertThat(a.hashCode()).isEqualTo(b.hashCode());
    }

    @Test
    @DisplayName("S-03: requests with different bodies are not equal")
    void differentContentIsNotEqual() {
        IncomingRequest a = request("hello".getBytes(StandardCharsets.UTF_8));
        IncomingRequest b = request("world".getBytes(StandardCharsets.UTF_8));

        assertThat(a).isNotEqualTo(b);
    }

    @Test
    @DisplayName("S-03: toString shows a readable body, not the array's object hash code")
    void toStringShowsTheBody() {
        IncomingRequest request = request("payload".getBytes(StandardCharsets.UTF_8));

        // The auto-generated record toString prints body=[B@xxxxxxxx; the override must not.
        assertThat(request.toString()).doesNotContain("[B@");
    }

    private static IncomingRequest request(byte[] body) {
        return new IncomingRequest(
                "req-1", HttpMethod.POST, "/orders",
                Map.of("x-api-key", List.of("ak_test_123")),
                body, "203.0.113.7", NOW);
    }
}
