package dev.argus.core.model;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * S-04 (SE431 M2 SonarQube finding, {@code java:S6218}): {@link UpstreamResponse} holds a
 * {@code byte[]} body, so the auto-generated {@code equals} / {@code hashCode} compare the
 * array by reference. These tests pin the content-based behaviour that the override provides.
 */
class UpstreamResponseTest {

    @Test
    @DisplayName("S-04: two responses with equal-content bodies are equal (byte[] compared by content)")
    void equalContentIsEqual() {
        UpstreamResponse a = response("{\"id\":42}".getBytes(StandardCharsets.UTF_8));
        UpstreamResponse b = response("{\"id\":42}".getBytes(StandardCharsets.UTF_8));

        assertThat(a).isEqualTo(b);
        assertThat(a.hashCode()).isEqualTo(b.hashCode());
    }

    @Test
    @DisplayName("S-04: responses with different bodies are not equal")
    void differentContentIsNotEqual() {
        UpstreamResponse a = response("{\"id\":42}".getBytes(StandardCharsets.UTF_8));
        UpstreamResponse b = response("{\"id\":43}".getBytes(StandardCharsets.UTF_8));

        assertThat(a).isNotEqualTo(b);
    }

    @Test
    @DisplayName("S-04: toString shows a readable body, not the array's object hash code")
    void toStringShowsTheBody() {
        UpstreamResponse response = response("payload".getBytes(StandardCharsets.UTF_8));

        assertThat(response.toString()).doesNotContain("[B@");
    }

    private static UpstreamResponse response(byte[] body) {
        return new UpstreamResponse(
                200,
                Map.of("content-type", List.of("application/json")),
                body, "orders-a", Duration.ofMillis(5));
    }
}
