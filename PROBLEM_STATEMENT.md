# Problem Statement — NeuroEase

## Summary

**Students and knowledge workers do not stall because they lack to-do lists—they stall when everything demands attention at once.**

NeuroEase addresses cognitive overload at the exact moment ordinary productivity tools become hardest to use: when stress is high, starting feels overwhelming, or keyboard/mouse interaction adds extra friction.

---

## The Problem

1. **Decision paralysis from crowded backlogs:** Traditional task managers display every pending item with equal urgency. When someone is stressed or low-energy, scanning a long list increases overwhelm rather than helping them begin.
2. **All-or-nothing workflows:** Most apps assume peak focus and long uninterrupted blocks (25–60 minutes). Stopping early feels like failure rather than a signal to slow down.
3. **High-friction input:** Conventional tools assume precise mouse/keyboard control even when a user is tired, distracted, multitasking, or more comfortable speaking naturally.
4. **English-only friction for multilingual users:** Millions of Indian students and desk workers switch naturally between Hindi and English (Hinglish)—for example, *"pandrah minute focus shuru karo"*—which rigid single-language interfaces miss.
5. **Unexplained or invasive "wellness" features:** Many tools either show arbitrary stress percentages with no explanation, lock users into modes automatically, or send sensitive personal prompts straight to external AI models without safety checks.

---

## Target Users

- **College students** juggling assignments, exams, and late-night deadlines
- **Software engineers & desk workers** managing fragmented task queues across long screen sessions
- **Multilingual (English / Hindi / Hinglish) users** who benefit from low-friction voice or hands-free actions
- **Accessibility-first users** who need larger typography, dyslexia-friendly fonts, high contrast, reduced motion, or hover read-aloud support

---

## Solution Objectives

To solve this problem effectively without fake claims or hidden tracking, NeuroEase follows five core goals:

1. **Notice honestly:** Estimate current overload from transparent, user-controlled signals—latest mood check-in, open task count, timers stopped early today, and time since the last break—and always label the score as an **estimate, not a medical measurement**.
2. **Ask before simplifying:** Never hijack the workspace automatically. Above the user's chosen sensitivity threshold, offer **Calm Mode** with the exact reason shown (e.g., *"You rated 1/5 and have 4 open tasks"*) and a **10-minute snooze**.
3. **Shrink the next step:** In Calm Mode, reduce the workspace to **one unfinished low-effort task** and a low-pressure **10-minute focus** button.
4. **Support low-friction, hands-free action:** Let users act via click, typed text, **English/Hinglish voice commands** (Gnani Prisma v3.0 STT & Timbre v3.0 TTS), **on-device hand signs** (MediaPipe), or **Sunbeam AI** (Gemini task breakdown with a mandatory **Approve & save** gate).
5. **Protect user safety & work offline:** Route self-harm or crisis phrases directly to **Tele-MANAS `14416`** (`1800-891-4416`) / `112` before any external AI call, keep personal data in the user's browser, and provide deterministic offline fallbacks whenever AI, mic, or camera are unavailable.

---

## Core Workflow Loop

```mermaid
flowchart LR
  N["1. Notice\nMood check-in + open tasks\n+ early stops + break gap"] --> O["2. Offer\n'Want a calmer view?'\nExact reason + 10-min snooze"]
  O --> S["3. Shrink\n1 unfinished low-effort task\n+ 10-minute start"]
  S --> A["4. Act\nClick · Hinglish voice\n· Hand sign · Sunbeam AI"]
  A --> R["5. Recover\nAdaptive break · 4-4-6 breathing\n· Garden reset visual"]
```

---

## Expected Impact

- **Lower barrier to starting:** Turns an intimidating task backlog into one manageable step under 10 minutes.
- **More control during high stress:** Replaces forced interruptions with transparent, snoozeable suggestions and an instant **Emergency Stop** for mic and camera.
- **Inclusive by default:** Combines Hinglish voice support, on-device gesture controls, and built-in visual/reading accessibility controls.
- **Safe and dependable:** Deterministic parser, local storage, and crisis-support routing work even without external API keys or internet access.

---

## Scope & Honest Boundaries

- **Included in this MVP:** Full 7-route web app, persistent local state, explainable overload engine, adaptive focus timer, 6 guided wellness exercises + CBT worksheet with safety check, Sunbeam Gemini agent with approval gate, Gnani Prisma v3.0 STT & Timbre v3.0 TTS, on-device MediaPipe hand signs, accessibility settings, and live Netlify + Cloud Run deployments.
- **Explicitly labeled or out of scope:** Desk lighting on `/dashboard` is a **Simulated** preview (no MQTT hardware attached). Formal user-study benchmarks (20-command noisy-room voice accuracy, multi-lighting gesture trials, and 3–5 participant comparison sessions) have not yet been run and are kept separate from automated test claims.
