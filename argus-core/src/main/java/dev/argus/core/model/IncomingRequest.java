package dev.argus.core.model;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * Immutable view of an HTTP request as it arrived at the gateway.
 * Immutability lets the same instance be shared safely across virtual threads.
 */
public record IncomingRequest(
        String requestId,
        HttpMethod method,
        String path,
        Map<String, List<String>> headers,
        byte[] body,
        String clientIp,
        Instant receivedAt) {

    public IncomingRequest {
        Objects.requireNonNull(requestId, "requestId");
        Objects.requireNonNull(method, "method");
        Objects.requireNonNull(path, "path");
        Objects.requireNonNull(receivedAt, "receivedAt");
        headers = headers == null ? Map.of() : Map.copyOf(headers);
        body = body == null ? new byte[0] : body.clone();
    }

    @Override
    public byte[] body() {
        return body.clone();
    }

    /**
     * S-03: a record's auto-generated {@code equals} / {@code hashCode} / {@code toString} use
     * reference semantics on array fields, so two identical requests would be reported as
     * different. The body is compared and hashed by content, and shown as its length, not as
     * the array's identity hash — printing a request to the log never leaks the bytes.
     */
    @Override
    public boolean equals(Object other) {
        if (this == other) {
            return true;
        }
        if (!(other instanceof IncomingRequest that)) {
            return false;
        }
        return requestId.equals(that.requestId)
                && method == that.method
                && path.equals(that.path)
                && headers.equals(that.headers)
                && Arrays.equals(body, that.body)
                && Objects.equals(clientIp, that.clientIp)
                && receivedAt.equals(that.receivedAt);
    }

    @Override
    public int hashCode() {
        return Objects.hash(requestId, method, path, headers, Arrays.hashCode(body), clientIp, receivedAt);
    }

    @Override
    public String toString() {
        return "IncomingRequest[requestId=" + requestId
                + ", method=" + method
                + ", path=" + path
                + ", headers=" + headers
                + ", bodyBytes=" + body.length
                + ", clientIp=" + clientIp
                + ", receivedAt=" + receivedAt + "]";
    }

    /**
     * First value of a header, looked up without regard to case (HTTP header names are
     * case-insensitive). Empty if the header is absent.
     */
    public Optional<String> header(String name) {
        for (Map.Entry<String, List<String>> entry : headers.entrySet()) {
            if (entry.getKey().equalsIgnoreCase(name) && !entry.getValue().isEmpty()) {
                return Optional.of(entry.getValue().get(0));
            }
        }
        return Optional.empty();
    }
}
