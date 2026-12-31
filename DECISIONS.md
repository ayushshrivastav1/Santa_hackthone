# Decisions

## Problem statement & scope

- **Status:** Temporary working assumption from `ANTIGRAVITY_PLAN.md` §1 (official problem statement to be pasted later).
- **Working assumption:** Students and desk workers who get overwhelmed stop being able to start. Ordinary to-do apps show everything at once and demand precise mouse/keyboard work. NeuroEase notices overload, shrinks the workspace to one small next step, and lets the user start it by click, voice, or hand sign.
- **Core loop:** Notice → Offer → Shrink → Act → Recover.
- **Scope table:**
  - **Must:** Real persisted data, overload score with visible reason, Calm Mode, Sunbeam agent, Hinglish voice commands (Gnani STT), deployed link.
  - **Should:** Three hand signs via camera (MediaPipe), spoken replies (Gnani TTS).
  - **Could:** Break notifications, custom voice phrases, camera-based strain signal.
  - **Cut:** MQTT desk light hardware (labeled "Simulated" in Phase 0), Python backend, OS-wide control, finger pointer and pinch click, new languages.

## Phase 0 decisions

### 1. Delete `NeuroEase/` Python backend
- **Chose:** Remove the `NeuroEase/` directory (still preserved in git Commit 1: `c0f9aa2`).
- **Rejected:** Maintaining both a Python desktop backend and the TanStack Start web app.
- **Why:** The MVP targets a single web app with client-side persistence and TanStack Start server functions. The Python scripts were stubs/out-of-scope (`MQTT`, `localhost:5000`, OS control) and maintaining two stacks creates drift and false expectations.

### 2. Deploy target: Vercel (replacing Cloudflare Workers)
- **Chose:** Switch Nitro `defaultPreset` in `vite.config.ts` from `"cloudflare-module"` to `"vercel"` and ignore `.vercel/` in `.gitignore`.
- **Rejected:** Keeping `cloudflare-module` until Phase 6.
- **Why:** User selected Vercel as the deployment target; switching early ensures CI builds verify the actual target preset (`nitro@3.0.260603-beta` includes `presets/vercel`).

### 3. Desk light control labeled `"Simulated"`
- **Chose:** Keep the visual desk light card on `/dashboard` in Phase 0, replacing `"via MQTT"` with `"Simulated"` and clarifying no hardware is connected.
- **Rejected:** Removing the card immediately in Phase 0 or keeping the `"via MQTT"` label.
- **Why:** Minimizes layout disruption in Phase 0 while strictly honoring honesty rule #7. Removal or hiding can be revisited in Phase 1.

### 4. Remove false privacy / on-device analysis claims
- **Chose:** Replace all `"Stress analysis runs on-device"`, `"Insights stay on-device"`, `"No audio is stored"` (before audio exists), and live-engine claims with plain statements noting readings are currently simulated demo data.
- **Rejected:** Leaving aspirational copy in the UI until later phases.
- **Why:** No stress analysis or audio pipeline runs in Phase 0; demo stress values come from `Math.random()` inside `useNeuroEase.tsx`.

### 5. Starting codebase credit
- **Chose:** Attribute the starting code as `NeuroEase-Intelligent-Multimodal-Desktop-Assistant` (zip commit `1ffc8daa9beba5841ea5d07edb074768fa107325`) in `README.md` and here until the upstream author/URL is supplied.

### 6. Server-only API keys & fallbacks (planned for Phases 3–4)
- **Chose:** Store `GEMINI_API_KEY`, `GEMINI_MODEL`, and `GNANI_API_KEY` only in server environment variables, called exclusively from TanStack Start server functions, with deterministic parser / Web Speech API / text fallbacks.
- **Rejected:** Client-side API keys or hard dependency on external AI services.
- **Why:** Protects credentials and keeps the core loop working offline or without keys.

## Phase 2 decisions

### 7. Overload estimate weights & thresholds (`src/lib/engines/overload.ts`)
- **Chose:** Pure heuristic score (0–100) from 4 signals: mood (`1→55`, `2→42`, `3→22`, `4→8`, `5→0`), open tasks (`+4` each over 2, capped at `25`), abandoned timers today (`+10` each, capped at `20`), and time since last break today (`+5` per 15 min from 60 min, capped at `20`). Sensitivity thresholds: `high: 45`, `medium: 60`, `low: 75`.
- **Rejected:** Automatic forced Calm Mode switch without user consent, and counting "time since break" for brand-new users with no break timestamp today.
- **Why:** Users should stay in control—above threshold we **offer** Calm Mode with the visible reason and a 10-minute **Not now** snooze. Mood carries the highest weight because self-report is the strongest signal available; the other three signals nudge the score without triggering false positives alone. This is explicitly labeled an **estimate**, never a medical measurement.
