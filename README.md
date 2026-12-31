# NeuroEase

A stress-aware, hands-free productivity assistant MVP built with React, TypeScript, TanStack Start, Tailwind CSS, shadcn/ui, Recharts, and Framer Motion.

## Current status: Phase 0 (Clean & Honest Base)

This repository is being cleaned up and rebuilt phase by phase following `ANTIGRAVITY_PLAN.md`.

**What works right now (prototype UI):**
- Welcome page (`/`), Dashboard (`/dashboard`), Focus timer (`/focus`), Wellness tools (`/wellness`), Insights (`/insights`), Hands-Free Controls (`/controls`), and Settings (`/settings`).
- Accessibility preferences (typography scale, dyslexia-friendly font, high contrast, reduced motion, hover text-to-speech via browser speech synthesis, language switcher).
- Navigation shell and responsive layout.

**What is currently simulated / not implemented yet:**
- Stress readings, weekly insights data, voice/gesture status, and recent activities on the dashboard are currently **demo/simulated data** (real `localStorage` persistence and removing random demo timers happen in Phase 1).
- The desk light card on `/dashboard` is **Simulated** (no MQTT or physical hardware is connected).
- Live stress/overload scoring, Calm Mode offer/threshold logic, the Gemini-backed Sunbeam agent, Gnani Hinglish voice STT/TTS, and MediaPipe hand signs are **not implemented yet** (Phases 2–5).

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
