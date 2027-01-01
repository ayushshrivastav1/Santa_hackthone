# AI Usage & Contribution Log

This document truthfully records how **NeuroEase** was built, who made each decision, what the AI assistant wrote, what was tested, and what was changed or rejected during review.

> **Transparency note:** Most implementation code and automated test scaffolding were drafted by **Antigravity (AI coding assistant)** under **Ayush's** direction, review, and manual testing. Key product calls, hosting choices, safety gap discoveries, and documentation reviews were made by Ayush.

## Summary of Contributions

| Area | Who Decided | What AI Wrote | What Was Checked / Changed / Rejected |
|---|---|---|---|
| **Product scope & honesty rules** | Ayush | Drafted `PROBLEM_STATEMENT.md`, `README.md`, and honesty copy updates across screens | Removed fake demo stress timers and random numbers; labeled desk light **`Simulated`**; labeled overload score as an **estimate only**. |
| **Local persistence & bug fixes** | Ayush (approved phased build) | `src/lib/engines/storage.ts`, `useNeuroEase.tsx` cleanup, `phase1-persistence.test.tsx` | Verified reload persistence, `zod` validation, exitable Calm Mode, drift-free wall-clock timers, single-counted breaks, task delete, and full data reset. |
| **Overload engine & Calm Mode** | Ayush | `src/lib/engines/overload.ts`, offer banner, 1-task Calm Mode, `overload.test.ts` | Calibrated mood weights (`1 -> 65`, `2 -> 50`) so a low check-in actually crosses the `60/100` medium threshold; added 10-min `Not now` snooze. |
| **Sunbeam AI agent & safety check** | Ayush (tested & caught gaps!) | `src/lib/agent/{safety,intents,tools,rate-limit,sunbeam.server,pipeline}.ts`, `agent.test.ts` | **Changed by Ayush:** Manually testing the crisis filter caught **3 missed phrases** (`"marne ka mann karta hai"`, `"मैं मरना चाहता हूँ"`, `"i cant go on anymore"`). Expanded `safety.ts` with Devanagari Hindi, Hinglish, and apostrophe-free variants + regression tests confirming `"this deadline is killing me"` stays `false`. **Changed during live QA:** Replaced `gemini-3.8-flash` (146s thinking timeout) with `gemini-3.1-flash-lite` (~0.5–1.5s live tool calling). |
| **Hinglish voice (Gnani STT / TTS)** | Ayush | `src/lib/voice/{wav-encoder,gnani.server,gnani-fn,client-tts}.ts`, `voice-push-to-talk.tsx`, `voice.test.ts` | Fixed HTTP `401` error wording (previously hardcoded `403`); verified live Gnani Timbre v3.0 TTS (`POST 200`, real `audio/wav`) on Netlify. |
| **On-device hand signs (MediaPipe)** | Ayush | `src/lib/engines/gestures.ts`, `gesture-camera.tsx`, `gestures.test.ts` | Pinned WASM URL to match installed `@mediapipe/tasks-vision@1.5.0`; verified permission/offline fallbacks and instant Emergency Stop camera release. |
| **UI fixes & live browser QA** | Ayush (requested full click-by-click verification & demo video) | Fixed `StressGauge` arc, `/insights` label, Sunbeam button position, recorded `docs/neuroease-live-demo.mp4` | Caught upside-down SVG `StressGauge` arc overlapping `"Take a pause"` (`sweep-flag` `0 -> 1`); renamed `"Latest check-in"` to `"Overload estimate"`; caught Netlify's `"Powered by Netlify"` badge covering the Sunbeam button and raised it to `bottom-16`. |
| **Deployment & hosting choice** | **Ayush** | Added `netlify.toml`, `.gcloudignore`, deployed to Cloud Run & Netlify | **Rejected by Ayush:** Upgrading Google Cloud Starter Tier billing just for Secret Manager. **Chosen instead:** Deployed primary live site on **Netlify** with live `GEMINI_API_KEY` + `GNANI_API_KEY`. **Caught by Ayush:** `santa-hackthone.cloud.run` did not resolve externally; replaced README mirror link with verified `https://neuroease-7ims64cndq-de.a.run.app`. |
| **20-command English / Hinglish test** | Ayush (requested real measured score) | Ran deterministic `parseIntent()` check across 10 English + 10 Hinglish commands | Real measured **parser** score: **`19/20`** (`10/10` English, `9/10` Hinglish; missed `"mujhe thoda aaram chahiye"` → fell through to Gemini). Spoken noisy-room microphone testing has **not** yet been run. |

## Verification Performed

- **Automated:** `npm run lint` (`0` errors), `npx tsc --noEmit` (`0` errors), `npm test` (9 Vitest files, 54+ tests passing), production builds verified for both `netlify` and `node-server` presets.
- **Live browser QA on Netlify (`https://neuroease-santa-hackthone.netlify.app`):** Public `HTTP 200`, `0` page JS errors, live `gemini-3.1-flash-lite` (`POST 200`, `SUNBEAM AI` badge), live Gnani Timbre v3.0 TTS (`POST 200`, `audio/wav`), unobstructed Sunbeam button, upward `StressGauge`, `Overload estimate` label, Tele-MANAS `14416` safety routing, Emergency Stop, and full Clear Data reset.
- **Still pending (kept honest):** Live microphone noisy-room voice accuracy test, 2-lighting webcam gesture accuracy trials, and small informal user-study sessions (3–5 people).
