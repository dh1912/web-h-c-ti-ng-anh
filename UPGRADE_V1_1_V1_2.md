# Lingua v1.1 / v1.2 upgrade and staging gates

## Implemented
- Account-scoped pending progress journal (localStorage): revision, snapshot, writer identity; no automatic cross-account import.
- Reconnect retries with exponential backoff, explicit conflict panel, conservative merge (max time, union vocabulary, newest review date); server scores and XP prevail. The local copy can be exported. Conflicting local preferences and other non-merged fields remain in backups.
- Session restoration distinguishes unavailable server/network from HTTP 401. No offline authentication is implied.
- XP baseline migration 005 preserves existing balances and credited exercises. New authenticated XP derives from the maximum verified lesson score for each unit, with prior credits deducted. Client XP is ignored on writes. Demo XP remains unchanged. Placement and review XP are not newly awarded for authenticated users until server-backed events are implemented. Client-visible answer keys remain appropriate for practice, not for high-stakes exams.
- Network rate limit: 60 authentication attempts per 15 minutes, plus existing 10 per email; uses the local peer IP or validated Vercel forwarded IP. Verify the trusted header on actual deployment and add edge/WAF limits for distributed attacks.
- /api/health reports database/migration readiness without exposing credentials.
- Optional retention SQL is a preview only; cleanup statements are commented out and must be approved by the database owner.
- Modules: server/xp-ledger.js, server/client-ip.js, src/utils/sync-journal.js, api/health.js.

## Safe rollout
1. Do not merge or deploy this branch to the existing public environment until staging is accepted. Back up production and verify restore.
2. Create a separate Neon database or branch and use distinct Vercel Preview secrets. Avoid copying sensitive data unless authorized.
3. Apply migrations 000–005 in lexical order. 005 only creates a table and snapshots legacy balances; it does not update or delete old progress. Run before serving the new code.
4. Set VITE_AUTH_MODE=production and DATABASE_URL on Preview only; set LINGUA_AUTO_SCHEMA=false after migrations. Configure supported AI models and quotas only if credentials are available.
5. Verify HTTPS and /api/health (200 only after migrations), authenticated E2E, concurrent devices, offline/reconnect, pending recovery, legacy XP, real AI fallback/quota and costs, browser compatibility, load and error monitoring.
6. Confirm Preview deployment isolation and GitHub Actions success; only then consider production rollout and rollback.

## Limitations
The journal is persistent localStorage, not yet IndexedDB; it cannot guarantee storage capacity or prevent simultaneous same-origin tab races. It preserves divergent copies when observed and exposes export. Conflict merge is intentionally conservative, not a full event-sourced reconciliation. It does not queue unanswered or unsubmitted lesson grades for offline verification. Full browser production E2E, real Neon, real provider, email verification/reset delivery, distributed rate limiting, native builds, load testing and deployed monitoring remain open. The local test environment is not staging.

## Recorded acceptance (2026-12-10)
- Production-mode build (VITE_AUTH_MODE=production): PASS, compile only.
- npm run verify: exit 0; unit/integration 34/34, demo E2E 4/4, PWA 1/1, product 6/6 = 45 reported passing tests.
- Product suite covers all 24 units and 120 exercises, Vietnamese and IPA custom fonts, and four responsive widths.
- npm audit --audit-level=low: 0 reported vulnerabilities.
- PostgreSQL PGlite integration: legacy XP migration, tampering rejection, repeated awards, rate limits, readiness, and retention of existing progress passed.
- Pending journal, conservative merge, retry delay and cross-writer backup unit tests passed. Real authenticated two-browser/offline E2E was not executed; the fixture-creation tool call was blocked. No real Neon database or Vercel project was configured. No live migration or deployment performed.

## Follow-up: durable offline storage and verified learning awards (2026-12-11)
- IndexedDB mirrors the account-scoped pending snapshot, archives divergent copies, and stores queued lesson attempts; localStorage remains the compatibility layer. No legacy localStorage key is removed by this migration.
- Offline lesson submissions are retained until server verification; replay uses the same attempt ID. The app retries queued work on reconnect and periodically while an authenticated session is active. An offline reload does not authenticate a user without a valid server session. Placement and recall submissions still require connectivity.
- Migration 006_learning_awards.sql is additive. XP for placement and vocabulary recall is granted once per event key, preserving previously credited activity. This is self-study verification, not exam-grade anti-cheating; answer keys remain client-visible.
- Production-mode compile: PASS. Full npm run verify: exit 0; 39/39 unit/integration, 5/5 E2E, 1/1 PWA, 6/6 product, 2/2 production-mode UI with mocked API = 53 passing reported tests. HTTP adapter and real PostgreSQL SQL semantics were exercised with PGlite, not Neon. npm audit: 0 reported vulnerabilities.
- Real Neon staging, Vercel Preview, live AI, full authenticated browser-to-server E2E, email verification/delivery, load tests and native device tests remain release gates. User confirmed connecting Neon and Vercel, but their management actions were not accessible during this run. No live data or deployments were changed.
