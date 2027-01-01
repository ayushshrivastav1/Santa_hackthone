# Engineering & Product Decisions

Concise log of the key choices made while building **NeuroEase**, what alternatives were rejected, and why.

## 1. Local-First Browser Storage Over Accounts / Cloud DB
- **Chose:** Versioned `localStorage` (`neuroease-state-v1`) validated with `zod` v4, with legacy key migration and one-click **Clear all saved data**.
- **Rejected:** Mandatory login or cloud database in the MVP.
- **Why:** Users who feel overwhelmed stall at sign-up walls. Keeping tasks, mood check-ins, focus sessions, and settings in the browser gives instant zero-friction onboarding and strong default privacy.

## 2. Offer Calm Mode Instead of Auto-Switching
- **Chose:** Explainable overload score (`mood + open tasks + early timer stops + break gap`) that **asks** *"Want a calmer view?"* with the exact reason shown and a **10-minute snooze**.
- **Rejected:** Automatically forcing users into Calm Mode or displaying fake stress percentages.
- **Why:** Taking control away during stress increases frustration. A transparent estimate labeled *"not a medical measurement"* respects user agency.

## 3. Primary Deployment on Netlify Over Upgrading Google Cloud Billing
- **Chose:** Primary live deployment on **Netlify** (`https://neuroease-santa-hackthone.netlify.app`) using Nitro's `netlify` preset with server-side `GEMINI_API_KEY` and `GNANI_API_KEY`. Kept the verified Cloud Run `.run.app` address (`https://neuroease-7ims64cndq-de.a.run.app`) as a backup mirror.
- **Rejected:** Upgrading Google Cloud Starter Tier to a paid billing account just to enable Secret Manager, and rejected putting plaintext secrets in Starter Tier Cloud Run env vars.
- **Why:** Avoids unnecessary billing setup for an MVP while keeping live Gemini + Gnani API keys strictly inside server-side functions.

## 4. Real `.run.app` URL Over Custom `.cloud.run` Link in Docs
- **Chose:** Document `https://neuroease-7ims64cndq-de.a.run.app` (returned directly by `gcloud run services describe`).
- **Rejected:** Keeping `https://santa-hackthone.cloud.run` in `README.md`.
- **Why:** External testing showed `santa-hackthone.cloud.run` did not resolve reliably for visitors, whereas `.run.app` is the authoritative Cloud Run URL.

## 5. `gemini-3.1-flash-lite` Over `gemini-3.8-flash` for Sunbeam AI
- **Chose:** Default `GEMINI_MODEL` set to `gemini-3.1-flash-lite` with compact `untrustedTaskData` context included on turn 1.
- **Rejected:** `gemini-3.8-flash` with default thinking enabled.
- **Why:** Live benchmarking showed `gemini-3.8-flash` spent **146 seconds** generating thinking tokens before issuing a tool call (causing constant 12s timeouts in production), whereas `gemini-3.1-flash-lite` returned valid `break_down_task` tool calls in **~0.5–1.5 seconds**.

## 6. Deterministic Crisis Safety Check Before Any Parser or AI Model
- **Chose:** Local regex safety gate (`src/lib/agent/safety.ts`) routing self-harm phrases in English, Hinglish, and **Devanagari Hindi** directly to **Tele-MANAS `14416`** (`1800-891-4416`) / `112`.
- **Rejected:** Letting an LLM classify crisis messages or relying only on English apostrophe-strict patterns.
- **Why:** Crisis messages must never depend on network availability, latency, or external model behavior. Expanded patterns after manual testing caught `"marne ka mann karta hai"`, `"मैं मरना चाहता हूँ"`, and `"i cant go on anymore"`, while keeping everyday idioms like `"this deadline is killing me"` unflagged.

## 7. No Delete Tool + Mandatory Approval Gate for AI Breakdowns
- **Chose:** 7 `zod`-validated Sunbeam tools with **no delete tool**, `untrustedTaskData` prompt-injection wrapping, and an **Approve & save / Dismiss** card for any proposed breakdown.
- **Rejected:** Allowing Gemini to modify or delete user task lists autonomously.
- **Why:** Protects users against accidental data loss and prompt injection inside task titles.

## 8. Simulated Desk Light Label & Dropped Unused Python Backend
- **Chose:** Keep the `/dashboard` desk light preview clearly labeled **`Simulated`**, and remove the unused legacy Python backend folder (`localhost:5000` / `socket.io-client`).
- **Rejected:** Claiming live MQTT hardware control without hardware attached.
- **Why:** Keeps every claim in the UI and README completely honest and deployable as one self-contained web app.

## 9. Raise Floating Sunbeam Button (`bottom-16`)
- **Chose:** Position the floating Sunbeam button at `bottom-16` instead of `bottom-4`.
- **Rejected:** Leaving it pinned to the bottom-right corner.
- **Why:** Live verification on Netlify Free hosting showed Netlify's injected `"Powered by Netlify"` badge covered the center of the Sunbeam button and intercepted clicks.
