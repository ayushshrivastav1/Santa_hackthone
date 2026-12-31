# NeuroEase: MVP build plan (v2)

## 0. How to use this file

Put it in the project root and send Antigravity this first message:

> Read ANTIGRAVITY_PLAN.md and AGENTS.md fully. Do Phase 0 only. Show your plan before editing. After each phase, run the checks, show the results, commit, and wait for me. Do not start the next phase until I have explained this one back to you.

One phase per message. Keep the full chat history.

## 1. Problem and solution (finish this before any code)

**Official problem statement:** _paste the exact text here._

The text below is a working assumption taken from the README. Correct it to match the official statement.

- **User:** a student or desk worker who gets overwhelmed and stops being able to start.
- **Problem:** ordinary to-do apps show everything at once and need precise mouse and keyboard work, at the moment the user can handle that least.
- **One-line solution:** NeuroEase notices overload, shrinks the workspace to one small next step, and lets you start it by voice or a hand sign.

**Core loop (the whole MVP):**

1. **Notice:** a mood check-in plus simple usage signals.
2. **Offer:** "Want a calmer view?" with the reason shown. The user decides.
3. **Shrink:** one task, one first step, a short timer.
4. **Act:** click, speak or show a hand sign.
5. **Recover:** break, breathing, then back to work.

**Scope rule:** if a feature does not serve a step in this loop, do not build it.

## 2. Scope

| Priority | Build |
|---|---|
| Must | Real data that survives reload, overload score with a visible reason, Calm Mode, Sunbeam agent, Hinglish voice commands (Gnani speech-to-text), deployed link |
| Should | Three hand signs using the camera, spoken replies (Gnani text-to-speech) |
| Could | Break notifications, custom voice phrases, camera-based strain signal |
| Cut | MQTT desk light (label it "simulated" or hide it), Python backend, OS-wide control, finger pointer and pinch click, new languages |

If the official statement requires something in "Cut" or "Could", move it up.

## 3. Rules (add to AGENTS.md)

1. Keep the visual design. Small controls built from existing `Button` and `Panel` are allowed.
2. `useNeuroEase.tsx` stays the only store screens use. Logic goes in `src/lib/engines/` and `src/lib/agent/`. Update the old AGENTS.md line about socket events.
3. No random or hardcoded numbers shown as user data. Sample tasks are labelled "Example".
4. API keys stay in server env variables only.
5. Browser APIs run client side only.
6. Every camera, microphone or AI feature has a fallback.
7. The UI and README claim only what the code does.
8. Explain each new file in plain words before committing it.

## 4. Baseline (checked on a copy of the zip, 31 Dec 2026)

| Check | Result |
|---|---|
| `npm ci` | **Fails:** lockfile out of sync with `package.json` |
| `npm install` | Works |
| `npm test` | 16 of 16 pass (mostly routing, text-to-speech and small rules) |
| `npx tsc --noEmit` | Passes |
| `npm run lint` | **53 errors**, 17 warnings; the errors are reported as auto-fixable |
| `npm run build` | Passes |

The welcome and settings pages say stress analysis runs on-device. No stress analysis exists: the values come from `Math.random()`. Fix this first.

## 5. Phases

Each phase ends with a **You** task. Do it yourself. That is what you will be asked about.

### Phase 0: Clean and honest base

- Commit the untouched project first, so your work is visible as a diff.
- Regenerate and commit `package-lock.json`, then confirm `npm ci` works. Run `npm run lint -- --fix`.
- Delete the `NeuroEase/` Python folder and note why in `DECISIONS.md`.
- Remove or correct the false privacy claims.
- Set the package name to `neuroease`, the display name to Ayush, and make the greeting follow local time and weekday.
- Add `.env.example`, `DECISIONS.md`, `AI_USAGE.md`, and a CI workflow (lint, typecheck, test, build).
- Keep credit for whoever wrote the starting code.

**You:** run the app, click every screen, and list what is fake.

### Phase 1: Real data and broken flows

- Remove the demo timer and all seeded stats, sessions and activities.
- Save tasks, sessions, daily stats, mood and settings in versioned `localStorage` with zod validation.
- Insights uses real last-7-days data, with an empty state.
- Fix: Calm Mode cannot be exited; breathing countdown (`% 4` should be `% 14`); breaks counted twice; Calm Mode shows completed tasks; timer drifts in background tabs; "clear data" leaves data behind; `localhost:5000` call.
- Add task delete.

**Done when:** add a task, focus, check in, reload, and everything is still there.

**You:** explain how one task travels from the form to storage and back.

### Phase 2: Overload score and Calm Mode (your main idea)

- `engines/overload.ts`, a pure function returning `{ score, reasons[] }`.
- Inputs: latest mood check-in, number of open tasks, timers abandoned today, time since last break.
- Show the reason, for example "You rated 2/5 and have 9 open tasks".
- Above the threshold, **offer** Calm Mode. "Not now" snoozes for 10 minutes. The sensitivity setting changes the threshold.
- Calm Mode shows one unfinished low-effort task and a 10 minute start.
- With no signals, show "Check in to get started".
- Call it an estimate, never a medical measurement.

**Done when:** unit tests cover each input, the threshold and the snooze.

**You:** write the weights and at least three tests by hand. Record why you chose each weight.

### Phase 3: Sunbeam agent (where AI earns its place)

- A deterministic parser first (`agent/intents.ts`): add, complete, start, pause, break, calm, navigate.
- For everything else, a TanStack server function calls Gemini with function calling. Check current Google docs for a suitable Flash model.
- Few tools, each with a zod schema: `get_state`, `add_task`, `complete_task`, `break_down_task`, `start_focus`, `set_mode`, `open_page`.
- The headline skill is `break_down_task`: turn "finish my report" into a first step that takes under 10 minutes. The user approves before it is saved.
- Maximum 4 loop iterations, timeout, one retry, input length cap, rate limit. Failure falls back to the parser.
- No delete tool. Task titles are data, not instructions.
- Self-harm language is checked before any model call. Return a fixed supportive reply with Tele-MANAS **14416** and local emergency advice. Apply it to the thought worksheet too.

**Done when:** "I'm overwhelmed, give me something small" runs correctly, and basic commands work with the key removed.

**You:** draw the loop on paper: what the model decides and what code decides.

### Phase 4: Voice with Gnani

**Why Gnani:** users can speak Hindi, English or a mix, which fits an Indian student better than English-only commands. Gemini still does the thinking; Gnani only does speech.

**Credits:** a third-party review (not Gnani's own price page) says 1 credit is ₹1, speech-to-text is ₹20 per audio hour and text-to-speech ₹18 per 10,000 characters, plus GST. If that holds, 5,000 credits is far more than this MVP needs. Check your dashboard for the real rate and expiry. Docs index: `https://docs.gnani.ai/llms.txt`.

**Speech to text**

- Push to talk, recording capped at 15 seconds (the REST limit is 30).
- **Convert to 16 kHz mono WAV in the browser.** Chrome records WebM by default, which is not in Gnani's supported formats.
- A TanStack server function posts to `https://api.vachana.ai/stt/v3` with header `X-API-Key-ID`. `GNANI_API_KEY` stays on the server.
- Fields: `audio_file`, `model=prisma-v3.0` (the default is the older v2.5), `language_code=hi-IN,en-IN`, `format=transliterate` so Hindi comes back in Latin letters.
- The parser must accept Hinglish and number words ("pandrah minute ka timer"). Anything it cannot parse goes to the agent.
- The transcript goes through the same pipeline as typed text, including the self-harm check. Show it on screen so the user can see what was heard.

**Text to speech (after speech-to-text works)**

- Speak only short agent replies and Calm Mode prompts, when voice feedback is on. Hover-to-read stays on the browser voice.
- Cache repeated phrases.

**Robustness**

- One request at a time; handle 429 (rate limit), 403 (key or credits), timeout and empty transcript.
- On failure, fall back to the Web Speech API, then to the text box.
- Limit requests per IP so a public link cannot drain the credits.
- Privacy text: audio is sent to Gnani for transcription (and to the browser vendor in fallback). NeuroEase does not store it.
- Emergency stop releases the microphone and camera.

**Done when:** "add task call mom" and "pandrah minute focus shuru karo" both work. Then record 20 spoken commands (English, Hindi, mixed, with noise) and report how many were right.

**You:** run that test yourself and trace one command through the files.

### Phase 5: Hand signs

- MediaPipe Gesture Recognizer (`@mediapipe/tasks-vision`), which already recognises common hand signs, so no model training is needed.
- Thumb up: start timer. Open palm: pause. Closed fist held 1.5 s: emergency stop.
- Require the sign to be held, add a cooldown, show a camera preview and the detected sign.
- Video stays on the device and is not stored.

**Done when:** 10 tries per sign are recorded, including misses and false triggers. Report the real numbers.

**You:** run that test in two lighting conditions and write down where it fails.

### Phase 6: Prove it and ship it

- Ask 3 to 5 people to go from "I have too much to do" to a running task, once with a plain to-do list and once with NeuroEase. Record time taken and what confused them. Swap the order between people. Call it a small informal test.
- Fix the biggest problem they find.
- README: problem, user, loop, live link, architecture diagram, what the AI does, test results, limitations, privacy, credits.
- Deploy (Nitro `cloudflare-module` preset is already configured):

```sh
npm run build
npx wrangler deploy --config .output/server/wrangler.json
npx wrangler secret put GEMINI_API_KEY --config .output/server/wrangler.json
npx wrangler secret put GEMINI_MODEL --config .output/server/wrangler.json
npx wrangler secret put GNANI_API_KEY --config .output/server/wrangler.json
```

Check for secrets before pushing. Test the live link in a fresh browser profile and on a second device.

**If time is short:** finish 0, 1, 2, 3 and 6. A working loop beats five half-built inputs.

## 6. Contribution and knowledge

Keep `AI_USAGE.md` current and truthful:

| Part | Who decided | Who wrote it | How I checked it |
|---|---|---|---|
| Problem framing and scope | | | |
| Overload score and weights | | | |
| Agent tools and prompt | | | |
| Gnani voice pipeline | | | |
| Gestures | | | |
| User test | | | |

In `DECISIONS.md`, for each choice write: what I chose, what I rejected, why. Include at least two AI suggestions you changed or refused, only if you really did.

**Be able to answer without notes:**

1. Who is this for, and what changes for them?
2. Why this approach and not a normal to-do app with a chatbot?
3. Trace one voice command from microphone to screen.
4. How is the overload score calculated, and where is it wrong?
5. What does the AI do, and what happens when it fails?
6. What data leaves the device?
7. What was in the starting project, and what did you add?
8. What does the MVP not do yet?

**Test of ownership:** change one threshold or add one intent yourself, with Antigravity closed.

## 7. Demo (about 3 minutes)

1. Problem and user (20 s).
2. Add several tasks, check in 2/5, see the offer and its reason (40 s).
3. "Give me something small": the agent breaks down one task (40 s).
4. Start with a Hinglish voice command, pause with an open palm (40 s).
5. Reload to show the data is real. Turn off the network to show the fallback (20 s).
6. Test results, limitations, your contribution (20 s).

## 8. Final checklist

- [ ] Official problem statement pasted and every feature maps to it
- [ ] No fake data or unsupported claims
- [ ] Core loop works without camera, microphone or AI
- [ ] `npm ci`, lint, typecheck, tests, build and CI pass
- [ ] No secrets in git history
- [ ] Live link works
- [ ] `AI_USAGE.md` and `DECISIONS.md` are true and you can defend them
