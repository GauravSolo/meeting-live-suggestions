# TwinMind — Live Suggestions

A three-column web app that listens to a live conversation through the mic,
transcribes it in ~30s chunks, and surfaces 3 context-aware suggestion cards
every ~30s. Tap a card to get a detailed answer in the chat panel, or ask
anything directly.

Built for the TwinMind take-home assessment.

## Quick start

```bash
npm install
npm run dev
# open http://localhost:3000
```

1. Click **⚙ Settings** (top right).
2. Paste your Groq API key (`gsk_…`). It stays in your browser — the server
   only sees it on the request header of each Groq-proxy call and never
   persists it.
3. Close Settings, click **Start**, and begin talking.

The first transcript chunk appears after ~30 seconds, and the first batch of
3 suggestions appears shortly after. Use **↻ Refresh** for an on-demand
batch.

## Deployment

Zero-config on Vercel:

```bash
vercel          # first-time link
vercel --prod   # deploy
```

No environment variables are required — the app asks the user for their own
Groq key.

## Stack choices

- **Next.js 15 (App Router) + TypeScript + Tailwind.** Single deployable unit
  on Vercel, idiomatic route handlers for the Groq proxy, zero extra
  infrastructure.
- **Server proxy for Groq.** The browser holds the user-pasted key in
  `localStorage` and sends it as `x-groq-key` on each request to our own
  `/api/*` routes, which forward to Groq. This keeps all network
  interaction inside our domain (no CORS surprises), makes streaming easy,
  and matches the architecture a real product would ship.
- **MediaRecorder with fixed 30s timeslice chunks.** The brief specifies
  ~30s cadence; no VAD, no overlap stitching, no streaming ASR. Chunks are
  serialized FIFO to keep transcript order deterministic.
- **Groq Whisper Large V3 for transcription; Groq `openai/gpt-oss-120b`
  for suggestions and chat.** Locked by the brief.
- **SSE streaming for `/api/detail` and `/api/chat`.** First token lands in
  ~500ms–1s; the suggestion endpoint returns a single JSON object (we need
  the whole thing) so it is non-streaming.
- **`response_format: json_object` + a strict schema prompt + one repair
  retry** for suggestions, so malformed JSON never reaches the UI.
- **Single `useReducer` context for session state.** Simpler than lifting
  props, cheaper than adding Zustand. Export is a trivial serialization.
- **No database, no auth, no persistence across reload.** Settings persist
  in `localStorage`; session data is in memory and wipes on reload — per the
  brief.

## Prompt strategy

Prompts live in `src/lib/prompts.ts` and are all user-editable in Settings
(defaults are shipped as the "optimal" baseline).

### Live suggestion prompt — the core of this assignment

The prompt is built around one observation: **the preview is the product**.
Most live-suggestion demos fail because the card previews are teasers
("Here's an important fact to consider…") that force the user to click to
get the value. That defeats the point during a live conversation — the user
doesn't have time to drill in. So the prompt makes the preview-must-stand-
alone rule a hard rule, not a stylistic suggestion.

Other hard rules in the prompt:

- Exactly 3 cards, each tagged with one of five types: `question_to_ask`,
  `talking_point`, `answer`, `fact_check`, `clarifying_info`.
- Grounded in the most recent turn. Older content only counts if it ties to
  what was just said.
- Variety: don't return three cards of the same type unless the moment truly
  demands it.
- Freshness: we pass the titles+types of the last 2 batches so the model
  doesn't repeat itself.
- Specificity: prefer concrete names, numbers, and steps.
- Length: title ≤ 8 words, preview ≤ 40 words. No markdown, no emojis, no
  trailing punctuation on titles.

A short **selection heuristic** tells the model when to bias toward which
card type:

- A question was just asked → at least one `answer` card.
- A checkable claim was just made → at least one `fact_check` card.
- Interview / sales / negotiation posture → bias toward `question_to_ask`
  and `talking_point`.
- Otherwise → mix `clarifying_info` + `talking_point` + `question_to_ask`.

A **silence mode** rule handles the "nothing substantive said yet" case:
still return 3 cards, but frame them as conversation-starters based on
whatever topic is implied.

### Context sent per call

| Call | Transcript context | Other context |
|---|---|---|
| `/api/suggest` | last **3500 chars** (default, editable) | types + titles of last 2 batches |
| `/api/detail` | full transcript, capped at 60k chars | full chat history + the tapped card |
| `/api/chat` | full transcript, capped at 60k chars | full chat history |

Context sizes are editable in Settings. 3500 chars is roughly 2–3 minutes
of dialogue and keeps the suggest call under ~2s end-to-end.

### Detailed-answer prompt

Branches on the card's `type`:

- `question_to_ask` / `talking_point` → give the exact wording to say, then
  short bullets on why it lands and expected follow-ups.
- `answer` → answer the question in the first sentence, then expand.
- `fact_check` → verdict in the first sentence (true / false / partially
  true / unverifiable), then specifics.
- `clarifying_info` → lead with the definition/fact, then short context.

Target length is 120–220 words; the prompt tells it not to pad.

### Chat prompt

Direct answer first, transcript-grounded, no filler openings, exact
quotes only. Matches the user's register so short questions get short
answers.

## Latency

Rough measurements on a warm connection (exact numbers vary with Groq load):

| Action | Wall-clock |
|---|---|
| 30s audio chunk → transcript appended | ~1–3s |
| Refresh click → 3 suggestions rendered | ~1–2s after the in-flight chunk finishes |
| Card click / chat send → first token | ~0.5–1s |

Optimizations applied:

- Streaming SSE for detail and chat.
- `response_format: json_object` for suggestions to avoid re-parsing markup.
- Tight `max_tokens` caps (500 for suggest, 900 for chat/detail).
- Recorder chunk posts are serialized but transcription does not block UI —
  each column has its own spinner state.
- Skip `/api/suggest` if the recent transcript tail is unchanged since the
  last batch (no new words → no new call).
- Manual refresh: forces an in-progress chunk to flush (`MediaRecorder.
  requestData()`), awaits transcription, then fires suggest — so the refresh
  always sees the most recent words.

## Settings

Persisted in `localStorage` under `twinmind.settings.v1`:

- Groq API key
- Live suggestion prompt (editable, reset button)
- Detailed answer prompt (editable, reset button)
- Chat prompt (editable, reset button)
- Live context (chars) — default 3500
- Detail/chat context (chars; 0 = full, capped at 60k server-side) — default 0

## Export

The **Export** button downloads a JSON file with everything needed to
evaluate the session:

```json
{
  "session": { "startedAt": "…", "endedAt": "…", "durationMs": … },
  "transcript": [{ "id", "startedAt", "endedAt", "text" }, …],
  "suggestionBatches": [{ "id", "createdAt", "trigger", "suggestions": [{ "id","type","title","preview" }] }, …],
  "chat": [{ "id", "role", "createdAt", "content", "sourceCardId"? }, …]
}
```

Timestamps are ISO-8601. Batches are exported in chronological order
(oldest first) regardless of UI order.

## Project structure

```
src/
├── app/
│   ├── layout.tsx
│   ├── page.tsx                    three-column shell + first-run banner
│   ├── globals.css
│   └── api/
│       ├── transcribe/route.ts     Whisper proxy (multipart → JSON)
│       ├── suggest/route.ts        3-card generator (JSON mode + repair retry)
│       ├── detail/route.ts         click-a-card → streamed detail (SSE)
│       └── chat/route.ts           free-form chat → streamed answer (SSE)
├── components/
│   ├── Header.tsx
│   ├── TranscriptColumn.tsx
│   ├── SuggestionsColumn.tsx
│   ├── SuggestionCard.tsx
│   ├── ChatColumn.tsx
│   ├── SettingsDialog.tsx
│   └── ExportButton.tsx
├── hooks/
│   ├── useRecorder.ts              MediaRecorder wrapper + 30s chunks
│   ├── useSuggestions.ts           auto-refresh loop + manual refresh
│   └── useChatStream.ts            SSE consumer for chat + detail
└── lib/
    ├── groq.ts                     server-side Groq helpers
    ├── sse.ts                      Groq → browser SSE bridge
    ├── prompts.ts                  DEFAULT_* prompts (editable in UI)
    ├── settings.tsx                SettingsProvider + localStorage
    ├── session.tsx                 SessionProvider + reducer
    ├── export.ts                   build & download session JSON
    ├── types.ts
    └── id.ts
```

## Tradeoffs I deliberately made

- **Fixed 30s chunks over VAD-based chunking.** The brief explicitly asks
  for ~30s cadence and warns against over-engineering. VAD would give a
  slightly cleaner transcript but adds a dependency and complexity.
- **Server proxy over direct browser → Groq.** Direct would shave one hop
  but exposes the key and the model calls to the client bundle. The proxy
  keeps the architecture standard and lets us transform the streaming
  response into a tidy `{ delta }` SSE contract.
- **One repair retry for suggest JSON, not multiple.** If the model
  returns malformed JSON twice, show an error — don't loop silently.
- **Only the last 2 batches in the anti-repetition prompt.** Longer
  lookback steers the model too hard away from what's actually relevant
  right now.
- **No tests.** The brief doesn't ask for them and they wouldn't catch the
  real failure mode (prompt quality). Manual QA against the verification
  plan is the right call here.

## Verification (end-to-end, <5 min)

1. `npm run dev`, open `http://localhost:3000`.
2. Paste a Groq API key in Settings → Save. Banner disappears.
3. Click **Start**. Speak for ~45s including a direct question ("what's the
   capital of Mongolia?"), a checkable claim ("Python 3.12 was released in
   2024"), and some filler.
4. Within ~32s the first transcript segment appears (left column).
5. Within ~35s the first batch of 3 suggestions appears pinned at the top of
   the middle column. Expect a mix of types, at least one `answer` card for
   the Mongolia question, at least one `fact_check` touching Python 3.12.
6. Click the `fact_check` card → it appears as a user-style message in the
   right column and the assistant streams a grounded verdict.
7. Type "summarize the key claims so far" in the chat → streams a grounded
   answer.
8. Click **↻ Refresh** → a new batch pins on top with `(manual)` label.
9. Click **Stop** → final partial chunk flushes into the transcript.
10. Click **Export** → downloads a JSON file with transcript, all batches,
    and chat messages (all ISO timestamps).

## License

MIT. Assessment submission — not intended as production software.
