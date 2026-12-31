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

## Phase 3 decisions

### 8. Safety-first Sunbeam agent (`src/lib/agent/`)
- **Chose:** Run deterministic self-harm detection (`safety.ts`) returning **Tele-MANAS `14416`** before any parser action, worksheet summary, or model call. Run a deterministic English/Hinglish parser (`intents.ts`) before calling Gemini. Default Gemini model to `gemini-3.8-flash` (overridable via `GEMINI_MODEL`), max 4 loop iterations, 12s timeout, 1 retry, 500-char cap, per-IP rate limiting, and **no delete tool**. Wrap tasks as `untrustedTaskData` and require explicit **Approve & save** for `break_down_task`.
- **Rejected:** Direct LLM calls for every message, exposing API keys to the client, or allowing autonomous task deletion.
- **Why:** Keeps basic commands instant and offline-safe, protects users in crisis deterministically, defends against prompt injection inside task titles, and keeps the user in control of new tasks.

## Phase 4 decisions

### 9. Gnani Prisma v3.0 STT & Timbre v3.0 TTS (`src/lib/voice/`)
- **Chose:** Convert browser audio to 16 kHz mono 16-bit PCM WAV client-side, cap recordings at 15 s, post to `https://api.vachana.ai/stt/v3` with `X-API-Key-ID`, `model=prisma-v3.0`, `language_code=hi-IN,en-IN`, `format=transliterate`. For short Sunbeam replies only, use `https://api.vachana.ai/api/v1/tts/inference` with `model=timbre-v3.0`, `voice=Shivani`, `language=hi-en`, `audio_config={ sample_rate: 24000, container: "wav" }` and bounded phrase caching. Hover-to-read stays on browser `speechSynthesis`.
- **Rejected:** Uploading raw Chrome WebM directly (unsupported format), calling Gnani from the browser (exposes key), or blocking voice commands without a fallback.
- **Why:** Verified directly against `docs.gnani.ai/api/TTS/tts-inference` (mixing v2.5/v3.0 voices causes HTTP 400). Web Speech API and text box fallbacks guarantee the core loop works even without credits or keys.

## Phase 5 decisions

### 10. MediaPipe hand signs (`src/lib/engines/gestures.ts` + `gesture-camera.tsx`)
- **Chose:** Client-side `@mediapipe/tasks-vision@1.5.0` Gesture Recognizer with pure hold/cooldown state machine: `Thumb_Up` (0.6 s → start 10m timer), `Open_Palm` (0.6 s → pause), `Closed_Fist` (1.5 s → emergency stop releasing camera & mic), 2 s cooldown, and sensitivity-mapped confidence threshold (`0.85` to `0.55`).
- **Rejected:** Training a custom gesture model, finger-pointer/pinch-click (cut in §2), or sending video off-device.
- **Why:** Zero training required, privacy-preserving on-device inference, and hold/cooldown gating reduces accidental triggers.
