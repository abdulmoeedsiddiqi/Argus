package dev.argus.admin.api;

import static org.assertj.core.api.Assertions.assertThat;

import java.lang.reflect.Field;
import java.time.Duration;
import java.util.Arrays;
import java.util.regex.Pattern;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

/**
 * S-02 (SE431 M2 SonarQube finding): the {@code baseUri} regex on {@link UpstreamDto} could
 * backtrack super-linearly on adversarial input ({@code java:S5852}, "super-linear runtime due
 * to backtracking"). This test pins both the behaviour (what the regex accepts/refuses) and the
 * runtime: an adversarial input must be refused in well under a second, which is only true if
 * the quantifiers are possessive (or atomic). It is a regression guard that fails if the
 * possessive quantifiers are removed.
 */
class UpstreamDtoRegexTest {

    /** The same pattern string that {@code @Pattern} on {@code UpstreamDto.baseUri} uses. */
    private static final String BASE_URI_PATTERN = readBaseUriPattern();

    private final Pattern pattern = Pattern.compile(BASE_URI_PATTERN);

    @Test
    @DisplayName("S-02: the baseUri pattern uses possessive quantifiers (no catastrophic backtracking)")
    void patternUsesPossessiveQuantifiers() {
        // The possessive form is `++` / `*+` — not `+` / `*` which allow backtracking.
        // We assert on the regex text so the intent is visible to a reader.
        assertThat(BASE_URI_PATTERN).contains("++").contains("*+");
    }

    @Test
    @DisplayName("S-02: the regex still accepts sensible http/https URLs")
    void acceptsValidUrls() {
        for (String ok : new String[] {
                "http://orders-a",
                "http://orders-a:8081",
                "https://api.example.com/v1/orders?expand=items",
                "http://orders-a/path/with/many/segments"}) {
            assertThat(pattern.matcher(ok).matches()).as(ok).isTrue();
        }
    }

    @Test
    @DisplayName("S-02: the regex still refuses non-http(s) and malformed values")
    void refusesInvalid() {
        for (String bad : new String[] {
                "orders-a:8081", "ftp://orders-a", "http://", "not a url", "http:// spaced"}) {
            assertThat(pattern.matcher(bad).matches()).as(bad).isFalse();
        }
    }

    @Test
    @DisplayName("S-02: adversarial input is answered in well under a second (ReDoS guard)")
    void adversarialInputDoesNotBacktrack() {
        // A long run of non-slash, non-? non-# characters followed by a space — the space breaks
        // the match at the end anchor. Without possessive quantifiers the engine would try every
        // split between `[^\s/?#]+` and `\S*` → super-linear. With possessive it is one pass.
        char[] filler = new char[10_000];
        Arrays.fill(filler, 'a');
        String adversarial = "https://" + new String(filler) + " ";

        long startedAt = System.nanoTime();
        boolean matches = pattern.matcher(adversarial).matches();
        Duration elapsed = Duration.ofNanos(System.nanoTime() - startedAt);

        assertThat(matches).isFalse();
        assertThat(elapsed).isLessThan(Duration.ofMillis(500));
    }

    /** Reads the regex pattern straight off the DTO's {@code @Pattern} annotation. */
    private static String readBaseUriPattern() {
        try {
            Field baseUri = UpstreamDto.class.getDeclaredField("baseUri");
            jakarta.validation.constraints.Pattern annotation =
                    baseUri.getAnnotation(jakarta.validation.constraints.Pattern.class);
            return annotation.regexp();
        } catch (NoSuchFieldException e) {
            throw new IllegalStateException(e);
        }
    }
}
