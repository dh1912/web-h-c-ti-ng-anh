# Lingua v1.4.1 / v1.5 — Learning Engine increment

Base: 6415ac9578bfa15bff03f20218098bc11363c21e
Branch: improve/lingua-v1.5-learning-engine

## Curriculum and learning engine
- Added one General and one IT unit per CEFR band (12 new units, 60 vocabulary entries, 60 exercises). Total 36 units, 300 vocabulary entries, 180 exercises. All original 24 unit objects compare equal to the previous commit. Retain IDs, prerequisite order and the five-exercise grading contract.
- Pinned ts-fsrs 5.4.2 for Node 22 compatibility; 90% desired retention, daily scheduling, no fuzz. Persist serialized stability/difficulty/card data; preserve legacy due dates until reviewed. Legacy aggregate history cannot reconstruct original FSRS state.
- Difficulty-adaptive ordering within the existing balanced 20-question placement pool; unchanged server grading contract. Not calibrated CAT.
- Personal next-unit/weakest-score recommendation, per-question last practice outcome, review of incorrect answers, difficult-word list, practice skill counts and per-track end-band quizzes in LearningLab. Practice metrics are client-reported, not official certification or speaking assessment. End-band quiz is formative and awards no XP.
- IndexedDB preference migration for theme, text scale and PWA installation. Old browser data retained. Preserve rejected stale snapshots in archives; merge practice outcomes by latest timestamp. Legacy demo authentication still uses localStorage.
- No database migration, production deployment, or changes to existing account credentials.

## Verified local acceptance
- npm run verify PASS: 58 unit/integration + 6 E2E + 1 PWA + 6 product + 4 sync UI + 11 frontend = 86 tests. All 36 units and 180 exercises traversed; Vietnamese and IPA glyph tests and widths 320/390/768/1440 pass.
- Final Node coverage run (after stale snapshot regression): 92.73% lines, 80.04% branches, 85.08% functions.
- React source instrumentation (Istanbul, JSX source files including unexecuted files with zero counters): npm run test:react-coverage PASS 27/27 browser tests. 292/398 lines (73.36%), 706/1185 statements (59.57%), 206/371 functions (55.52%), 555/920 branches (60.32%). Counters collected at end of page test; earlier navigations may be underrepresented. Full UI coverage target 90% NOT reached. Reports in .react-coverage/summary.json (ignored); instrumentation only under explicit test environment flag.
- Production build and server-only exam bundle check PASS. npm audit: zero reported vulnerabilities.
- Local isolated PGlite HTTP load: 50 users, 150 requests, zero failed workflows, P95 393 ms, max 397 ms. Not a hosted 50-user benchmark.

## Remaining acceptance
Need authentic hosted multi-device/registration/restore/load workflows, email provider delivery, live AI provider access, alerting, complete localStorage retirement, calibrated placement/adaptation, broader pedagogical content review and target curriculum scale, deeper frontend decomposition, React coverage 90%, and device/manual accessibility acceptance. No claim of 100% P0/P1 closure. Keep staging protection in place and production untouched.
