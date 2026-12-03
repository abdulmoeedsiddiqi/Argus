package dev.argus.admin.service;

import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import dev.argus.admin.events.ConfigNotPropagatedException;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.ApplicationArguments;

/**
 * D-09 / S-01 (SE431 M2 inspection): {@code ConfigRepublisher.republishAll} is {@code @Transactional},
 * but the start-up runner used to call it on {@code this} — self-invocation bypasses the Spring
 * proxy, so no transaction was actually opened at start-up, and {@link
 * dev.argus.admin.events.ConfigChangeRelay#afterCommit} found no synchronization active and
 * published each record immediately rather than on commit.
 *
 * <p>The repair is to extract the start-up runner into its own bean that holds a Spring-injected
 * {@link ConfigRepublisher} reference: the call now goes through the proxy, so {@code @Transactional}
 * is honoured. This test verifies that the injected (proxied) reference is the one used.
 */
class ConfigRepublisherStartupTest {

    private final ConfigRepublisher republisher = mock(ConfigRepublisher.class);
    private final ApplicationArguments args = mock(ApplicationArguments.class);
    private final ConfigRepublisherStartup startup = new ConfigRepublisherStartup(republisher);

    @Test
    @DisplayName("D-09/S-01: start-up calls republishAll on the injected bean (proxy path)")
    void startUpCallsThroughTheInjectedBean() {
        when(republisher.republishAll()).thenReturn(7);

        startup.run(args);

        // If the runner were still inside ConfigRepublisher calling this.republishAll(),
        // this verify would never fire on the mock — proving the self-invocation is gone.
        verify(republisher).republishAll();
    }

    @Test
    @DisplayName("D-09/S-01: a start-up ConfigNotPropagatedException is logged, not rethrown")
    void startUpSwallowsNotPropagated() {
        doThrow(new ConfigNotPropagatedException("kafka down", null))
                .when(republisher).republishAll();

        // Must not propagate: the application must still start up.
        startup.run(args);

        verify(republisher).republishAll();
    }
}
