# Lingua v1.7 — Writing review and durable self-assessment

Base: 3b7dcfe3458d227b71f02df3d6c578f29ca0626e (v1.6.1).
Branch: improve/lingua-v1.7-writing.

## Implemented
- Added a dedicated writing-review mode to the existing tutor endpoint. The task, minimum length and required content are retrieved from the server-owned 12 General/IT A1–C2 scenarios. Existing session validation, request-origin guard and account/global AI quotas apply.
- Four formative feedback dimensions: task, organization, grammar, vocabulary. Structured responses must contain all four unique dimensions; bounded fields, enumerated statuses, literal evidence matching the submitted draft, no invented score. A valid quotation does not establish semantic correctness; provider quality still requires evaluation.
- OpenAI and Gemini adapters accept structured responses; invalid output or unavailable provider does not produce a simulated grade. The browser must explicitly opt in and click send before transferring a draft. Editing the draft discards old results and aborts the old client request. Cancellation does not retract already transferred data. Provider data handling is subject to provider policies.
- Offline writing checklist and explicit content self-assessment. Save only latest per-scenario metadata (word count, number of self-checked task criteria, form flags and time). No raw draft, provider feedback, verified XP or certificate score is included in the saved learning progress. Validated schema and timestamp-based conflict merge; no database migration needed.
- Fixed flashcard flip timing: reset answer-side UI before asynchronous IndexedDB persistence, so the next card begins with the English word. Existing durable outbox logic retained.
- CI now enforces acceptance:targets, including React JSX line coverage >=90%; native build also triggers for this branch.

## Verified locally before push
- Node coverage command exit 0, 89/89 tests; 94.09% line, 83.01% branch, 89.16% function.
- ESLint and web build PASS; independent exam-bank distribution check PASS.
- Writing browser regression PASS in Edge and WebKit: consent, valid mock responses, provider outage, revision reset, explicit self-assessment and reload, no raw draft or XP change.
- Flashcards PASS 10/10 repeated runs with two workers; coverage run also passed the previously failing case.
- Full current React coverage and cloud CI remain to be evaluated; no production release claim.

## Limitations
- Provider calls in new tests are mocked. Live AI/email, authenticated hosted multi-device load, audio/phoneme assessment, calibrated CAT/IRT, private exam content and physical-device native release remain outstanding.
- Existing curriculum and graded content unchanged. Production project/database untouched. Native artifacts are debug/simulator only.
