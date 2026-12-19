-- Chạy một lần trên database của NEXUS.
CREATE TABLE IF NOT EXISTS rate_limit_hits (
  key        text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS rate_limit_hits_key_time_idx ON rate_limit_hits (key, created_at);
