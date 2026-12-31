# AI Usage Log

This file tracks who decided what, who wrote each part, and how it was verified. Keep it honest and current after every phase.

| Part | Who decided | Who wrote it | How I checked it |
|---|---|---|---|
| Phase 0 setup (git baseline, lockfile, lint, Vercel preset, CI, honesty copy) | Ayush (approved plan & `/grill-me` choices) | Antigravity | Automated checks (`npm ci`, lint, tsc, test, build) passed |
| Phase 1 real data & bug fixes (`storage.ts`, store rewrite, 7 bug fixes, task delete, tests) | Ayush ("phase 1 start") | Antigravity | `npm ci`, lint (0 errors), tsc, 25/25 unit tests, build passed |
| Problem framing and scope | Pending official statement (using `ANTIGRAVITY_PLAN.md` §1 temporarily) | | |
| Overload score and weights (`overload.ts`, offer banner, 10m snooze, 1-task Calm Mode, unit tests) | Ayush ("next phasse"); draft weights set by Antigravity for Ayush to review/tune | Antigravity | 9 unit tests in `overload.test.ts` + full checks passed; Ayush to hand-check weights |
| Agent tools and prompt (`safety.ts`, `intents.ts`, `tools.ts`, `sunbeam.server.ts`, `pipeline.ts`, UI, tests) | Ayush (authorized Phases 3–6 autonomous run following `ANTIGRAVITY_PLAN.md`) | Antigravity | 9 unit tests in `agent.test.ts` + full checks passed; live Gemini test pending `GEMINI_API_KEY` |
| Gnani voice pipeline (`wav-encoder.ts`, `gnani.server.ts`, `gnani-fn.ts`, `client-tts.ts`, `voice-push-to-talk.tsx`, tests) | Ayush (following `ANTIGRAVITY_PLAN.md` Phase 4) | Antigravity | 5 unit tests in `voice.test.ts` + full checks passed; 20-command live test pending `GNANI_API_KEY` & mic |
| Gestures (`gestures.ts`, `gesture-camera.tsx`, tests) | Ayush (following `ANTIGRAVITY_PLAN.md` Phase 5) | Antigravity | 5 unit tests in `gestures.test.ts` + full checks passed; 10×3 two-lighting webcam test pending |
| User test | Pending | Pending | Pending 3–5 person informal test |
