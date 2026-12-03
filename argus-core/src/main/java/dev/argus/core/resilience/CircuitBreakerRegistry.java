package dev.argus.core.resilience;

/**
 * Provides a {@link CircuitBreaker} per upstream instance id.
 * Implementations create breakers lazily on first access.
 */
@FunctionalInterface
public interface CircuitBreakerRegistry {

    CircuitBreaker forUpstream(String upstreamId);
}
