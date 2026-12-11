BEGIN;
CREATE TABLE IF NOT EXISTS study_sessions (
 user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 event_key TEXT NOT NULL, study_day DATE NOT NULL,
 seconds INTEGER NOT NULL CHECK(seconds BETWEEN 1 AND 86400),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY(user_id,event_key)
);
CREATE TABLE IF NOT EXISTS exercise_attempts (
 user_id BIGINT NOT NULL, attempt_id UUID NOT NULL,
 question_index INTEGER NOT NULL CHECK(question_index>=0),
 correct BOOLEAN NOT NULL,
 PRIMARY KEY(user_id,attempt_id,question_index),
 FOREIGN KEY(user_id,attempt_id) REFERENCES lesson_attempts(user_id,attempt_id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS placement_attempts (
 user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 event_id UUID NOT NULL, level TEXT NOT NULL,
 score INTEGER NOT NULL CHECK(score BETWEEN 0 AND 20),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY(user_id,event_id)
);
CREATE TABLE IF NOT EXISTS vocabulary_reviews (
 user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 event_id UUID NOT NULL, word TEXT NOT NULL, correct BOOLEAN NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), PRIMARY KEY(user_id,event_id)
);
COMMIT;
