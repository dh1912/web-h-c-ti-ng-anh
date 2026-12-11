-- Additive verified activity awards; one award per account and event key.
BEGIN;
CREATE TABLE IF NOT EXISTS learning_awards (
 user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 event_key TEXT NOT NULL,
 points INTEGER NOT NULL CHECK(points BETWEEN 0 AND 20),
 details JSONB NOT NULL DEFAULT '{}'::jsonb,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(user_id,event_key)
);
COMMIT;
