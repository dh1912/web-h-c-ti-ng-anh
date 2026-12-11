BEGIN;
CREATE TABLE IF NOT EXISTS exam_sessions (
 id UUID PRIMARY KEY, user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 questions JSONB NOT NULL, expires_at TIMESTAMPTZ NOT NULL,
 score INTEGER CHECK(score BETWEEN 0 AND 100), submitted_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS exam_sessions_user_idx ON exam_sessions(user_id,created_at);
COMMIT;
