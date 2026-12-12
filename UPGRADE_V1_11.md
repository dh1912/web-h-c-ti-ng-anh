# Lingua v1.11 - editorial review

Base: 11e583a1e1b729db3254e1b6e26c153981d41611 (v1.10).
Both v1.10 GitHub workflows passed; local JSX line coverage 91.51%.

- Separate reviewer allowlist (LINGUA_REVIEWER_EMAILS), in addition to verified email and LINGUA_ADMIN_EMAILS. No real account permissions changed.
- Review decisions are immutable and revision-specific; self-review, stale revision and duplicate decision are rejected. Reason and reviewer identity are stored. History shows the latest 50 revisions.
- Approved export is a JSON proposal preview containing only latest approved revisions. A newer draft invalidates inclusion of the older approval. No publish endpoint, grading changes, learner data changes or live curriculum modification.
- Additive idempotent migration 011_curriculum_reviews.sql; apply 010 and 011 in sequence only on an approved isolated staging database after 000-009.
- Local: 98/98 Node tests, line coverage 94.64%, branch 85.04%, function 89.74%; lint, build, curriculum count and exam-bank distribution gates passed. Focused Edge admin tests 2/2 pass. Full React regression and hosted CI require separate verification.
- Still outstanding: editing vocabulary/exercise content, release-time content versioning and rollback, expert review, hosted admin acceptance and production deployment. No production change.
