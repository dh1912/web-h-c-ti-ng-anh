BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified_at TIMESTAMPTZ;
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS device_label TEXT NOT NULL DEFAULT 'Phiên cũ';
CREATE TABLE IF NOT EXISTS email_tokens (
 user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 purpose TEXT NOT NULL CHECK(purpose IN ('verify','reset')),
 token_hash CHAR(64) NOT NULL,
 expires_at TIMESTAMPTZ NOT NULL,
 PRIMARY KEY(user_id,purpose)
);
COMMIT;
