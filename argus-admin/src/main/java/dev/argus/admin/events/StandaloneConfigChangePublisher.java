package dev.argus.admin.events;

import dev.argus.contracts.ConfigChange;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnMissingBean(KafkaConfigChangePublisher.class)
public class StandaloneConfigChangePublisher implements ConfigChangePublisher {

    private static final Logger log = LoggerFactory.getLogger(StandaloneConfigChangePublisher.class);

    @Override
    public void publish(ConfigChange change) {
        log.info("Standalone mode: config change not propagated ({})", change.key());
    }
}
