package dev.argus.gateway.config;

import dev.argus.core.auth.ApiKeyAuthenticator;
import dev.argus.core.auth.ApiKeyHasher;
import dev.argus.core.auth.ApiKeyStore;
import dev.argus.core.auth.AuthenticationFilter;
import dev.argus.core.auth.Authenticator;
import dev.argus.core.events.ConfigurationListener;
import dev.argus.core.events.EnforcementView;
import dev.argus.core.loadbalancing.DefaultLoadBalancingStrategyFactory;
import dev.argus.core.loadbalancing.LoadBalancingStrategyFactory;
import dev.argus.core.model.RateLimitPolicy;
import dev.argus.core.pipeline.EnforcementFilter;
import dev.argus.core.pipeline.FilterChain;
import dev.argus.core.pipeline.FilterChainFactory;
import dev.argus.core.pipeline.GatewayFilter;
import dev.argus.core.ratelimit.FallbackRateLimiter;
import dev.argus.core.ratelimit.InMemoryPlanRegistry;
import dev.argus.core.ratelimit.LocalTokenBucketLimiter;
import dev.argus.core.ratelimit.RateLimitFilter;
import dev.argus.core.ratelimit.RateLimiter;
import dev.argus.gateway.ratelimit.PlanConfigApplier;
import dev.argus.gateway.ratelimit.RedisRateLimiter;
import dev.argus.core.resilience.CircuitBreakerPolicy;
import dev.argus.core.resilience.CircuitBreakerRegistry;
import dev.argus.core.resilience.DefaultCircuitBreakerRegistry;
import dev.argus.core.resilience.ProxyFilter;
import dev.argus.core.routing.CanarySelector;
import dev.argus.core.routing.HealthChecker;
import dev.argus.core.routing.HealthProbe;
import dev.argus.core.routing.InMemoryUpstreamRegistry;
import dev.argus.core.routing.RouteRegistry;
import dev.argus.core.routing.RoutingFilter;
import dev.argus.core.routing.SnapshotRouteRegistry;
import dev.argus.core.routing.UpstreamClient;
import dev.argus.core.routing.UpstreamRegistry;
import dev.argus.core.time.TimeSource;
import dev.argus.gateway.auth.ApiKeyCache;
import dev.argus.gateway.auth.JwtAuthenticator;
import dev.argus.gateway.enforcement.EnforcementCache;
import dev.argus.gateway.upstream.JdkHttpHealthProbe;
import dev.argus.gateway.upstream.JdkHttpUpstreamClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.core.StringRedisTemplate;

/**
 * Composition root of the request pipeline: the one place where core classes are connected to
 * each other and to their adapters. The core itself never sees Spring; it only receives its
 * collaborators through constructors (Dependency Inversion).
 */
@Configuration
@EnableConfigurationProperties({StaticRoutingProperties.class, AuthProperties.class})
public class PipelineConfiguration {

    @Bean
    UpstreamClient upstreamClient() {
        return new JdkHttpUpstreamClient();
    }

    @Bean
    SnapshotRouteRegistry routeRegistry(StaticRoutingProperties properties) {
        SnapshotRouteRegistry registry = new SnapshotRouteRegistry();
        registry.replaceAll(properties.toRoutes());
        return registry;
    }

    @Bean
    InMemoryUpstreamRegistry upstreamRegistry(StaticRoutingProperties properties) {
        InMemoryUpstreamRegistry registry = new InMemoryUpstreamRegistry();
        registry.replaceAll(properties.toInstances());
        return registry;
    }

    @Bean
    TimeSource timeSource() {
        return TimeSource.system();
    }

    @Bean
    ApiKeyCache apiKeyCache(AuthProperties properties) {
        ApiKeyCache cache = new ApiKeyCache();
        cache.replaceAll(properties.toRecords());
        return cache;
    }

    @Bean
    GatewayFilter authenticationFilter(
            ApiKeyStore apiKeys, AuthProperties properties, TimeSource time) {
        List<Authenticator> authenticators = new ArrayList<>();
        authenticators.add(new ApiKeyAuthenticator(apiKeys, new ApiKeyHasher(), time));
        if (properties.jwtEnabled()) {
            AuthProperties.Jwt jwt = properties.jwt();
            authenticators.add(new JwtAuthenticator(
                    jwt.secret().getBytes(StandardCharsets.UTF_8), jwt.issuer(), time));
        }
        return new AuthenticationFilter(authenticators);
    }

    @Bean
    EnforcementCache enforcementCache() {
        return new EnforcementCache();
    }

    @Bean
    GatewayFilter enforcementFilter(EnforcementView enforcementView) {
        return new EnforcementFilter(enforcementView);
    }

    @Bean
    InMemoryPlanRegistry planRegistry() {
        return new InMemoryPlanRegistry();
    }

    @Bean
    ConfigurationListener planConfigApplier(InMemoryPlanRegistry planRegistry) {
        return new PlanConfigApplier(planRegistry);
    }

    @Bean
    GatewayFilter rateLimitFilter(TimeSource timeSource,
                                  InMemoryPlanRegistry planRegistry,
                                  org.springframework.beans.factory.ObjectProvider<StringRedisTemplate> redisProvider) {
        RateLimiter local = new LocalTokenBucketLimiter(timeSource);
        StringRedisTemplate redis = redisProvider.getIfAvailable();
        RateLimiter limiter = redis != null
                ? new FallbackRateLimiter(new RedisRateLimiter(redis), local)
                : local;
        RateLimitPolicy defaultPolicy = new RateLimitPolicy(60, Duration.ofMinutes(1));
        return new RateLimitFilter(limiter, planRegistry, defaultPolicy);
    }

    @Bean
    HealthProbe healthProbe(StaticRoutingProperties properties) {
        StaticRoutingProperties.HealthCheck check = properties.healthCheck();
        return new JdkHttpHealthProbe(check.path(), check.timeout());
    }

    @Bean(destroyMethod = "stop")
    HealthChecker healthChecker(
            InMemoryUpstreamRegistry upstreams, HealthProbe probe, StaticRoutingProperties properties) {
        StaticRoutingProperties.HealthCheck check = properties.healthCheck();
        HealthChecker checker = new HealthChecker(
                upstreams::allInstances, probe, upstreams, check.failureThreshold());
        if (check.enabled()) {
            checker.start(check.interval());
        }
        return checker;
    }

    @Bean
    LoadBalancingStrategyFactory loadBalancingStrategyFactory() {
        return new DefaultLoadBalancingStrategyFactory();
    }

    @Bean
    GatewayFilter routingFilter(
            RouteRegistry routes, UpstreamRegistry upstreams, LoadBalancingStrategyFactory factory) {
        return new RoutingFilter(routes, upstreams, factory, new CanarySelector());
    }

    @Bean
    CircuitBreakerRegistry circuitBreakerRegistry(
            TimeSource timeSource, StaticRoutingProperties properties) {
        StaticRoutingProperties.CircuitBreaker cb = properties.circuitBreaker();
        CircuitBreakerPolicy policy = new CircuitBreakerPolicy(
                cb.failureThreshold(), cb.openDuration(), cb.halfOpenSuccesses());
        return new DefaultCircuitBreakerRegistry(policy, timeSource);
    }

    @Bean
    GatewayFilter proxyFilter(UpstreamClient client, CircuitBreakerRegistry breakerRegistry) {
        return new ProxyFilter(client, breakerRegistry);
    }

    @Bean
    FilterChain filterChain(List<GatewayFilter> filters) {
        return new FilterChainFactory().create(filters);
    }
}
