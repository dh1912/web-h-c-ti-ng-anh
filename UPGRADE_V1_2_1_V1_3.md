# Lingua v1.2.1 / v1.3 — data integrity increment

Branch: improve/lingua-v1.2.1-v1.3
Base: 290ee5087434c407ee7c4de56f9928ca5641ed9c

## Changes
- Canonical progress returned by PUT; client adopts the server snapshot when no newer local edit is pending.
- Placement-only XP and latest verified placement level are restored even without a learning_progress row.
- Study timer assigns session IDs; conflict merge unions events and preserves legacy aggregate minutes conservatively.
- Pending upload awaits IndexedDB transaction and uses a per-account Web Lock when available; localStorage compatibility/fallback remains.
- Migration 007 adds study_sessions, exercise_attempts, placement_attempts, vocabulary_reviews. Study history and revision commit together. Exercise correctness is stored with the submitted lesson attempt. Old attempts are not fabricated/backfilled.
- Vocabulary is credited on completed lesson rather than first correct exercise. Invalid AI input is checked before quota consumption.
- Node coverage report is available via npm run test:coverage and CI.

## Acceptance and rollout
43 unit/integration tests passed with the coverage runner, including placement-only XP, canonical response, independent/replayed sessions, new history rows and repeated migrations. Coverage report includes test files: 81.60% lines, 84.06% branches, 85.90% functions; it is not a frontend coverage report.
Apply migration 007 to the isolated lingua-staging project only, before deploying the new branch. No production data or legacy table may be deleted. Existing historical study minutes have no session IDs and cannot be reconstructed exactly.

## Remaining gates
IndexedDB remains a mirrored store with localStorage fallback; not a complete localStorage removal. Web Locks serialize supported browsers' uploads but do not guarantee every possible cross-tab editing race. Study event duration and other non-score statistics remain client reported. Event history currently stores final grade correctness, not every retry; vocabulary recall history records verified submissions, not all offline self-ratings. No formal exam mode, alternate-answer engine, verified email, email reset delivery, device session UI, offline placement/review outbox, online backup import, real AI provider integration, production monitoring or authenticated HTTPS E2E is claimed. Load testing must be run against an explicitly isolated authorized environment and must not bypass deployment protection.

## Local acceptance
npm run verify: exit 0 (43 unit/integration + 5 E2E + 1 PWA + 6 product + 2 sync UI = 57 passing tests). npm audit: 0 reported vulnerabilities. Browser tests include 24 units/120 exercises and bundled Vietnamese/IPA fonts.
