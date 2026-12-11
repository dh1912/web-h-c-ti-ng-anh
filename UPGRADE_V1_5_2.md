# Lingua v1.5.2 — curriculum and personalization

Base: bb070ab696934cc3f01ad0b42cfe37630c91b868
CI repair: b3eb4c5efa58bdca9a5936fb78b06dac46f29730
Branch: improve/lingua-v1.5-learning-engine

- Fixed a flaky migration/logout regression by awaiting the application's acknowledged logout before reloading. Five repeated Edge cases pass; GitHub run 48799860808 passed.
- Twelve U5 units (120 vocabulary entries and 60 graded exercises). Total 60 units, 540 vocabulary entries, 300 graded exercises. Original 48 unit objects retained.
- Track selection on Dashboard (General/IT) persisted in the account-scoped progress document. Correct track-specific recommendations, per-track completed unit and average score statistics.
- Added an adaptive formative vocabulary bank (1,040 items across the 12 track/band pools). Items are meaning recall and exact-example cloze, deduplicated within each pool; ambiguous meaning prompts and repeated occurrences in examples are omitted. This is generated practice, not independently authored test material or a verified XP source. Latest per-item results persist and merge with existing progress.
- Unit coverage 93.01% lines, 80.44% branches, 86.34% functions. Local PGlite HTTP load: 50 isolated users, 150 requests, zero failed workflows, P95 1185 ms, max 1203 ms (while other tests were running).
- No schema change. No production data writes. Preview protection remains enabled. Metadata-only inspection of staging environment variables found no live email/AI provider configuration.
- Remaining release gates: 120 units/2400 entries/1800 independently graded exercises, complete editorial review, React coverage 90%, actual authenticated multi-device and 50-user HTTPS load testing, live email/AI and automatic alerting. Do not claim 100% completion.

- Full local verify exit 0: 64 unit/integration + 8 E2E + 1 PWA + 6 product + 4 sync UI + 15 frontend = 98 passing tests. All 60 units / 300 graded exercises passed browser traversal. React source coverage for this revision is not yet measured; the previous revision measured 74.93% lines.
