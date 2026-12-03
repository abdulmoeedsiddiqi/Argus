package dev.argus.gateway.demo;

import dev.argus.core.resilience.CircuitBreakerRegistry;
import dev.argus.core.resilience.CircuitStateName;
import dev.argus.core.resilience.DefaultCircuitBreakerRegistry;
import java.util.List;
import java.util.Map;
import org.springframework.context.annotation.Profile;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("demo")
public class CircuitBreakerDemoController {

    public record BreakerStatus(String upstreamId, String state) { }

    private final DefaultCircuitBreakerRegistry registry;

    public CircuitBreakerDemoController(CircuitBreakerRegistry registry) {
        this.registry = (DefaultCircuitBreakerRegistry) registry;
    }

    @GetMapping("/internal/circuit-breakers")
    public List<BreakerStatus> status() {
        Map<String, CircuitStateName> snapshot = registry.snapshot();
        return snapshot.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(e -> new BreakerStatus(e.getKey(), e.getValue().name()))
                .toList();
    }

    @PostMapping("/internal/circuit-breakers/reset")
    public Map<String, String> reset() {
        registry.resetAll();
        return Map.of("status", "all breakers cleared");
    }
}
