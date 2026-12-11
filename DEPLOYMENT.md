# Lingua: deployment and data-safe upgrade

## Requirements
- Node.js 22 or later, npm, Git.
- Vercel for the hosted web/API, Neon PostgreSQL for server accounts.
- Android SDK/JDK and a Mac with Xcode are separate requirements for native builds.

## Local development
- `npm ci`
- `npm run dev`: local demo (accounts and progress on this device).
- `npm run dev:full`: build and serve the app plus Node API on loopback port 4174.
- `npm run lint`, `npm run build`, `npm test`.
- `npx playwright install chromium`, then `npm run test:e2e` and `npm run test:pwa`.
- On Windows with Edge installed, set `$env:PW_CHANNEL='msedge'` to use Edge instead.
- `npm audit`: review the complete dependency tree, including development tools.

The unit/integration suite uses an isolated embedded PostgreSQL (PGlite) and a stub AI provider. It does not need Neon or a real AI key. The Playwright demo tests use temporary browser contexts, not existing user profiles.

## Upgrade safely: do not point preview at production data
1. Back up the existing Neon database using the owner's approved backup mechanism. Verify that the backup can be restored. Do not export private user data into Git.
2. Create a separate staging database/Neon branch. Set Preview environment variables to staging only. Review its data access and privacy settings.
3. Apply all SQL migrations in database/migrations in lexical order (000 through 009 for this release). They are additive and tested in PGlite. No migration drops a table or deletes learning progress.
4. Set server-only `DATABASE_URL`, optional `OPENAI_API_KEY` and `OPENAI_MODEL` or `GEMINI_API_KEY` and a supported `GEMINI_MODEL`. Configure `VITE_AUTH_MODE=production` for the browser build. Set `LINGUA_AUTO_SCHEMA=false` after migrations have been applied and use a least-privilege runtime database role.
5. Optional server AI limits: `TUTOR_DAILY_USER_LIMIT=100`, `TUTOR_DAILY_GLOBAL_LIMIT=1000`. These count requests, not tokens or dollars. Also configure provider-side billing controls.
6. Deploy the branch to staging using the Vercel configuration; verify HTTPS cookies, registration/login/logout, password change, recovery code, grade submission, two-browser progress conflict, AI response/fallback, and PWA updates.
7. Roll out frontend and backend together. The new progress protocol requires email and revision and does not accept old clients' blind writes. Old clients should refresh to the new build before resuming synchronization. Never migrate the production database until staging and backup checks pass.

## User data and recovery
The shared legacy localStorage key `lingua-progress-v1` is retained without automatically assigning it to an account. New local data is keyed by normalized account email or guest. Export from the Profile page; a legacy copy can be exported in guest mode. Demo-mode import accepts only records matching the active identity (or guest legacy data) and preserves the current copy before replacing it. In production a revision mismatch returns 409 and pauses sync; the local copy is retained, backed up on reload, and can be exported for manual reconciliation. It is not silently merged into the server account. New servers verify lesson scores; existing scores remain legacy data. Production reset is intentionally not exposed. Recovery uses a pre-generated single-use code; this is not email verification or email password reset. If the user did not save a recovery code, there is no automatic recovery route. Changing a password invalidates the existing recovery code and other sessions.

Saved browser AI credentials from older versions are intentionally cleared to remove persistent secrets. Demo personal provider keys are kept only in memory and must be entered again after a reload. Hosted production uses server credentials only.

## Known release boundaries
- PGlite validates SQL and API logic but does not validate the Neon network driver, Vercel deployment environment, or HTTPS cookie configuration. Staging is required.
- Lesson grades are recalculated by the server, and unverified unit score increases are rejected. This is a self-study product, not a secure exam: answer keys remain available to the client for feedback/offline practice; New authenticated lesson XP is server-derived; placement and review metrics remain client-managed. Existing progress is retained.
- Recovery-code functionality does not verify email ownership. Real email verification/reset would require an approved email provider. Add edge/WAF anti-abuse rules for broader distributed attacks.
- PWA supports offline cached learning in guest/demo mode. Authenticated server-grade submission and cloud synchronization require connectivity.
- Native Capacitor projects are present. Mobile browser/PWA is the supported online route until Android and iOS builds, microphone behavior, and secure native backend connectivity are verified. No APK/IPA or store acceptance is implied.
- A rule-based tutor is the fallback, not an LLM. Provider model availability, cost, and latency must be verified in staging.

See UPGRADE_V1_1_V1_2.md for the next release gates.


## v1.3 hardening
See UPGRADE_V1_3_HARDENING.md for the latest storage, security, testing and deployment notes. Its release boundaries supersede older descriptions above.
