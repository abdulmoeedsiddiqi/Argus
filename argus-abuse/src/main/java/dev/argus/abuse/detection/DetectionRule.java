package dev.argus.abuse.detection;

import dev.argus.contracts.RequestEvent;

/**
 * Strategy: each detection rule inspects the event stream through a different lens.
 * Rules are stateful (they aggregate counts) and checked after every event.
 */
public interface DetectionRule {

    String name();

    void accept(RequestEvent event);

    boolean isViolated(String apiKeyId);

    void reset(String apiKeyId);
}
