# Lingua v1.5.1 Learning Engine continuation

Base: 43f66415a85ae7650203bdd4f9ad423f32f9dbbf
Branch: improve/lingua-v1.5-learning-engine

- Added 12 U4 units, 120 vocabulary entries, 60 exercises; total 48 units, 420 vocabulary entries, 240 exercises. Original 36 unit objects unchanged.
- Demo-only account verifiers and sessions use separate IndexedDB transactions; one-time legacy migration retains original LocalStorage records. Production HttpOnly session behavior unchanged.
- Added full-bank adaptive placement with reserved quota (20 unique items, at least three per CEFR band), four FSRS ratings, overdue ordering and exact timestamp merge for same-day reviews. Added listening mistake practice and cross-tab outbox lock.
- React coverage collects counters across document replacement and tabs in each test context, including unexecuted JSX files in denominator. Added CI React coverage JSON artifact and isolated local 50-user load test.
- Local verify PASS (60 Node, 8 E2E, 1 PWA, 6 product, 4 sync UI, 11 original frontend = 90), plus two new skill/FSRS browser tests PASS. Node line coverage 92.84%, branch 80.18%, functions 85.62%. Production build, exam-bank absence and npm audit PASS (0 reported vulnerabilities).
- Staging project Node runtime configured to 22.x (same as CI/local), protection retained.
- Remaining: React source coverage target 90%, full curriculum target 120/2400/1800 and pedagogical review, hosted authenticated multi-device/load workflows, live email/AI, alerts, deeper refactor and real-device/manual accessibility. A proposed additional security UI fixture was not executed because tool safety checks blocked that operation. No claim of 100% acceptance.
