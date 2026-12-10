-- Additive: freeze existing balances and unit credits. No progress rows are modified.
BEGIN;
CREATE TABLE IF NOT EXISTS xp_baselines (
 user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
 legacy_progress JSONB NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO xp_baselines(user_id,legacy_progress)
 SELECT user_id,progress FROM learning_progress ON CONFLICT(user_id) DO NOTHING;
COMMIT;
