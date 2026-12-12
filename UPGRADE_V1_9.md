# Lingua v1.9 - placement diagnostics

Base: 9f227ecaf73701e008faaa741f398452f2ad3e6d (v1.8).
Branch: improve/lingua-v1.9-placement.

## Implemented
- A validated 20-question diagnostic profile reports correct/total for each of six CEFR bands and the provisional Rasch ability estimate and standard error.
- The result panel is advisory, with an explicit warning that the item difficulties are not empirically calibrated. The existing balanced question selection, server grading, recommended level, XP, and progress persistence contracts are unchanged.
- Diagnostics are calculated from the completed attempt for display in the result modal, not persisted as an official assessment; an offline queued submission does not display this local result panel.
- No changes to curriculum content, IDs, dependencies, database schema, or production settings.
- Native smoke CI includes the v1.9 branch. Android retries up to three times only when a build log indicates HTTP 429/rate limiting; terminal failures still fail the workflow. Prior v1.8 iOS simulator build passed; Android build was blocked by Maven Central HTTP 429.

## Verified locally
- Node coverage: 95/95 passing, lines 94.23%, branches 83.71%, functions 89.47%; placement-irt.js lines 100%.
- ESLint, production build, dedicated exam-bank distribution check, curriculum count gates and structural audit pass.
- 120 units, 3254 entries, 2467 distinct headwords, 1800 original graded exercises; zero structural audit errors and 1506 existing editorial flags.
- Focused placement browser acceptance: Edge, Firefox and WebKit all pass. The new assertions check all six bands, 20 total items, at least three items in each band, standard error, and the non-certification notice.

## Remaining gates
- The full browser regression and React JSX coverage gate must pass on this version; GitHub Actions and native builds must be separately verified.
- Calibrated IRT requires representative learner response data and empirical validation. The existing assessment is formative, not a secure or certified CEFR exam.
- Physical-device signed releases, hosted multi-device/load testing, live AI and email, expert editorial review, independent private bank, and admin editing remain outstanding. No production deployment or merge is authorized by this report.
