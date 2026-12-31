# NeuroEase

A stress-aware, hands-free productivity assistant MVP built with React, TypeScript, TanStack Start, Tailwind CSS, shadcn/ui, Recharts, and Framer Motion.

## Problem, user & solution

- **User:** a student or desk worker who gets overwhelmed and stops being able to start.
- **Problem:** ordinary to-do apps show everything at once and require precise mouse and keyboard work at the moment the user can handle that least.
- **Solution:** NeuroEase estimates overload from simple signals, offers a calmer view with the reason shown, shrinks the workspace to one small unfinished task with a 10-minute start, and lets you act by click, Hinglish voice command, or a hand sign.

*(Working assumption from `ANTIGRAVITY_PLAN.md` §1; replace with the official problem statement if updated.)*

## Core loop

1. **Notice:** mood check-in plus simple usage signals (open tasks, abandoned timers today, break gap today).
2. **Offer:** "Want a calmer view?" with the reason shown and a 10-minute **Not now** snooze.
3. **Shrink:** Calm Mode shows **one unfinished low-effort task** and a **Start 10-minute focus** button.
4. **Act:** click, type, speak English/Hindi/Hinglish (push-to-talk), or show a hand sign.
5. **Recover:** break timer, `% 14` breathing guide, garden reset video, then back to work.

## Architecture

```mermaid
flowchart LR
  User["User (click / voice / hand sign)"] --> UI["React + TanStack Start UI"]
  UI --> Store["useNeuroEase.tsx (single store)"]
  Store --> Storage["localStorage v1 (zod validated)"]
  Store --> Overload["engines/overload.ts"]
  Store --> Gestures["engines/gestures.ts + MediaPipe"]
  UI --> Voice["voice-push-to-talk (16kHz mono WAV)"]
  Voice --> Gnani["TanStack Server Fn -> Gnani Prisma v3.0 / Timbre v3.0"]
  UI --> Pipeline["agent/pipeline.ts"]
  Pipeline --> Safety["agent/safety.ts (Tele-MANAS 14416)"]
  Safety --> Parser["agent/intents.ts (English + Hinglish)"]
  Parser --> Gemini["TanStack Server Fn -> Gemini (4-iter tool loop)"]
```

## What the AI does (and what happens when it fails)

- **Safety first (`agent/safety.ts`):** self-harm language in chat, voice transcripts, or the CBT thought worksheet returns a fixed supportive reply with **Tele-MANAS `14416`** (`1800-891-4416`) **before** any model call.
- **Deterministic parser first (`agent/intents.ts`):** handles `add`, `complete`, `start`, `pause`, `break`, `calm`, and `navigate` in English and Hinglish (including number words like *"pandrah minute focus shuru karo"*). Works offline and with no API keys.
- **Sunbeam Gemini agent (`agent/sunbeam.server.ts`):** server-side only, 7 zod-validated tools (`get_state`, `add_task`, `complete_task`, `break_down_task`, `start_focus`, `set_mode`, `open_page`) with **no delete tool**. Task titles are wrapped as `untrustedTaskData`. Enforces max 4 iterations, 12s timeout, 1 retry, 500-char cap, and per-IP rate limiting.
- **Approval gate:** `break_down_task` always pauses for **Approve & save** / **Dismiss** before adding anything to your task queue.
- **Graceful fallback:** if `GEMINI_API_KEY` is missing or Gemini fails, NeuroEase falls back to the deterministic parser or a safe sub-10-minute offline starter step.

## Voice & Hand Signs

- **Voice (Phase 4):** push-to-talk capped at 15 s converts browser audio to **16 kHz mono 16-bit PCM WAV** and posts to Gnani STT (`prisma-v3.0`, `hi-IN,en-IN`, `format=transliterate`). Short Sunbeam replies optionally use cached Gnani TTS (`timbre-v3.0`, voice `Shivani`, `language=hi-en`). Hover-to-read stays on browser speech synthesis. Falls back to Web Speech API → text box on missing key, `429`, `403`, timeout, or empty transcript.
- **Hand signs (Phase 5):** client-side MediaPipe Gesture Recognizer (`@mediapipe/tasks-vision@1.5.0`) with hold durations and 2s cooldown:
  - **Thumb up (0.6 s):** start 10-minute timer
  - **Open palm (0.6 s):** pause focus timer
  - **Closed fist (1.5 s):** emergency stop (immediately releases mic and camera)

## Current test results

**Automated checks (verified locally in this repo):**
- `npm ci`: passed
- `npm run lint`: passed (`0 errors, 17 warnings` — pre-existing `react-refresh/only-export-components`)
- `npx tsc --noEmit`: passed
- `npm test`: **9 test files, 53 tests passed** (routing, focus timer, TTS, rules, persistence & bug fixes, overload engine, Sunbeam agent & safety, WAV/Gnani STT+TTS, hand-sign hold/cooldown engine)
- `npm run build`: passed with Nitro `preset: vercel` (`.vercel/output/`)

**Manual benchmarks not yet run (require live hardware/keys/participants):**
- 20 spoken commands test (English, Hindi, mixed, noisy room) with live `GNANI_API_KEY`.
- 10 tries × 3 hand signs in two lighting conditions with a real webcam.
- Small informal comparison test with 3–5 people (plain to-do list vs NeuroEase, swapped order).

## Limitations

- The overload score is a plain heuristic **estimate**, not a medical measurement.
- The desk light card on `/dashboard` is **Simulated** (no MQTT or physical hardware connected).
- Rate limiting is in-memory per warm serverless instance (not distributed across regions/instances).
- MediaPipe WASM and gesture model load from CDN on first camera start; offline camera fallback shows a clear message.
- Data is stored locally in `localStorage` per browser profile (no accounts or cross-device sync).

## Privacy

- Tasks, focus sessions, daily stats, mood check-ins, activities, custom commands, and settings stay in this browser (`neuroease-state-v1`).
- **Clear all saved data** in Settings wipes all stored records and legacy keys.
- When you use push-to-talk voice commands, audio is sent server-side to **Gnani** for transcription (and to your browser vendor if falling back to Web Speech API). NeuroEase does not store audio.
- Hand-sign camera frames stay strictly on your device and are never stored or uploaded.
- API keys (`GEMINI_API_KEY`, `GEMINI_MODEL`, `GNANI_API_KEY`) live only in server environment variables. See `.env.example`.

## Development

Requirements: Node.js 22+ and npm.

```sh
npm ci
npm run dev
```

Run checks:

```sh
npm run lint
npx tsc --noEmit
npm test
npm run build
```

## Deployment (Vercel)

Configured with Nitro's `vercel` preset in `vite.config.ts`. After pushing to GitHub, connect the repo in Vercel and set these **server environment variables**:

- `GEMINI_API_KEY` (optional — falls back to deterministic parser + offline step)
- `GEMINI_MODEL` (optional — defaults to `gemini-3.8-flash`)
- `GNANI_API_KEY` (optional — falls back to Web Speech API + text box)

## Credits

Starting UI codebase: `NeuroEase-Intelligent-Multimodal-Desktop-Assistant` (zip commit `1ffc8daa9beba5841ea5d07edb074768fa107325`), preserved untouched as the initial git commit (`c0f9aa2`) for transparent diff tracking.
