## NeuroEase app structure

- Keep `/` as the welcome page, `/dashboard` as the dashboard, each workflow in its own TanStack file route, and the shared navigation shell in `src/routes/__root.tsx`; this gives users a clear entry point without hiding app workflows.
- `src/hooks/useNeuroEase.tsx` stays the only store screens use. Pure logic goes in `src/lib/engines/` and agent parsing/tool logic goes in `src/lib/agent/`.
- Keep global hover text-to-speech (`TTSProvider`) and hidden Google Translate integration (`GoogleTranslateWidget`) in `src/components/neuroease/language-tts.tsx`.

## MVP build rules

1. Keep the visual design. Small controls built from existing `Button` and `Panel` are allowed.
2. `useNeuroEase.tsx` stays the only store screens use. Logic goes in `src/lib/engines/` and `src/lib/agent/`.
3. No random or hardcoded numbers shown as user data. Sample tasks are labelled "Example".
4. API keys stay in server env variables only (never `VITE_`-prefixed).
5. Browser APIs run client side only.
6. Every camera, microphone, or AI feature has a fallback.
7. The UI and README claim only what the code does.
8. Explain each new file in plain words before committing it.
