package dev.argus.core.model;

import java.time.Duration;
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

    /** A copy with one header set (replacing any value it had), for headers the gateway adds. */
    public UpstreamResponse withHeader(String name, String value) {
        Map<String, List<String>> next = new java.util.HashMap<>(headers);
        next.put(name.toLowerCase(java.util.Locale.ROOT), List.of(value));
        return new UpstreamResponse(status, next, body, upstreamInstanceId, latency);
    }
}
