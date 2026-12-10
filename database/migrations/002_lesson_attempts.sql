BEGIN;
CREATE TABLE IF NOT EXISTS lesson_attempts (
 user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 attempt_id UUID NOT NULL, unit_id TEXT NOT NULL,
 score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 100),
 correct_count INTEGER NOT NULL CHECK(correct_count >= 0),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(user_id,attempt_id)
);
CREATE INDEX IF NOT EXISTS lesson_attempts_user_unit_idx ON lesson_attempts(user_id,unit_id);
COMMIT;
