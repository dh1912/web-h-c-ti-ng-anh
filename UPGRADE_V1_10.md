# Lingua v1.10 - curriculum editorial drafts

Base: 567f5eae8ee82616389a4120d67556f19a45543d (v1.9, both GitHub CI and native smoke passed; local JSX line coverage 91.13%).
Branch: improve/lingua-v1.10-admin.

## Scope
- Server-authorized catalog and draft editing requires an authenticated account with verified email in the existing server-only LINGUA_ADMIN_EMAILS allowlist. No accounts are granted privileges by this change.
- The editor can filter units and save proposed titles and editorial notes, with immutable unit IDs, append-only database revisions, editor ID and server timestamp. Compare-and-swap prevents concurrent stale writes. Invalid input is rejected, saves are rate limited, and the current draft is retained on an API error.
- Drafts do not change the published curriculum, exercise answers, XP, learner data or grading. No publish endpoint or automatic deployment is included. Older draft revisions remain in the database; the UI currently shows only the latest revision.
- Migration 010_curriculum_drafts.sql is additive and idempotent. For staging with LINGUA_AUTO_SCHEMA=false, apply it to the isolated staging database after confirming migrations 000-009. Keep production unchanged. Do not configure a real admin until email verification and authorization are approved.
- Native smoke enabled for v1.10.

## Local verification
- ESLint, production build, exam-bank distribution check, curriculum count gates passed.
- Node coverage gate passed, 97 tests, lines 94.50%, branches 84.87%, functions 89.62%.
- Isolated PGlite integration tests cover unauthenticated, unverified, non-allowlisted, mismatched account, malformed input, stale writes, competing writes, version history and revocation. Migration replay includes migration 010.
- Focused mocked production-mode Edge test covers list/filter/edit/save/conflict/reload and unchanged published title.
- Full browser/React coverage and GitHub CI remain separate acceptance gates. No actual hosted admin write, staging migration, or production deployment has been performed.

## Remaining
Full vocabulary/exercise editing, editorial review/approval and publish workflow with content versioning, rollback, expert quality review, live email, hosted acceptance and other project-wide production gates remain outstanding.
