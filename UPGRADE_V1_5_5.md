# Lingua v1.5.5 — full curriculum size acceptance

Base: ed0b8b4cd1287eb164c0a95974c4319e1c8076b4
Branch: improve/lingua-v1.5-learning-engine

## Curriculum targets — PASS
- 120 units (60 General English + 60 IT English; 10 per track/CEFR band).
- 2,400 vocabulary entries (1,200 per track, 200 per track/band). 1,613 distinct headword strings because contextual repetitions are retained. The project target counts entries, not globally unique headwords.
- 1,800 official graded exercises (900 per track, 150 per track/band). The 4,517 additional formative vocabulary items are excluded from this count.
- Added 36 U8–U10 units, 1,500 vocabulary entries, and 1,260 graded items. Each new unit has 41–42 entries and 35 exercises, including 27 vocabulary/context tasks, 3 grammar tasks, 2 reading tasks, 1 sentence-order task, and 2 dictation tasks. Structured editorial source in scripts/curriculum; exercise templates expand curated meanings and contexts into stable catalog items. These are server-graded curriculum items, not a claim that every question was separately written by a human expert.
- IPA generated from pinned cmu-pronouncing-dictionary 3.0.0 with manually transcribed specialist terms; new content labels General American pronunciation. License notices are distributed in public/licenses. Approximate syllabification and editorial content still require independent linguistic/pedagogical review; no claim of CEFR certification.
- All original 84 unit objects compare equal to base. No old IDs, question indices, scores, account data, or production schema modified.
- Reproducible curriculum build: both JSON SHA-256 digests unchanged after regeneration. CI now enforces regeneration and the curriculum count gate.

## Reliability at full catalog size
- Cached immutable vocabulary practice banks to avoid repeated regex construction. Sorting takes a copy.
- A complete synthetic progress document with all 120 units, 1,800 practice outcomes, 4,517 formative outcomes and 1,613 FSRS reviews measures 1,009,336 UTF-8 bytes. Previous 1 MB limit rejected it. Progress limit is now 2.5 MB, PUT envelope 2.6 MB, hosted parser 3 MB; other auth action bodies retain the 1 MB application limit. Bounded stream decoding handles split UTF-8 safely.
- Literal vocabulary word "prototype" is permitted only in the review map; other forbidden magic keys remain blocked. IndexedDB round-trip of the complete document and oversized input rejection PASS.

## Local verification
- Curriculum-only acceptance: 3/3 gates PASS; server grading of all 1,800 canonical answers and 120 prerequisite chains PASS; wrong-length submissions rejected.
- 70 Node unit/integration tests + 8 E2E + 1 PWA + 17 product + 4 sync UI + 18 frontend = 118 PASS. Product suite runs all 12 track/band groups in isolated browser contexts; each of the 120 units scores 100% and earns the existing capped XP. Full traversal 4.5 minutes. One initial PWA launch collided with the product preview port; isolated rerun PASS.
- Node source coverage: 93.25% lines, 81.30% branches, 87.13% functions. React coverage for this revision remains unmeasured locally; CI coverage runs separately. The overall release-target gate still includes React >=90%.
- All Vietnamese and IPA glyphs use bundled fonts; responsive widths 320/390/768/1440 and accessibility tests PASS. Audit reports zero vulnerabilities. Production independent-exam bundle test is a separate gate.
- Scope is curriculum size acceptance and local technical tests. Live hosted authenticated multi-device/load, real AI/email, application alerts, human editorial validation and real mobile device acceptance remain outside this result. No production data writes.
