# NeuroEase

**A calm, stress-aware, hands-free productivity assistant built for the moments when ordinary to-do apps feel like too much.**

- **Live app (full Gemini + Gnani):** https://neuroease-santa-hackthone.netlify.app
- **Cloud Run mirror (no keys on Starter Tier):** https://santa-hackthone.cloud.run
- **Repository:** https://github.com/ayushshrivastav1/Santa_hackthone
- **CI status:** Automated GitHub Actions workflow (`npm ci`, lint, typecheck, tests, build)

---

## The Problem

Students and desk workers do not struggle because they lack lists—they stall when **everything shows up at once**. Ordinary productivity tools assume high focus and precise mouse/keyboard control at the exact moment cognitive overload makes starting hardest.

## Our Solution

NeuroEase notices signs of overload, **asks** before simplifying the screen, shrinks the workspace to **one unfinished low-effort step** with a **10-minute start**, and lets the user act hands-free using **English/Hindi/Hinglish voice commands** or **on-device hand signs**.

### The 5-Step Core Loop

```mermaid
flowchart LR
  N["1. Notice\nMood check-in + open tasks\n+ abandoned timers + break gap"] --> O["2. Offer\n'Want a calmer view?'\nReason shown · 10-min snooze"]
  O --> S["3. Shrink\n1 unfinished low-effort task\n+ 10-minute start button"]
  S --> A["4. Act\nClick · Hinglish voice\n· Hand sign · Sunbeam AI"]
  A --> R["5. Recover\nBreak timer · 4-4-6 breathing\n· Garden reset visual"]
```

## Impact — What Changes for the User

- **Lowers friction to start:** replaces a crowded backlog with a single low-effort task and a low-pressure 10-minute timer.
- **Keeps the user in control:** never hijacks the workspace automatically—above threshold it *offers* Calm Mode with the exact reason shown (e.g., *"You rated 2/5 and have 9 open tasks"*) and a 10-minute **Not now** snooze.
- **Built for Indian multilingual users:** accepts mixed Hindi + English (Hinglish) voice and typed commands including spoken number words (like *"pandrah minute focus shuru karo"* or *"das minute ka timer"*), and routes crisis phrases directly to **Tele-MANAS `14416`** (`1800-891-4416`) without sending them to an external AI model.
- **Works even when AI, mic, or camera fail:** every smart input has a deterministic offline fallback so the core loop never breaks.
- **Accessible by design:** typography scaling, dyslexia-friendly typeface, high contrast, color-blind-safe cues, reduced motion, and hover text-to-speech.
- **Honest and private:** no fake stress percentages, no hidden cloud tracking, and clear disclosure whenever audio leaves the device for transcription.

## How Well We Executed It

Rather than shipping a flashy mockup with hardcoded numbers, every layer was built, tested, and verified phase by phase:

| Engineering Pillar | What We Built | Verification |
|---|---|---|
| **Honest baseline (Phase 0)** | Removed fake `Math.random()` demo stress claims, deleted unused Python stubs, set dynamic local greeting, configured CI | Lint, typecheck, tests, build, CI green |
| **Real data & bug fixes (Phase 1)** | Versioned `localStorage` (`neuroease-state-v1`) with `zod` validation, legacy migration, task delete, real 7-day Insights chart with empty state; fixed 7 core bugs (exitable Calm Mode, `% 14` breathing countdown, single-counted breaks, completed tasks hidden in Calm Mode, wall-clock drift-free timers, full data clear, removed `localhost:5000`) | 9 tests in [phase1-persistence.test.tsx](src/test/phase1-persistence.test.tsx) |
| **Explainable overload engine (Phase 2)** | Pure heuristic function (`overload.ts`) with transparent weights, sensitivity thresholds (`high: 45`, `medium: 60`, `low: 75`), human-readable reasons, 10-minute snooze, `"Check in to get started"` empty state, and 1-task + 10-min Calm Mode | 9 tests in [overload.test.ts](src/test/overload.test.ts) |
| **Safety-first Sunbeam AI agent (Phase 3)** | Fixed **Tele-MANAS `14416`** crisis check before any parser/model call (also on the CBT thought worksheet); deterministic English/Hinglish parser first; server-only Gemini (`gemini-3.8-flash`) tool loop with 7 `zod`-validated tools, **no delete tool**, `untrustedTaskData` wrapping, max 4 iterations, 12s timeout, 1 retry, per-IP rate limiting, and mandatory **Approve & save** gate for task breakdowns | 9 tests in [agent.test.ts](src/test/agent.test.ts) |
| **Hinglish voice pipeline (Phase 4)** | Push-to-talk (15s cap) with client-side **16 kHz mono 16-bit PCM WAV** encoding, server-only Gnani **Prisma v3.0** STT (`hi-IN,en-IN`, `transliterate`) and cached **Timbre v3.0** TTS (`Shivani`, `hi-en`), graceful `429`/`403`/timeout/empty handling, Web Speech API → text fallbacks, visible transcript, and instant mic release on Emergency Stop | 5 tests in [voice.test.ts](src/test/voice.test.ts) |
| **On-device hand signs (Phase 5)** | Client-only `@mediapipe/tasks-vision@1.5.0` Gesture Recognizer with pure hold/cooldown state machine (`Thumb_Up` 0.6s start, `Open_Palm` 0.6s pause, `Closed_Fist` 1.5s emergency stop, 2s cooldown), sensitivity mapping, live preview, offline/denied fallback, and instant camera release on Emergency Stop | 5 tests in [gestures.test.ts](src/test/gestures.test.ts) |
| **Deployment & CI (Phase 6)** | Self-contained Nitro `node-server` bundle (`12 MB`), live on **Google Cloud Run** (`asia-east1`), also compatible with Vercel (`NITRO_PRESET=vercel`), clean linear commit history, zero secrets in git | `53/53` tests, `0` lint errors, `0` TS errors, CI green, Cloud Run live |

### Verified Automated Checks

```text
npm run lint     -> 0 errors, 17 pre-existing react-refresh warnings
npx tsc --noEmit -> 0 errors
npm test         -> 9 test files passed, 53 tests passed
npm run build    -> succeeded (Nitro node-server, 12 MB .output/)
CI (main)        -> GitHub Actions verify job passed
Secret scan      -> clean
```

## Architecture

```mermaid
flowchart LR
  User["User (click / type / voice / hand sign)"] --> UI["React + TanStack Start UI"]
  UI --> Store["useNeuroEase.tsx (single store)"]
  Store --> Storage["engines/storage.ts\nlocalStorage v1 + zod"]
  Store --> Overload["engines/overload.ts\nscore + reasons + snooze"]
  Store --> Gestures["engines/gestures.ts\nMediaPipe on-device"]
  UI --> Voice["voice-push-to-talk.tsx\n16 kHz mono WAV"]
  Voice --> Gnani["TanStack Server Fn\nGnani Prisma v3.0 / Timbre v3.0"]
  UI --> Pipeline["agent/pipeline.ts"]
  Pipeline --> Safety["agent/safety.ts\nTele-MANAS 14416"]
  Safety --> Parser["agent/intents.ts\nEnglish + Hinglish"]
  Parser --> Gemini["TanStack Server Fn\nGemini 3.8 Flash tool loop"]
```

## Screens & Routes

- **`/`** — Welcome & 4-second sunlit garden breathing reset
- **`/dashboard`** — Overload estimate (with reasons & non-medical disclaimer), mood score, task queue (add, complete, delete), activity log, and visual desk light preview (labeled **Simulated**)
- **`/focus`** — Drift-free persistent Pomodoro timer with adaptive timing and session history
- **`/wellness`** — Box breathing, 4–7–8 breathing, grounding, body scan, desk stretches, CBT thought worksheet (with safety check), mood check-in, and garden reset video
- **`/insights`** — Real last-7-days focus & calm rhythm chart with empty state when no data exists
- **`/controls`** — Push-to-talk voice commands, MediaPipe hand-sign camera, Emergency Stop (releases mic + camera), sensitivity slider, and custom command phrases
- **`/settings`** — Typography scale, dyslexia-friendly font, high contrast, color-blind-safe cues, reduced motion, hover TTS, language switcher, privacy disclosure, and **Clear all saved data**

## Privacy & Safety

- Tasks, sessions, daily stats, mood check-ins, activities, custom commands, and settings stay in your browser (`neuroease-state-v1`).
- **Clear all saved data** removes all saved records and legacy keys from `localStorage`.
- Push-to-talk audio is sent server-side to **Gnani** for transcription (or your browser vendor when falling back to Web Speech API). NeuroEase does **not** store audio.
- Hand-sign camera frames run strictly on-device and are never stored or uploaded.
- API keys (`GEMINI_API_KEY`, `GEMINI_MODEL`, `GNANI_API_KEY`) live only in server environment variables (see `.env.example`).
- Self-harm or crisis phrases trigger a fixed supportive reply with **Tele-MANAS `14416`** (`1800-891-4416`) and `112` local emergency advice before any model call.

## Known Limitations & Pending Live Benchmarks

To keep every claim truthful:
- The overload score is a plain heuristic **estimate**, not a medical measurement or diagnosis.
- The desk light card on `/dashboard` is a **Simulated** visual preview (no MQTT hardware connected).
- Server rate limiting is in-memory per warm instance (not distributed across instances).
- MediaPipe WASM (`1.5.0`) and gesture model load from CDN on first camera start; offline fallback shows a clear message.
- Data is stored per browser profile (no login or cross-device sync).
- **Not yet run with real hardware/participants:**
  - 20-command live Hinglish voice accuracy test (requires live `GNANI_API_KEY` + mic)
  - 10 tries × 3 hand signs in two lighting conditions (requires real webcam)
  - Small informal comparison test with 3–5 users (plain to-do list vs NeuroEase)

## Local Development

Requirements: Node.js 22+ and npm.

```sh
npm ci
npm run dev
```

Verify locally:

```sh
npm run lint
npx tsc --noEmit
npm test
npm run build
```

Optional server environment variables (see `.env.example`; the app works cleanly without them using built-in fallbacks):

- `GEMINI_API_KEY` — enables Sunbeam Gemini tool calling
- `GEMINI_MODEL` — defaults to `gemini-3.1-flash-lite` (fast sub-second tool calling; override with any Gemini model)
- `GNANI_API_KEY` — enables Gnani Prisma v3.0 STT and Timbre v3.0 TTS

## Deployment

- **Google Cloud Run (current live host):** Nitro `node-server` preset produces a self-contained `12 MB` `.output/` server listening on `$PORT` (`npm start`). Deployed in `asia-east1` with `--no-build --base-image=nodejs22 --run-upload`.
- **Netlify compatible:** `netlify.toml` is preconfigured (`npm run build`, publish `dist`). Nitro auto-detects Netlify (`preset: netlify`) so you can attach `GEMINI_API_KEY`, `GEMINI_MODEL`, and `GNANI_API_KEY` directly in Netlify environment variables.
- **Vercel compatible:** set `NITRO_PRESET=vercel` before `npm run build` to emit `.vercel/output/`.
