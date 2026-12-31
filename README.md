# NeuroEase

A stress-aware, hands-free productivity assistant MVP built with React, TypeScript, TanStack Start, Tailwind CSS, shadcn/ui, Recharts, and Framer Motion.

## Current status: Phase 2 (Overload Estimate & Calm Mode Offer)

This repository is being rebuilt phase by phase following `ANTIGRAVITY_PLAN.md`.

**What works right now:**
- Welcome page (`/`), Dashboard (`/dashboard`), Focus timer (`/focus`), Wellness tools (`/wellness`), Insights (`/insights`), Hands-Free Controls (`/controls`), and Settings (`/settings`).
- Versioned `localStorage` persistence (`neuroease-state-v1`) validated with `zod` for tasks (add, complete, delete), focus sessions, daily stats (including abandoned timers), mood check-ins, activities, custom commands, settings, snooze state, last break timestamp, and timer state.
- Multi-signal overload estimate (`src/lib/engines/overload.ts`) from latest mood check-in, open tasks, abandoned timers today, and time since last break today—with visible reasons and `"Check in to get started"` when empty. Estimate only, never a medical measurement.
- Above the sensitivity-adjusted threshold (`high: 45`, `medium: 60`, `low: 75`), NeuroEase **offers** Calm Mode with **Not now** (10-minute snooze) instead of forcing it.
- Calm Mode shows **one unfinished low-effort task** and a **Start 10-minute focus** button alongside the `% 14` breathing guide and garden reset video.
- Real last-7-days Insights chart with an empty state when no data has been recorded yet.
- Drift-free wall-clock focus, wellness, and breathing timers; single-counted breaks; full **Clear all saved data** control; and accessibility preferences.

**What is not implemented yet:**
- The desk light card on `/dashboard` is **Simulated** (no MQTT or physical hardware is connected).
- The Gemini-backed Sunbeam agent (Phase 3), Gnani Hinglish voice STT/TTS (Phase 4), and MediaPipe hand signs (Phase 5).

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
