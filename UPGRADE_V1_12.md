# Lingua v1.12 — Editorial content drafts

Base: v1.11 commit 0cfad2722debc5012b249e2c53ce921839938edf.
Branch: improve/lingua-v1.12-content-drafts.

## Scope

- Verified administrators can load the immutable source snapshot for a unit.
- Vocabulary edits are limited to IPA, meaning and example; the source headword and index remain unchanged.
- Exercise edits are limited to prompt, answer and answer choices/accepted alternatives; exercise type and index remain unchanged.
- SHA-256 of the source unit prevents saving a proposal against a changed source version.
- Content is bounded, structurally validated, stored as JSONB per draft revision and included in history and reviewer-approved proposal exports.
- Metadata-only revisions retain the previous content. Restoring an older revision creates a new draft revision; it does not rewrite history.
- Reviewer approval remains separate, immutable and revision-specific. There is no publish endpoint.

## Database

Additive migration: database/migrations/012_curriculum_content.sql.
It adds a nullable JSONB content column to curriculum_draft_revisions. API startup also performs the idempotent ADD COLUMN IF NOT EXISTS check. Migration tests apply 000–012 twice and verify learner records remain unchanged.

## Verified locally

- Node tests: 100/100 pass.
- Overall Node line coverage: 94.78%.
- server/editorial-content.js: 100% line coverage.
- ESLint: pass.
- Production Vite/PWA build: pass.
- Curriculum gates: 120 units, 3,254 vocabulary entries, 2,467 distinct headwords, 1,800 graded exercises.
- Exam distribution check: pass; private exam bank absent from five client JS assets.
- Edge admin UI: 3/3 tests pass, including editing indexed content and restoring an earlier revision.
- React JSX line coverage: 92.03% (target 90%).`n- React/browser coverage workflow: 67/67 tests pass (54 product flows + 13 sync UI flows, including all 3 editorial tests).`n- Release-target acceptance: pass.`n- GitHub Lingua CI and Native build smoke: running at the time of this report.

## Safety boundary

All content changes remain editorial proposals in PostgreSQL. No official course JSON, learner progress, XP, assessment results, production database or live curriculum was changed. Do not apply the migration to production or publish any proposal without a separate reviewed release workflow.
