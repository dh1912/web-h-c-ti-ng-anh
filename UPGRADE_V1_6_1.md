# Lingua v1.6.1 — hardening release candidate

Base: b15f8e7ae7219fdfe6f413e5117b9dbdbee4d19f.
Branch: improve/lingua-v1.6.1-hardening.

## Implementation
- Online and replayed lesson results retain queued attempts until durable IndexedDB persistence succeeds. Replayed verified lessons repair missing learned words even if verified scores already match.
- Placement and recall can defer queue acknowledgment until the consuming UI has persisted the result. Placement records retain event IDs to avoid duplicate history during replay.
- A late replay whose owning account is no longer active leaves the queued item intact. Failed storage writes are surfaced as a storage error; no guarantee is made that storage is always available.
- Production AI client always uses the server path before the rules-based fallback, ignoring the in-memory demo key/provider. OpenAI server responses include bounded curriculum IDs; reject invalid reply types and empty user messages. This does not constitute live provider acceptance.
- Reject out-of-range verified lesson scores (outside 0–100).
- Added mocked UI regression cases for read-only account status and access denial, local invalid-form validation, recovery dialog navigation without any recovery request, session/progress outage recovery, independent exam, verified lesson online/outage replay, PWA install help, retention selection, navigation, tutor references and speech errors. No account-recovery operations or real email delivery were executed.
- Coverage runner uses parallel independent cases and separate output folders; all original source files and test suites remain included.

## Curriculum editorial triage
Existing corpus remains unchanged: 120 units, 3,254 entries, 2,467 normalized distinct headword strings and 1,800 original graded exercises.
The previous structural audit had zero hard errors and 1,506 review flags. Of these, 1,500 are phrase/collocation examples (not inherently grammatical errors); six are exact-string mismatches. Sampled collocations such as “a warm coat”, “take a test”, “acknowledge a limitation”, and “acquire a mutex” are meaningful learning contexts, but sampling is not a complete language quality review.

| Unit | Headword | Existing example | Editorial assessment / proposed full-sentence example |
|---|---|---|---|
| B1-U5 | responsibility | Describe your responsibilities. | Valid plural inflection; retain. Optional: Taking responsibility for a task means following it through. |
| C2-U1 | equitable | Resources should be distributed equitably. | Valid derived adverb; optional direct adjective example: The panel proposed an equitable allocation of resources. |
| IT-B1-U2 | rollback | The deployment was rolled back after the health check failed. | Valid related phrasal verb; optional noun example: The team initiated a rollback after the health check failed. |
| IT-B2-U2 | OAuth scope | The token should request only the scopes it needs. | Clarify actor: The client should request only the OAuth scope it needs for the operation. |
| IT-C1-U1 | split brain | Fencing prevents a split-brain condition. | Valid hyphenated form; retain. Clarify: Fencing can prevent stale leaders from writing during a split-brain condition. |
| IT-C1-U2 | amortized complexity | Dynamic arrays provide constant amortized append time. | Related concept; optional direct example: The amortized complexity of appending to a dynamic array is O(1). |

Proposed wording is for editorial review; original vocabulary rows and existing graded item IDs have not been changed.

## Native build
A separate push-triggered GitHub Actions workflow uses standard public-repository runners (Ubuntu 24.04 + Java 21 + SDK 36; macOS 26 + Xcode). It builds a demo-mode debug APK and an unsigned iOS Simulator app. Neither artifact is a production signed release, and the workflow does not validate physical devices or native online synchronization. No app-store credentials, secrets, production environment changes or paid runner selection.

## Remaining gates
React JSX line coverage must be measured against the current source and compared with 90%. Full HTTPS authenticated multi-device/load test, live AI/email, full editorial validation, acoustic pronunciation assessment, calibrated CAT/IRT, private assessment bank, writing rubric grading, curriculum edit permissions and signed native distribution are not claimed complete.
