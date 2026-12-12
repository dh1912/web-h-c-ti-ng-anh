CREATE TABLE IF NOT EXISTS curriculum_draft_revisions (
 unit_id TEXT NOT NULL,
 revision INTEGER NOT NULL CHECK(revision > 0),
 title TEXT NOT NULL CHECK(char_length(title) BETWEEN 1 AND 160),
 note TEXT NOT NULL CHECK(char_length(note) BETWEEN 1 AND 2000),
 editor_id BIGINT NOT NULL REFERENCES users(id),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(unit_id,revision)
);