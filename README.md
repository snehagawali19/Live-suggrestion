# Live Meeting Copilot MVP (Groq-only)

Polished 3-column MVP for live meeting assistance:

- Left: microphone + rolling transcript chunks
- Middle: exactly 3 live suggestions per refresh batch
- Right: persistent chat (suggestion expansion + freeform Q&A)

Models used:

- Transcription: `whisper-large-v3`
- Suggestions and chat answers: `openai/gpt-oss-120b`

## Stack Choices

- Next.js 15 + TypeScript (App Router)
- Native browser MediaRecorder for chunked audio capture
- Simple CSS (fast to iterate, no heavy UI/state libraries)
- Server route handlers as Groq API proxy (API key passed from client header)

## Setup

1. Install dependencies:

```bash
npm install
```

2. Start locally:

```bash
npm run dev
```

3. Open:

```text
http://localhost:3000
```

4. Open Settings in the app and paste your Groq API key.

No key is hardcoded. No auth required.

## Local Run Notes

- API key is stored only in browser localStorage for convenience.
- Clearing browser data removes key/settings.
- Session state resets on reload (as requested).

## Deployment

### Vercel (recommended)

1. Push repo to GitHub.
2. Import project in Vercel.
3. Build command: `npm run build`
4. Output: Next.js default.
5. Deploy.

No server environment secrets are required because users provide their own Groq API key in-app.

### Any Node host

```bash
npm install
npm run build
npm run start
```

Serve on your preferred port with `PORT`.

## App Features

1. **Mic + Transcript**
- Start/stop microphone.
- MediaRecorder chunks audio roughly every `refreshIntervalSec` (default 30s).
- Each chunk sent to `/api/transcribe` -> Groq Whisper.
- Transcript auto-scrolls to newest chunk.
- Handles permission/API errors with visible feedback.

2. **Live Suggestions**
- After transcript updates, suggestions are generated automatically.
- Manual refresh flow enforces order: flush transcript first, then suggestions.
- Suggestions always rendered as batches, newest at top.
- Exactly 3 cards per batch with structured fields (`type`, `title`, `preview`, `why_now`, `expand_prompt`).
- JSON validation + one retry; graceful fallback batch if malformed.

3. **Chat**
- Clicking a suggestion appends it to chat and triggers expanded answer.
- Users can also ask freeform questions.
- Chat is continuous for the active session.
- Uses transcript context + recent chat history.

4. **Export**
- Export full session as JSON or TXT.
- Includes timestamps for transcript chunks, suggestion batches/items, and chat messages.
- Includes active settings (excluding API key).

## Prompt Strategy

Three editable prompts are provided in Settings with strong defaults:

1. **Live suggestion prompt**
- Forces JSON output and exactly 3 suggestions.
- Prioritizes relevance, timing, diversity, and non-generic suggestions.
- Encourages varied suggestion types and anti-duplication behavior.

2. **Expanded suggestion answer prompt**
- Gives direct answer first.
- Separates transcript-grounded details, inference, and general guidance.
- Explicit uncertainty handling when facts are missing.

3. **Freeform chat prompt**
- Same groundedness policy.
- Clear structure for trust and auditability.

All prompts are user-editable at runtime.

## Context-Window Strategy

Configurable windows are used to bound latency/token load:

- Live suggestions: recent transcript only (default 5000 chars) + compact suggestion history.
- Expanded answer: wider transcript window (default 12000 chars).
- Freeform chat: medium transcript window (default 10000 chars) + recent N chat messages (default 8).

Transcript is stored as timestamped raw chunks and sliced by char-count windows for simple, fast control.

## Latency Tradeoffs

- Chunked capture (30s) is reliable and simpler than full streaming.
- Suggestion prompt kept short and schema-like to reduce generation latency.
- Suggestion JSON is validated client-safe and retried once server-side.
- Manual refresh is locked to avoid double-submission races.
- Transcript->suggestion order is preserved for consistency.

## File Structure

```text
app/
  api/
    chat/route.ts
    suggestions/route.ts
    transcribe/route.ts
  globals.css
  layout.tsx
  page.tsx
components/
  ChatPanel.tsx
  SettingsPanel.tsx
  SuggestionsPanel.tsx
  TranscriptPanel.tsx
lib/
  defaults.ts
  types.ts
  utils.ts
  server/groq.ts
```

## Known Limitations

- MediaRecorder format support varies slightly across browsers.
- No diarization or speaker separation.
- Context truncation is character-based, not semantic retrieval.
- API key is client-provided per session/browser (no org-wide auth management).
- If transcript is silent/empty, suggestions may skip until meaningful content appears.

## What I’d Improve Next

1. Add optional lightweight rolling summary to strengthen long-session coherence.
2. Add transcript search + jump-to-time UX.
3. Add robust schema enforcement with zod and stricter route-level validation.
4. Add unit tests for prompt windowing and malformed JSON recovery.
