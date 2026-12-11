# Lingua v1.4 Frontend & UX

Base: a20289e39044db1344ece945e33e78943a7d04f3
Branch: improve/lingua-v1.4-frontend

## Changes
- Shared focus trap for learning, login, recovery, and installation dialogs; Escape handling, inert background, opener restoration including Safari pointer behavior. Mobile sidebar is inert when closed.
- Responsive full-width search overlay; keyboard navigation, Enter, Escape, explicit labels.
- Theme tokens and contrast overrides, larger mobile controls, selected-state semantics. Axe checks for primary pages and login/placement dialogs.
- Dashboard daily goal progress, cheat-sheet search and copy feedback, profile section headings, tutor log and auto-scroll, exam countdown/answered count.
- Extract Dashboard, CheatSheet, AITutor, ProfilePage, Modal, LessonSearch, speech helper. Lazy-load three feature modules. This is an incremental refactor; remaining App/Learning/CSS files are not fully decomposed.
- Retain Vietnamese, Latin and IPA font glyphs and unicode ranges; WOFF2-only modern browser delivery, remove unrelated Noto subsets from bundle. PWA precache still includes lazy chunks so offline navigation works.
- Favicon and robots.txt fixes from Lighthouse.

## Acceptance (Windows)
- npm run verify exit 0: 53 unit/integration + 6 E2E + 1 PWA + 6 product + 4 sync UI + 8 frontend = 78 passing tests. Product covers all 24 units, 120 exercises, 320/390/768/1440 widths, bundled Vietnamese and IPA glyphs.
- New frontend tests: 8/8 Edge, 8/8 Firefox, 8/8 WebKit. Axe WCAG 2/2.1 A/AA tags: no violations in tested six primary pages (both themes) and mobile placement/login dialogs. Not a complete WCAG certification or device audit.
- Windows Edge visual snapshots: 4/4 repeated comparisons, desktop/mobile light/dark. Baselines are Windows-specific; run npm run test:visual. CI runs functional frontend/axe checks on three browser engines, not platform-specific screenshots.
- Node coverage 92.42% lines (existing scope), 78.55% branches, 82.95% functions. V8 frontend route traversal measured 192465 of 407260 loaded JavaScript source characters executed (~47.3%); not React source line coverage, includes bundled dependencies.
- Local Lighthouse mobile run before final favicon/robots fixes: performance 82, accessibility 100, best practices 96, SEO 91; LCP 2.7s, CLS .019, TBT 550ms. Local test, not hosted Core Web Vitals or INP. Favicon and robots fixed but category scores not assumed updated.
- Asset comparison before final metadata fixes: 1,313,056 -> 971,778 bytes (~26% less); fonts 843,004 -> 488,904 bytes (~42% less); 38 -> 20 font files. Precache 52 -> 39 files after robots addition.
- npm audit 0 reported vulnerabilities. Production compile and exam bundle check pass. No database migrations or backend logic changes.

## Remaining gates
Full React source line/branch coverage, broader screen-reader/manual accessibility audit, complete component/CSS decomposition, all authenticated hosted UI flows, actual iOS/Android hardware and live AI/email remain outside this measured acceptance. Preserve existing staging protection and production data.
