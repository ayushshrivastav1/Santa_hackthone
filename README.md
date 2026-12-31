# NeuroEase

A stress-aware, hands-free productivity assistant MVP built with React, TypeScript, TanStack Start, Tailwind CSS, shadcn/ui, Recharts, and Framer Motion.

## Current status: Phase 1 (Real Local Data & Bug Fixes)

This repository is being rebuilt phase by phase following `ANTIGRAVITY_PLAN.md`.

**What works right now:**
- Welcome page (`/`), Dashboard (`/dashboard`), Focus timer (`/focus`), Wellness tools (`/wellness`), Insights (`/insights`), Hands-Free Controls (`/controls`), and Settings (`/settings`).
- Versioned `localStorage` persistence (`neuroease-state-v1`) validated with `zod` for tasks (add, complete, delete), focus sessions, daily stats, mood check-ins, activities, custom commands, settings, and timer state.
- Real last-7-days Insights chart with an empty state when no data has been recorded yet.
- Drift-free wall-clock focus, wellness, and Calm Mode breathing timers (`% 14` cycle).
- Exitable Calm Mode that shows only unfinished tasks, and single-counted breaks.
- Accessibility preferences (typography scale, dyslexia-friendly font, high contrast, reduced motion, hover text-to-speech via browser speech synthesis, language switcher).
- **Clear all saved data** removes every saved record and legacy key from `localStorage`.

**What is not implemented yet:**
- The desk light card on `/dashboard` is **Simulated** (no MQTT or physical hardware is connected).
- Multi-signal overload score with offer + snooze (Phase 2), the Gemini-backed Sunbeam agent (Phase 3), Gnani Hinglish voice STT/TTS (Phase 4), and MediaPipe hand signs (Phase 5).

## Planned MVP loop

1. **Notice:** mood check-in plus simple usage signals.
2. **Offer:** suggest a calmer view with the reason shown (user decides).
3. **Shrink:** one unfinished low-effort task, one small first step, and a short timer.
4. **Act:** click, speak (Hinglish voice), or show a hand sign.
5. **Recover:** break, breathing, then back to work.

## Development

Requirements: Node.js 22+ and npm.

```sh
npm ci
npm run dev
```

Verification checks (also run in `.github/workflows/ci.yml`):

```sh
npm run lint
npx tsc --noEmit
npm test
npm run build
```

## Deployment

Configured with Nitro's `vercel` preset in `vite.config.ts`. Live deployment and server environment variables (`GEMINI_API_KEY`, `GEMINI_MODEL`, `GNANI_API_KEY`) are planned for Phases 3–6. See `.env.example`.

## Privacy (current reality)

In Phase 0, no camera, microphone, biometric stress analysis, or external AI API calls are active. Saved preferences stay in your browser. Privacy copy will be updated as each real feature ships (for example, audio sent to Gnani for transcription in Phase 4).

## Credits

Starting UI codebase: `NeuroEase-Intelligent-Multimodal-Desktop-Assistant` (zip commit `1ffc8daa9beba5841ea5d07edb074768fa107325`), preserved untouched as the initial git commit for transparent diff tracking.
