package dev.argus.admin.service;

import dev.argus.admin.events.ConfigNotPropagatedException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.stereotype.Component;

/**
 * Runs {@link ConfigRepublisher#republishAll()} once at start-up, via the Spring-injected (and
 * therefore proxied) {@link ConfigRepublisher} reference.
 *
 * <p>Earlier {@code ConfigRepublisher} itself implemented {@link ApplicationRunner} and called
 * {@code this.republishAll()} — a self-invocation bypasses the Spring proxy, so the method's
 * {@code @Transactional(readOnly = true)} opened no transaction and
 * {@code ConfigChangeRelay.afterCommit} published records immediately rather than on commit
 * (D-09 / S-01 in the SE431 M2 report). Splitting the runner out of the service makes the call
 * go through the proxy, so the transaction is activated.
 */
@Component
public class ConfigRepublisherStartup implements ApplicationRunner {

    private static final Logger LOG = LoggerFactory.getLogger(ConfigRepublisherStartup.class);

    private final ConfigRepublisher republisher;

    public ConfigRepublisherStartup(ConfigRepublisher republisher) {
        this.republisher = republisher;
    }

    @Override
    public void run(ApplicationArguments args) {
        try {
            LOG.info("republished {} configuration entities at start-up", republisher.republishAll());
        } catch (ConfigNotPropagatedException e) {
            // The application must still start: a later admin write or /admin/config/republish
            // will reconcile the topic with the database.
            LOG.warn("configuration could not be republished at start-up: {}", e.getMessage());
        }
    }
}
