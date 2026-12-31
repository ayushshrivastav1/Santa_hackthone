# AI Usage Log

This file tracks who decided what, who wrote each part, and how it was verified. Keep it honest and current after every phase.

| Part | Who decided | Who wrote it | How I checked it |
|---|---|---|---|
| Phase 0 setup (git baseline, lockfile, lint, Vercel preset, CI, honesty copy) | Ayush (approved plan & `/grill-me` choices) | Antigravity | Automated checks (`npm ci`, lint, tsc, test, build) run; manual screen click-through pending Ayush's review |
| Phase 1 real data & bug fixes (`storage.ts`, store rewrite, 7 bug fixes, task delete, tests) | Ayush ("phase 1 start") | Antigravity | `npm ci`, lint (0 errors), tsc, 25/25 unit tests, build passed; manual reload test pending Ayush's review |
| Problem framing and scope | Pending official statement (using `ANTIGRAVITY_PLAN.md` §1 temporarily) | | |
| Overload score and weights (`overload.ts`, offer banner, 10m snooze, 1-task Calm Mode, unit tests) | Ayush ("next phasse"); draft weights set by Antigravity for Ayush to review/tune | Antigravity | 9 unit tests in `overload.test.ts` + full lint/tsc/test/build; Ayush to record hand-checked weights/tests |
| Agent tools and prompt | | | |
| Gnani voice pipeline | | | |
| Gestures | | | |
| User test | | | |
