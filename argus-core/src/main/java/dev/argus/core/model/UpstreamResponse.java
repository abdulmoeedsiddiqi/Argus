package dev.argus.core.model;

import java.time.Duration;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/** Immutable response received from an upstream service. */
public record UpstreamResponse(
        int status,
        Map<String, List<String>> headers,
        byte[] body,
        String upstreamInstanceId,
        Duration latency) {

    public UpstreamResponse {
        Objects.requireNonNull(latency, "latency");
        headers = headers == null ? Map.of() : Map.copyOf(headers);
        body = body == null ? new byte[0] : body.clone();
    }

    @Override
    public byte[] body() {
        return body.clone();
    }

    /**
     * S-04: content-based equality/hash and a body-safe {@code toString}; see the same override
     * on {@link IncomingRequest}.
     */
    @Override
    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof UpstreamResponse that)) {
            return false;
        }
        return status == that.status
                && headers.equals(that.headers)
                && Arrays.equals(body, that.body)
                && Objects.equals(upstreamInstanceId, that.upstreamInstanceId)
                && latency.equals(that.latency);
    }

    @Override
    public int hashCode() {
        return Objects.hash(status, headers, Arrays.hashCode(body), upstreamInstanceId, latency);
    }

    @Override
    public String toString() {
        return "UpstreamResponse[status=" + status
                + ", headers=" + headers
                + ", bodyBytes=" + body.length
                + ", upstreamInstanceId=" + upstreamInstanceId
                + ", latency=" + latency + "]";
    }

    /** A copy with one header set (replacing any value it had), for headers the gateway adds. */
    public UpstreamResponse withHeader(String name, String value) {
        Map<String, List<String>> next = new java.util.HashMap<>(headers);
        next.put(name.toLowerCase(java.util.Locale.ROOT), List.of(value));
        return new UpstreamResponse(status, next, body, upstreamInstanceId, latency);
    }
}
