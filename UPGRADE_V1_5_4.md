# Lingua v1.5.4 — longer assessments and curriculum

Base: 55f2b1bff2fbebb7ed7848818c1bb6e99b1e4c5c
Branch: improve/lingua-v1.5-learning-engine

- Added 12 U7 units, 180 vocabulary entries and 180 independently authored graded exercises (15 per new unit). Total 84 units, 900 vocabulary entries, 540 graded exercises, 1,715 generated formative vocabulary items. Do not count formative items toward the 1,800 graded target.
- All 72 previously published unit objects compare equal to the base commit. The new U7 units alone have 15 graded exercises; previous five-answer attempts remain valid. Offline queue validates length against the exact catalog. Server grader already uses catalog length; no database migration is needed. Demo extended-assessment XP is score-improvement based, with the existing 50 exercise XP and 25 completion XP maximum.
- Added explicit reading-comprehension skill and exercise labels, accepted-answer variants, and labels for capstone selectors.
- Added regression tests for extended assessment length, offline idempotence, score-based XP, reading statistics, guest backup/restore/reset, and capstone switching/stopping.
- Local full verify: 68 Node tests, 8 E2E, 1 PWA, 6 product, 4 sync UI and 18 frontend (105 tests total). All 84 units / 540 graded exercises completed in Edge; fonts and responsive widths passed. Node line coverage 93.09%, branch coverage 80.66%, function coverage 86.83%.
- Previous exact commit CI passed, with React JSX source line coverage 76.64%, statements 61.47%, functions 57.89%, branches 63.97%. Previous CI isolated local load test: 50 users, 150 requests, 0 failed workflows, P95 283 ms. These are prior-revision measurements, not evidence for this new commit or hosted load.
- Remaining release gates: 120 units/2,400 vocabulary/1,800 graded exercises, current React JSX coverage >=90%, human linguistic review, verified HTTPS authenticated workflows, live email/AI providers, hosted load, application alerts and real-device/manual accessibility. Preserve staging protection and production data.
