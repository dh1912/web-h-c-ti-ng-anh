# Lingua v1.8 — extended reading, listening, dictation and speaking feedback

Base: 1c26f6dfb65884012c27cc801248c266697d3902 (v1.7).
Branch: improve/lingua-v1.8-skills.

## Implemented
- Twelve additional scenarios covering General English and IT English, A1–C2. Each contains a new passage (48–156 words), four-turn dialogue, two reading questions, two listening questions with explanations, and one dictation prompt drawn verbatim from the dialogue. All 48 question prompts and 12 dictation prompts are distinct.
- Separate formative reading/listening sessions support whole dialogue or individual turn playback, accent/rate controls, optional transcript, dictation, answer explanations, retake and saved latest scores. New scenario IDs end in skills-v2 and do not overwrite skills-v1. No verified XP or certification is awarded. Listening uses device TTS, not a professionally recorded natural speech corpus.
- Speaking feedback includes bounded word-level edit alignment (matched, missing, inserted or substituted words). This describes speech recognition text, not acoustic phoneme, stress or fluency accuracy. Audio is not added to stored progress.
- Existing skillPractice validation accepts the new reading/listening keys; existing timestamp-based merge preserves separate results. No SQL schema migration. Older clients/servers may not support v2 result keys; use the current staging version consistently.
- PWA installation status is shown as saved only after IndexedDB write completes. This addresses the prior CI failure where an immediate reload could lose the optimistic status.
- Native CI enabled for the new branch; the React line coverage gate remains mandatory.

## Verified before push
- Node test:coverage PASS, 93/93 tests, line 94.16%, branch 83.44%, function 89.40%.
- ESLint, web build, dedicated exam-bank distribution check and curriculum count gates PASS.
- Focused Edge: 8/8; WebKit: 6/6; Firefox: 6/6. These include mocked recognition/TTS and read-only/mocked account flows, not physical audio acceptance.
- Existing curriculum and skill-scenarios source files unchanged. 120 units, 3254 entries, 2467 normalized distinct headword strings, 1800 original graded exercises. Structural audit zero hard errors and 1506 legacy editorial review flags. The 60 new exercises are separate supplementary practice.
- Prior v1.7 local React coverage verified at 90.88% lines. CI run 48945500507 failed the PWA install persistence case; the fixed case passed on all three local browser engines. Current v1.8 full React coverage and GitHub CI must be verified separately.

## Remaining gates
Live AI/email, authenticated multi-device hosted load, private assessment bank, calibrated CAT/IRT, admin curriculum editing, complete expert editorial review, acoustic pronunciation scoring and signed physical-device releases are still outstanding. Production remains untouched. Use staging previews for evaluation.
