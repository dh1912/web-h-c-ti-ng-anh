# Lingua v1.6 — quality and skills staging candidate

Base: 6e12e60a3f9770f62463f783b53b430fcafd1bfb. Branch: improve/lingua-v1.6-quality-skills.
No production database changes, schema changes, dependency replacement or secret changes.

## Implemented and verified locally
- 120 units, 1800 original graded questions, 3254 vocabulary entries, 2467 normalized distinct headword strings (not a linguistic lemma count). 854 appended entries; all 2400 original entries and all original unit metadata and exercise arrays verified by deep equality against base (excluding the new pronunciation label).
- Reproducible generators, four curriculum acceptance gates, structural audit: zero structural errors, 1506 editorial flags. Independent editorial review and CEFR calibration still needed.
- Skill Studio: 12 scenarios, reading comprehension, listening dialogue with browser TTS, transcript visibility, speaking transcript similarity (not phoneme accuracy), writing form checklist (not semantic grading). No verified XP awarded.
- FSRS retention preference, daily plan and provisional Rasch-style adaptive selection. No fitted IRT parameters.
- Fixed contradictory 1 MB progress limit; real isolated PostgreSQL-compatible PGlite API test >1 MB. Server maximum still bounded. No claim that all remaining P0/P1 issues have been resolved.
- Optional server-only private exam bank, 90 public sample items, track/band modes, deny-by-default validation. Not a private certified assessment in staging; no private bank provisioned.
- Lexical curriculum retrieval for AI tutor with bounded teaching excerpts and reference identifiers; no answer keys in retrieval. Live provider not configured/verified.
- Read-only curriculum admin endpoint and UI with exact allowlist, default deny. No admin allowlist set on staging, no curriculum write operations.
- New design components and accessibility tests.
- Local verify exit 0: 81 Node tests, 8 E2E, 1 PWA, 17 product, 4 sync UI, 20 frontend = 131 passes. Product traverses all 120 units/1800 graded questions. Sync UI uses simulated API. Node coverage lines 93.87%, branches 82.00%, functions 89.03%.
- Local HTTP load: 50 isolated users, 150 requests, zero failed workflows, p95 431ms, max 435ms. This is NOT a hosted authenticated load test.
- npm audit: 0 vulnerabilities reported. Production build and dedicated exam bundle check pass. Vite warns about large main chunk (~969 kB, ~276 kB gzip) and lucide directives.
- Capacitor web asset copy succeeded for Android and iOS. Android JDK/SDK and Apple Xcode unavailable locally. Native signing, APK/IPA builds, physical-device audio, and native production sync not verified.
- Current React coverage measurement is separate; target 90% must not be claimed until exact-source report passes.
- Remaining: full security review, editorial/phonetic/CEFR validation, genuinely distinct assessment items/private bank, live AI/email, content-level writing feedback, actual acoustic pronunciation metrics, fitted CAT/IRT, admin editing and role provisioning, actual HTTPS authenticated load, device-native builds and testing.

## Operations
Use staging only. Do not promote to production until remaining gates pass. Optional server-side environment variables LINGUA_EXAM_BANK_JSON and LINGUA_ADMIN_EMAILS require approved private data/configuration. Leave unset rather than invent credentials or grant access. Existing provider configuration remains unchanged.
