package dev.argus.admin.events;

import dev.argus.contracts.ConfigChange;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "argus.standalone", havingValue = "true")
public class StandaloneConfigChangePublisher implements ConfigChangePublisher {

    private static final Logger log = LoggerFactory.getLogger(StandaloneConfigChangePublisher.class);

    @Override
    public void publish(ConfigChange change) {
        log.info("Standalone mode: config change not propagated ({})", change.key());
    }
}
