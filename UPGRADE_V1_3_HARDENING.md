# Lingua v1.3 hardening ? 2026-12-11

## Changes
- Learning progress, archives and pending activities use IndexedDB. Legacy localStorage progress is imported once per identity and retained. UI preferences and legacy demo authentication still use localStorage.
- Placement and vocabulary review events queue offline, retry online and use stable event IDs for idempotency. XP remains server verified.
- Revision conflicts retain the local copy; Web Locks coordinate compatible tabs. Online backup restore reconciles learning progress without importing claimed XP or scores. Pending event export is not an event import.
- Email verification/reset APIs and UI use hashed, expiring, single-use tokens, rate limiting and Resend; configure RESEND_API_KEY and LINGUA_MAIL_FROM on the server only. Existing recovery code remains available.
- Active device session list and session revocation UI/API.
- Shared answer normalization and explicitly accepted alternative answers. This is not unrestricted semantic grading.
- Streaks derive from activity dates, and learning statistics include unit completion, scores, review and study time.
- Independent server-graded assessment sends no correct answers in its client payload. Dedicated sample bank stays out of client assets. It is not a high-stakes exam or CEFR certificate; source repository access exposes the sample bank.
- Optional structured request logging (LINGUA_REQUEST_LOGS=true) emits service, method, status and duration without personal data or secrets.

## Reproducible local acceptance
Production build, lint, exam bundle check, 53 unit/integration, 6 E2E, 1 PWA, 6 product, 4 sync UI tests PASS (70 tests total). npm audit reported zero vulnerabilities at time of run. Node coverage (loaded source modules, excluding tests) 92.42% lines, 78.55% branches, 82.95% functions; CI enforces 90% lines. This is not whole React UI coverage.
Local isolated PostgreSQL load: 50 users, 150 requests, zero failed workflows, P95 341 ms, max 345 ms. Reproduce using npm run test:load:local. This is not a hosted Neon/Vercel benchmark.

## Release gates
Apply 008_account_security.sql and 009_exam_sessions.sql only to the isolated staging database after verifying 000?007. Set LINGUA_AUTO_SCHEMA=false. Retain existing production and legacy browser data. Do not roll back by deleting new tables; redeploy the previous compatible version if required.
Real HTTPS authenticated multi-device and 50-user hosted load tests are not yet verified; existing multi-tab/device and backup tests use a simulated API. Email delivery and full token lifecycle/session revocation acceptance need provider credentials and independent end-to-end tests. AI Gateway live test returned HTTP 403 requiring a payment method; no billing changes made. AI mock/fallback tests pass. Structured logging is not a complete alerting/SLA monitoring system. Authenticated offline reload is subject to session/connectivity and IndexedDB quota/eviction constraints.
