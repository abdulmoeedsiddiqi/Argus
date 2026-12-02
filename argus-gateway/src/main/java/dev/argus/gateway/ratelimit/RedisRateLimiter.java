package dev.argus.gateway.ratelimit;

import dev.argus.core.exception.RateLimiterUnavailableException;
import dev.argus.core.model.RateLimitPolicy;
import dev.argus.core.ratelimit.RateLimitDecision;
import dev.argus.core.ratelimit.RateLimitKey;
import dev.argus.core.ratelimit.RateLimiter;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;

import java.time.Duration;
import java.util.List;
import java.util.Objects;

/**
 * Adapter: atomic token-bucket enforcement across all gateway instances using a
 * Redis Lua script. A single EVAL is both the check and the decrement, so no
 * race condition can let a request through twice.
 */
public final class RedisRateLimiter implements RateLimiter {

    private static final String LUA_SCRIPT = """
            local key = KEYS[1]
            local capacity = tonumber(ARGV[1])
            local ttl = tonumber(ARGV[2])
            local current = redis.call('GET', key)
            if current == false then
                redis.call('SET', key, capacity - 1, 'EX', ttl)
                return {1, capacity - 1}
            end
            local tokens = tonumber(current)
            if tokens > 0 then
                local remaining = redis.call('DECR', key)
                return {1, remaining}
            end
            return {0, 0}
            """;

    private final StringRedisTemplate redis;
    private final DefaultRedisScript<List> script;

    public RedisRateLimiter(StringRedisTemplate redis) {
        this.redis = Objects.requireNonNull(redis, "redis");
        this.script = new DefaultRedisScript<>(LUA_SCRIPT, List.class);
    }

    @Override
    @SuppressWarnings("unchecked")
    public RateLimitDecision tryAcquire(RateLimitKey key, RateLimitPolicy policy)
            throws RateLimiterUnavailableException {
        try {
            long ttlSeconds = policy.refillPeriod().toSeconds();
            if (ttlSeconds < 1) ttlSeconds = 1;

            List<Long> result = redis.execute(
                    script,
                    List.of(key.asStorageKey()),
                    String.valueOf(policy.capacity()),
                    String.valueOf(ttlSeconds)
            );

            if (result == null || result.size() < 2) {
                throw new RateLimiterUnavailableException("Unexpected Redis response", null);
            }

            boolean allowed = result.get(0) == 1L;
            long remaining = result.get(1);
            Duration retryAfter = allowed ? Duration.ZERO : Duration.ofSeconds(ttlSeconds);
            return new RateLimitDecision(allowed, remaining, retryAfter);
        } catch (RateLimiterUnavailableException e) {
            throw e;
        } catch (Exception e) {
            throw new RateLimiterUnavailableException("Redis unavailable", e);
        }
    }
}
