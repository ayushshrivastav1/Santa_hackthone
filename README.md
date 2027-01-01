# NeuroEase

**A calm, stress-aware, hands-free productivity assistant built for the moments when ordinary to-do apps feel like too much.**

| Quick Links | URL |
|---|---|
| **Live App** | https://neuroease-santa-hackthone.netlify.app |
| **Video Demo (58s Walkthrough)** | [Watch `neuroease-live-demo.mp4`](https://github.com/ayushshrivastav1/Santa_hackthone/blob/main/docs/neuroease-live-demo.mp4) · [Direct Download](https://github.com/ayushshrivastav1/Santa_hackthone/raw/main/docs/neuroease-live-demo.mp4) |
| **Problem Statement** | [PROBLEM_STATEMENT.md](PROBLEM_STATEMENT.md) |
| **Source Code** | https://github.com/ayushshrivastav1/Santa_hackthone |

---

## Problem Statement

Students and desk workers do not stall because they lack lists—they stall when **everything shows up at once**. Traditional productivity tools assume high focus, long uninterrupted blocks, single-language input, and precise mouse/keyboard control at the exact moment cognitive overload makes starting hardest.

Read the full framing, target users, objectives, and scope in **[PROBLEM_STATEMENT.md](PROBLEM_STATEMENT.md)**.

## Our Solution

NeuroEase notices signs of overload, **asks** before simplifying the screen, shrinks the backlog to **one unfinished low-effort task** with a **10-minute start**, and lets the user act comfortably by click, **English/Hindi/Hinglish voice**, **on-device hand signs**, or **Sunbeam AI**—with built-in recovery tools and crisis safety routing.

```mermaid
flowchart LR
  N["1. Notice\nMood check-in + open tasks\n+ early stops + break gap"] --> O["2. Offer\n'Want a calmer view?'\nExact reason + 10-min snooze"]
  O --> S["3. Shrink\n1 unfinished low-effort task\n+ 10-minute start"]
  S --> A["4. Act\nClick · Hinglish voice\n· Hand sign · Sunbeam AI"]
  A --> R["5. Recover\nAdaptive break · 4-4-6 breathing\n· Garden reset visual"]
```

---

## Live Preview

### Video Demo (58 seconds)

**[Watch the full guided walkthrough (`docs/neuroease-live-demo.mp4`)](https://github.com/ayushshrivastav1/Santa_hackthone/blob/main/docs/neuroease-live-demo.mp4)** — covers landing reset, onboarding, task queue, wellness check-in, upward overload gauge & Calm Mode offer, 10-minute focus timer, Hands-Free Controls & Emergency Stop, Insights, and live Gemini **Sunbeam AI** task breakdown.

### Screenshots

| Dashboard & Explainable Overload Gauge | Live Gemini `SUNBEAM AI` + Approval Gate | Insights (`Overload estimate` + 7-Day Rhythm) |
|---|---|---|
| ![Dashboard with upward overload gauge and Calm Mode offer](docs/dashboard.png) | ![Sunbeam AI proposing a 5-minute first step with Approve & save](docs/sunbeam-ai.png) | ![Insights screen showing Overload estimate and 7-day rhythm](docs/insights.png) |

---

## What We Built

| Screen / Feature | What It Does |
|---|---|
| **Welcome (`/`)** | Calm landing page with a 4-second sunlit garden breathing reset video and clear navigation into every workflow. |
| **Dashboard (`/dashboard`)** | Local-time greeting, explainable **Overload estimate** gauge (with reasons & non-medical disclaimer), mood score ring, effort-tagged task queue (add, complete, reopen, delete), activity log, quick actions, and a **Simulated** desk light brightness preview. |
| **Calm Mode & Offer Banner** | Above your sensitivity threshold (`high: 45`, `medium: 60`, `low: 75`), asks *"Want a calmer view?"* with a **10-minute `Not now` snooze**. Calm Mode shrinks the queue to **1 unfinished low-effort task** with a **`Start 10-minute focus`** button, exitable anytime. |
| **Focus Timer (`/focus`)** | Drift-free wall-clock Pomodoro timer (survives tab switches and page reloads), presets (`15`/`25`/`45 min`), adaptive shortening during high stress, single-counted breaks, and early-stop tracking. |
| **Wellness (`/wellness`)** | 6 guided exercises (**Box breathing**, **4–7–8 breathing**, **5–4–3–2–1 grounding**, **Body scan**, **Desk stretches**, **CBT thought reframing worksheet** with safety check), mood check-in with `Done` confirmation, and garden reset video. |
| **Insights (`/insights`)** | Real last-7-days focus & calm rhythm chart (with honest empty state), **`Overload estimate`** tile, completed task ratio, breaks taken, and live activity history. |
| **Hands-Free Controls (`/controls`)** | Push-to-talk **16 kHz mono WAV** recording (**Gnani Prisma v3.0** STT `hi-IN,en-IN` transliterated Hinglish → Web Speech → text fallback), **on-device MediaPipe** hand signs (`Thumb_Up` 0.6s start 10m, `Open_Palm` 0.6s pause, `Closed_Fist` 1.5s emergency stop), custom phrase mappings, sensitivity slider, and instant **Emergency Stop** releasing mic + camera. |
| **Sunbeam AI Companion** | Floating helper (positioned clearly above Netlify's badge) running safety check → deterministic English/Hinglish parser → live **Gemini (`gemini-3.1-flash-lite`)** tool loop with 7 `zod`-validated tools, **no delete tool**, `untrustedTaskData` wrapping, and mandatory **Approve & save** / **Dismiss** gate for task breakdowns. Replies can be read aloud via live **Gnani Timbre v3.0** (`Shivani`). |
| **Safety Routing** | English and Hinglish self-harm phrases in Sunbeam, Controls, or the CBT worksheet trigger a fixed supportive response with **Tele-MANAS `14416`** (`1800-891-4416`) and `112` **before** calling any AI model. |
| **Accessibility & Settings (`/settings`)** | Text size selector (`Standard`, `Large`, `Extra large`), dyslexia-friendly font, high contrast, color-blind-safe cues, reduced motion, hover TTS, spoken feedback, break reminders, adaptive focus timing, 8-language switcher, privacy note, and **Clear all saved data**. |

---

## How It Works

```mermaid
flowchart LR
  User["User\n(click / type / voice / hand sign)"] --> UI["React 19 + TanStack Start UI"]
  UI --> Store["src/hooks/useNeuroEase.tsx"]
  Store --> Storage["src/lib/engines/storage.ts\nlocalStorage (neuroease-state-v1) + zod"]
  Store --> Overload["src/lib/engines/overload.ts\nscore + reasons + snooze"]
  Store --> Gestures["src/lib/engines/gestures.ts\nMediaPipe on-device hold/cooldown"]
  UI --> Voice["voice-push-to-talk.tsx\n16 kHz mono WAV"]
  Voice --> Gnani["src/lib/voice/gnani.server.ts\nGnani Prisma v3.0 / Timbre v3.0"]
  UI --> Pipe["src/lib/agent/pipeline.ts"]
  Pipe --> Safe["src/lib/agent/safety.ts\nTele-MANAS 14416"]
  Safe --> Parser["src/lib/agent/intents.ts\nEnglish + Hinglish parser"]
  Parser --> Gemini["src/lib/agent/sunbeam.server.ts\nGemini 3.1 Flash-Lite tool loop"]
```

- **State & persistence:** All tasks, mood check-ins, daily stats, timers, custom commands, and settings live in `localStorage` under `neuroease-state-v1`, validated on load with `zod`.
- **Command pipeline:** Every typed, Sunbeam, or voice command runs `safety check → deterministic English/Hinglish parser → server-side Gemini tool loop`. Simple commands like *"add task call mom"*, *"pandrah minute focus shuru karo"*, or *"insights kholo"* execute instantaneously without burning API calls.
- **Fast live AI & graceful fallbacks:** Sunbeam defaults to `gemini-3.1-flash-lite` (~0.5–1.5s tool calling) with a compact task context snapshot, fails fast on `4xx` errors, and switches cleanly to **Quick mode** (local breakdown + real-state status answers) if an API key is missing or unreachable.
- **Voice & audio:** Push-to-talk encodes 16 kHz mono 16-bit PCM WAV in the browser, sends it server-side to Gnani Prisma v3.0, and plays short replies via cached Gnani Timbre v3.0 (`Shivani`, `hi-en`), falling back to browser Speech API / text input when needed.
- **On-device hand signs:** `@mediapipe/tasks-vision@1.5.0` processes webcam frames strictly inside the browser with hold timers and a 2-second cooldown. Video never leaves the device.

---

## Where It Is Deployed

| Environment | URL | Details |
|---|---|---|
| **Netlify (Primary Live App)** | https://neuroease-santa-hackthone.netlify.app | Public site, Nitro `netlify` preset (TanStack Start SSR + streaming `server` function, Node.js 22). **Live `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-3.1-flash-lite`, and `GNANI_API_KEY` active.** |
| **Google Cloud Run (Backup Mirror)** | https://santa-hackthone.cloud.run | Nitro `node-server` preset (`asia-east1`, Starter Tier). Runs full app with offline/Quick-mode fallbacks (no server API keys mounted on Starter Tier). |
| **GitHub Actions CI** | [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | Automatically runs `npm ci`, lint, typecheck, tests, and production build on pushes and PRs to `main`. |

---

## Where the Code Lives

Repository: **https://github.com/ayushshrivastav1/Santa_hackthone**

```text
src/
├── routes/                  # 7 screens: index, dashboard, focus, wellness, insights, controls, settings
├── components/neuroease/    # Shared shell, Calm Mode, Sunbeam companion, voice recorder, gesture camera, gauge
├── components/ui/           # Accessible Radix + Tailwind UI primitives
├── hooks/useNeuroEase.tsx   # Single app store connecting UI, engines, and localStorage
├── lib/
│   ├── engines/             # Pure logic: storage.ts, overload.ts, gestures.ts
│   ├── agent/               # safety.ts (14416), intents.ts, tools.ts, rate-limit.ts, sunbeam.server.ts, pipeline.ts
│   └── voice/               # wav-encoder.ts, gnani.server.ts, gnani-fn.ts, client-tts.ts
└── test/                    # 9 Vitest test files (54 automated tests)
docs/
├── neuroease-live-demo.mp4  # 58-second recorded product walkthrough
└── *.png                    # Live verified screenshots
netlify.toml                 # Zero-config Netlify build settings
.env.example                 # Template for optional server-side API keys
```

---

## How to Run Locally

**Prerequisites:** Node.js 22+ and `npm`.

```sh
# 1. Clone the repository
git clone https://github.com/ayushshrivastav1/Santa_hackthone.git
cd Santa_hackthone

# 2. Install dependencies
npm ci

# 3. (Optional) Configure server-only API keys
cp .env.example .env
# Add GEMINI_API_KEY and GNANI_API_KEY in .env (the app also works cleanly without them)

# 4. Start the local dev server
npm run dev
```

### Optional Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | *(optional)* | Enables live Gemini **Sunbeam AI** tool calling |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | Gemini model ID (sub-second tool calling) |
| `GNANI_API_KEY` | *(optional)* | Enables Gnani Prisma v3.0 STT & Timbre v3.0 TTS |

### Verify & Build

```sh
npm run lint       # ESLint (0 errors)
npx tsc --noEmit   # Strict TypeScript check
npm test           # Vitest suite (9 files, 54 tests)
npm run build      # Production build (Node server; use NITRO_PRESET=netlify for Netlify)
```

---

## Verified Live Checks

- **Automated checks:** `0` ESLint errors, `0` TypeScript errors, **`54/54` tests passing**, Netlify & Cloud Run builds passing.
- **Live Netlify browser QA (`https://neuroease-santa-hackthone.netlify.app`):**
  - Public `HTTP 200` load with no login gate and `0` page JavaScript errors
  - **Live Gemini (`gemini-3.1-flash-lite`):** `POST 200`, `source: "gemini"`, **`SUNBEAM AI`** badge + **Approve & save** gate verified
  - **Live Gnani TTS (`timbre-v3.0`, `Shivani`):** `POST 200`, returned real `audio/wav` audio
  - All 7 routes, onboarding, task CRUD, upward `StressGauge` arc (zero overlap), `Overload estimate` tile, 10-min snooze persistence, Focus timer reload persistence, Emergency Stop, Tele-MANAS `14416` safety routing, Settings, and **Clear all saved data** verified live
  - Client bundle secret scan: **clean** (no API keys present in browser assets)

---

## Privacy, Safety & Honest Limitations

- **Local-first storage:** Tasks, focus sessions, mood check-ins, daily stats, custom commands, and settings stay in your browser (`neuroease-state-v1`). **Clear all saved data** removes them immediately.
- **Audio & video handling:** Push-to-talk audio is sent server-side to Gnani for transcription (or your browser vendor on fallback) and is never stored by NeuroEase. Camera frames stay strictly on-device.
- **Honest labels:** The overload score is a heuristic **estimate**, not a medical measurement. Desk lighting on `/dashboard` is a **Simulated** visual preview (no MQTT hardware attached).
- **Rate limiting:** In-memory per warm serverless instance (not distributed).
- **Not yet field-benchmarked:** 20-command noisy-room voice accuracy, multi-lighting gesture trials, and informal user-study comparisons have not yet been run on live participants.
