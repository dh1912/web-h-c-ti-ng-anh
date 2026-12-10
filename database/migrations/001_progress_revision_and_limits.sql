-- Additive migration. Back up the database and run against staging first.
BEGIN;
ALTER TABLE learning_progress ADD COLUMN IF NOT EXISTS revision BIGINT NOT NULL DEFAULT 1;
CREATE TABLE IF NOT EXISTS auth_rate_limits (
  bucket TEXT PRIMARY KEY, window_start TIMESTAMPTZ NOT NULL, calls INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tutor_quota (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  window_start TIMESTAMPTZ NOT NULL, calls INTEGER NOT NULL
);
COMMIT;
