CREATE TABLE IF NOT EXISTS usage_ledger (
    event_id    UUID PRIMARY KEY,
    consumer_id VARCHAR(255) NOT NULL,
    route_id    VARCHAR(255),
    method      VARCHAR(10),
    status      INTEGER,
    latency_ms  BIGINT,
    occurred_at TIMESTAMP WITH TIME ZONE NOT NULL,
    recorded_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX idx_usage_consumer_time ON usage_ledger (consumer_id, occurred_at);
