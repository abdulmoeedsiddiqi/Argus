package dev.argus.metering.persistence;

import org.springframework.dao.EmptyResultDataAccessException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.time.YearMonth;
import java.util.Optional;
import java.util.UUID;

@Repository
public class UsageLedgerRepository {

    private final JdbcTemplate jdbc;

    public UsageLedgerRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public boolean recordEvent(UUID eventId, String consumerId, String routeId,
                               String method, int status, long latencyMs, Instant occurredAt) {
        int rows = jdbc.update("""
                INSERT INTO usage_ledger (event_id, consumer_id, route_id, method, status, latency_ms, occurred_at)
                VALUES (?, ?, ?, ?, ?, ?, ?)
                ON CONFLICT (event_id) DO NOTHING
                """, eventId, consumerId, routeId, method, status, latencyMs,
                java.sql.Timestamp.from(occurredAt));
        return rows > 0;
    }

    public long monthlyUsage(String consumerId, YearMonth month) {
        Instant start = month.atDay(1).atStartOfDay().toInstant(java.time.ZoneOffset.UTC);
        Instant end = month.plusMonths(1).atDay(1).atStartOfDay().toInstant(java.time.ZoneOffset.UTC);
        Long count = jdbc.queryForObject("""
                SELECT COUNT(*) FROM usage_ledger
                WHERE consumer_id = ? AND occurred_at >= ? AND occurred_at < ?
                """, Long.class, consumerId, java.sql.Timestamp.from(start), java.sql.Timestamp.from(end));
        return count != null ? count : 0;
    }

    /**
     * The monthly request quota of the plan this consumer is on, read from the shared config
     * tables owned by argus-admin. Empty when the consumer (or its plan) is unknown here.
     */
    public Optional<Long> monthlyQuota(String consumerId) {
        try {
            Long quota = jdbc.queryForObject("""
                    SELECT p.monthly_quota
                    FROM consumers c JOIN plans p ON c.plan_id = p.id
                    WHERE c.id = ?
                    """, Long.class, consumerId);
            return Optional.ofNullable(quota);
        } catch (EmptyResultDataAccessException notFound) {
            return Optional.empty();
        }
    }
}
