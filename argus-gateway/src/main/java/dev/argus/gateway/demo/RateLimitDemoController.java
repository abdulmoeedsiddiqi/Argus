package dev.argus.gateway.demo;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import org.springframework.context.annotation.Profile;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Demo-only maintenance endpoints used by the admin console's Live Rate Limit page. Active only
 * under the {@code demo} Spring profile, so a real deployment never exposes them. They read and
 * clear the shared Redis rate-limit counters, which lets a rate-limiting demonstration be observed
 * live and repeated with a fresh window. Not a functional module: it touches no request pipeline.
 *
 * <p>The more specific mappings here take precedence over {@code GatewayEntryPoint}'s {@code /**},
 * so normal client traffic is unaffected.
 */
@RestController
@Profile("demo")
public class RateLimitDemoController {

    public record Bucket(String bucket, String route, long remaining, long ttlSeconds) { }

    private final StringRedisTemplate redis;

    public RateLimitDemoController(StringRedisTemplate redis) {
        this.redis = redis;
    }

    /** Each of a consumer's buckets: tokens still available and seconds until the window resets. */
    @GetMapping("/internal/rate-limit/peek")
    public List<Bucket> peek(@RequestParam String consumer) {
        String prefix = "rl:" + consumer + ":";
        List<Bucket> out = new ArrayList<>();
        for (String key : new TreeSet<>(keysOf(consumer))) {
            String value = redis.opsForValue().get(key);
            Long ttl = redis.getExpire(key);
            if (value == null) {
                continue;
            }
            out.add(new Bucket(key, key.substring(prefix.length()), Long.parseLong(value),
                    ttl == null ? -1 : ttl));
        }
        return out;
    }

    /** Clears a consumer's buckets so the next request starts a fresh window. */
    @PostMapping("/internal/rate-limit/reset")
    public Map<String, Object> reset(@RequestParam String consumer) {
        Set<String> keys = keysOf(consumer);
        long cleared = keys.isEmpty() ? 0L : redis.delete(keys);
        return Map.of("consumer", consumer, "cleared", cleared);
    }

    private Set<String> keysOf(String consumer) {
        Set<String> keys = redis.keys("rl:" + consumer + ":*");
        return keys == null ? Set.of() : keys;
    }
}
