package dev.argus.core.pipeline;

import dev.argus.core.exception.AccessBlockedException;
import dev.argus.core.exception.AuthenticationFailedException;
import dev.argus.core.exception.CircuitOpenException;
import dev.argus.core.exception.NoHealthyUpstreamException;
import dev.argus.core.exception.QuotaExceededException;
import dev.argus.core.exception.RateLimitExceededException;
import dev.argus.core.exception.RouteNotFoundException;
import dev.argus.core.exception.UpstreamTimeoutException;

/** Machine-readable reason for a rejected request; also published in request events. */
public enum RejectionReason {
    AUTHENTICATION_FAILED,
    ACCESS_BLOCKED,
    RATE_LIMITED,
    QUOTA_EXCEEDED,
    ROUTE_NOT_FOUND,
    NO_HEALTHY_UPSTREAM,
    CIRCUIT_OPEN,
    UPSTREAM_TIMEOUT,
    INVALID_REQUEST,
    INTERNAL_ERROR;

    /** The reason for a rejection exception, so every part of the gateway names it the same way. */
    public static RejectionReason of(RuntimeException rejection) {
        return switch (rejection) {
            case AuthenticationFailedException e -> AUTHENTICATION_FAILED;
            case AccessBlockedException e -> ACCESS_BLOCKED;
            case RateLimitExceededException e -> RATE_LIMITED;
            case QuotaExceededException e -> QUOTA_EXCEEDED;
            case RouteNotFoundException e -> ROUTE_NOT_FOUND;
            case CircuitOpenException e -> CIRCUIT_OPEN;
            case UpstreamTimeoutException e -> UPSTREAM_TIMEOUT;
            case NoHealthyUpstreamException e -> NO_HEALTHY_UPSTREAM;
            default -> INTERNAL_ERROR;
        };
    }
}
