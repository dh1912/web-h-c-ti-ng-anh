# Lingua release candidate: acceptance checklist

Branch: improve/lingua-production-readiness

Scope: hardening the existing React/Vite/Node/Neon/Capacitor project, not rewriting it or deploying to production.

## Local verification
Run all of these against the same checkout:
- npm ci
- npm run lint
- npm run build
- npm test
- npm run test:e2e
- npm run test:pwa
- npm audit
- npx cap --version
- npx cap copy android (asset-copy check only, not native compilation)

## Security and regression coverage
- Static server confined to dist; loopback only; reject unknown API routes.
- Account-scoped progress, legacy local copy retained, backup/export, demo restore.
- JSON validation and compare-and-swap revision, concurrent writes.
- Server score verification, idempotent attempt IDs, locked-unit checks.
- Bcrypt, hashed session/recovery tokens, session expiry, revocation, per-email rate limits.
- AI session check, per-minute/per-day limits, source display and fallback, server-only production credentials, browser origin checks.
- General and IT vocabulary, no skipped review cards, no repeated XP for the same lesson exercise, active-time tracking, band-based placement advice.
- Versioned PWA precache, offline browser regression, mobile viewport.
- Additive migrations and repeat-run checks.

## Production gate (must not mark PASS without evidence)
- [ ] Separate Neon staging and verified production backup.
- [ ] Migration and full online browser E2E against staging.
- [ ] Real AI provider and quota/cost checks.
- [ ] Deployment and security headers on HTTPS.
- [ ] Native Android/iOS builds and microphone testing on devices if required.
- [ ] Review remote CI run and branch protections before merging.

See DEPLOYMENT.md for limitations and safe rollout steps.

## Recorded local run (Windows, Node 22.23.3, 2026-12-10)
- Clean lockfile install (npm ci --ignore-scripts): PASS.
- npm run lint: PASS, no reported issues.
- npm run build: PASS; non-blocking Lucide bundler directive warnings remain.
- npm test: 22/22, including 8 PostgreSQL integration subtests (PGlite).
- npm run test:e2e: 4/4 (Edge, isolated demo browser contexts).
- npm run test:pwa: 1/1 (Edge, offline reload at 390x844).
- npm audit --audit-level=low: 0 reported vulnerabilities (including dev dependencies).
- Capacitor 8.6.3; cap copy android: PASS. Not an APK build.
- Neon, real AI provider, online production E2E and native compilation are not verified. No live data was migrated.
- Dependency overrides for Capacitor CLI's tar and glob are scoped; native compilation and template creation remain staging checks.

## Typography and product verification (2026-12-10)
- Be Vietnam Pro (Latin, extended Latin, Vietnamese, weights 400–800) and Noto Sans Variable are bundled through Fontsource; no external CDN needed. Font licenses are included.
- Browser CDP confirmed the Vietnamese sample and curriculum IPA characters use bundled custom fonts without system fallback. Main UI sizes use rem; Vietnamese messages and selected teaching terms were revised.
- All text assets pass UTF-8 and common encoding-corruption regression tests. This does not prove every sentence is linguistically perfect.
- Product Playwright suite: 6/6; six main screens at 1440x900, 768x1024, 390x844, and 320x640; enlarged type and dark-mode checks on Profile; all 24 units and 120 exercises in General and IT English completed in demo mode (1800 XP).
- Final npm run verify: exit 0; 24/24 unit/integration, 4/4 demo E2E, 1/1 PWA offline, 6/6 product tests. npm audit: 0 reported vulnerabilities. Build retains two non-blocking Lucide directive warnings.
- Prior CI for bc82365: completed successfully (run 48583464886). New product checks are included in CI; the new remote run must be confirmed separately.
- No real Neon staging, AI credentials, native SDKs or public deployment were available. Browser viewport emulation is not native device testing. Production gate remains open; no live user data changed.
