# Lingua v1.5.3 — capstone history and release gates

Base: 2ff19c13453329ddf54ebd9ad03c5a29c2de62fd
Branch: improve/lingua-v1.5-learning-engine

- Added 12 U6 units, 180 vocabulary entries and 60 graded exercises. Total 72 units, 720 vocabulary entries, 360 graded exercises; existing 60 units unchanged. Formative vocabulary bank has 1,387 generated practice items, separate from independently graded exercises.
- Extracted CapstonePractice component. Formative end-band history includes track, level, score and timestamp, retains 200 recent attempts, merges by attempt ID, and awards no XP. Per-question results feed the mistake notebook; generated vocabulary practice contributes to vocabulary statistics. Fixed duplicate React keys discovered by regression testing.
- Offline tutor UI regression verifies unavailable service falls back to a clearly labelled rule-based response without external API credentials or charges.
- Added strict npm run acceptance:targets. It checks curriculum counts and React line coverage against a source digest; a stale or missing report cannot pass. This is not a complete production acceptance gate.
- Local: 65 unit/integration, 8 E2E, 1 PWA, 6 product, 4 sync UI pass; initial frontend run found a duplicate-key regression, fixed and reran 16/16 frontend cases, plus 3/3 repeated regression checks. Total 100 distinct cases passed across these runs. Node line coverage 93.07%, branches 80.37%, functions 86.67%. Production build, dedicated exam-bank exclusion, dependency audit (zero reported vulnerabilities) pass.
- No production data or schema changes. Staging protection retained. ChatGPT hourly read-only monitoring task created for deployment/CI/runtime errors; not an in-app alerting service and first scheduled run has not yet been verified.
- Remaining: 120 units, 2400 vocabulary entries, 1800 graded exercises, editorial review, React coverage 90%, authenticated hosted multi-device/load testing, live email and AI providers, application-native alerts, manual device/accessibility acceptance. No claim of 100% project completion.
