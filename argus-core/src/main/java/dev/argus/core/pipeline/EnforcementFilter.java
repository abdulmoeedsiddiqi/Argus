package dev.argus.core.pipeline;

import dev.argus.core.events.EnforcementView;
import dev.argus.core.exception.AccessBlockedException;

import java.util.Objects;

/**
 * Checks whether the caller's API key is blocked (abuse detection, quota exceeded).
 * Runs after authentication (which establishes the principal) and before rate limiting.
 */
public final class EnforcementFilter implements GatewayFilter {

    public static final int FILTER_ORDER = 200;

    private final EnforcementView enforcementView;

    public EnforcementFilter(EnforcementView enforcementView) {
        this.enforcementView = Objects.requireNonNull(enforcementView, "enforcementView");
    }

    @Override
    public FilterResult filter(RequestContext context, FilterChain chain) {
        String apiKeyId = context.authenticatedPrincipal()
                .map(p -> p.apiKeyId())
                .orElse(null);

        if (apiKeyId != null) {
            enforcementView.blockReason(apiKeyId).ifPresent(reason -> {
                throw new AccessBlockedException(reason);
            });
        }

        return chain.proceed(context);
    }

    @Override
    public int order() {
        return FILTER_ORDER;
    }
}
