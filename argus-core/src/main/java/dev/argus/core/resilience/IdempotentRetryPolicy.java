package dev.argus.core.resilience;

import dev.argus.core.model.IncomingRequest;

import java.time.Duration;
import java.util.Optional;

/**
 * Strategy: retries only idempotent requests (GET, HEAD, OPTIONS, PUT, DELETE).
 * POST and PATCH are never retried, since retrying them could duplicate side effects.
 */
public final class IdempotentRetryPolicy implements RetryPolicy {

    private final int maxRetries;
    private final Duration baseDelay;

    public IdempotentRetryPolicy(int maxRetries, Duration baseDelay) {
        if (maxRetries < 0) throw new IllegalArgumentException("maxRetries must be >= 0");
        this.maxRetries = maxRetries;
        this.baseDelay = baseDelay;
    }

    @Override
    public Optional<Duration> nextDelay(IncomingRequest request, int attemptsSoFar, Throwable lastFailure) {
        if (!request.method().isIdempotent()) {
            return Optional.empty();
        }
        if (attemptsSoFar >= maxRetries) {
            return Optional.empty();
        }
        long delayMs = baseDelay.toMillis() * (1L << attemptsSoFar);
        return Optional.of(Duration.ofMillis(delayMs));
    }
}
