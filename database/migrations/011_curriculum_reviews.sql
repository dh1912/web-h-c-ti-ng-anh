CREATE TABLE IF NOT EXISTS curriculum_draft_reviews (
 unit_id TEXT NOT NULL,
 revision INTEGER NOT NULL,
 decision TEXT NOT NULL CHECK(decision IN ('approved','rejected')),
 reason TEXT NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000),
 reviewer_id BIGINT NOT NULL REFERENCES users(id),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(unit_id,revision),
 FOREIGN KEY(unit_id,revision) REFERENCES curriculum_draft_revisions(unit_id,revision)
);