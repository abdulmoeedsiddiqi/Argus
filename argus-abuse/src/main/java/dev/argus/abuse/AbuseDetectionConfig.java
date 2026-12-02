package dev.argus.abuse;

import dev.argus.abuse.detection.DetectionRule;
import dev.argus.abuse.detection.FailedAuthBurstRule;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.time.Duration;
import java.util.List;

@Configuration
public class AbuseDetectionConfig {

    @Bean
    public List<DetectionRule> detectionRules() {
        return List.of(
                new FailedAuthBurstRule(50, Duration.ofMinutes(1))
        );
    }
}
