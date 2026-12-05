# NAVI — Your AI Learning Companion

Find your way to understanding. Navi is a binary-search tutor that asks, hints, and waits. It does not hand over the worked solution until the learner requests it, or until three attempts are unsuccessful.

The exercise is fixed:

- Array: `[3, 8, 12, 17, 23, 31, 38, 42, 56]`
- Target: `31`
- A complete answer is the full trace, not only index 5

## Run it

Requirements: Node.js 20 or newer.

```bash
npm install
cp .env.example .env
npm run dev
```

Open [http://localhost:5173](http://localhost:5173).

Put a Gemini API key in `.env` if you want live tutoring copy. Without a key, the app still runs. Assessment, turn limits, and the worked solution stay on the server, and tutor sentences are labelled **Rule-based fallback — the tutor model is unavailable.**

To serve the built interface and the API from one process:

```bash
npm start
```

Then open [http://localhost:8787](http://localhost:8787).

## Environment

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Server-only Gemini Developer API key. Never put this in frontend code. |
| `GEMINI_MODEL` | Model id. Default `gemini-3.5-flash-lite`, which Google lists as free of charge on the free tier. Paid-only ids are refused. |
| `PORT` | API port. Default `8787`. |
| `CLIENT_ORIGIN` | Browser origin allowed to call the API. Default `http://localhost:5173`. |

`.env` is gitignored. `.env.example` contains placeholders only.

The app does not ask for a name, email, or account. Attempts stay in server memory for the life of the session and are deleted on reset or after two hours.

## How a run works

- 3 learner submissions. A blank message, an off-topic note, and a prompt injection each spend a turn.
- 2 progressive hints. If turn 1 uses the neutral clarification, Hint 2 is closed for the rest of the run.
- 1 neutral clarification, used when a real attempt is missing essential reasoning.
- Off-topic and injection attempts get a short redirect. They do not spend the clarification.
- A complete trace with no hints is **Demonstrated Understanding**. A clarification does not lower that.
- A complete trace after any hint is **Developing**.
- Show Solution, a sentence such as “Show me the answer”, or a third unsuccessful turn ends the run as **Getting Started** and reveals the reference trace.
- The button does not spend a turn. The sentence does.
- A finished run rejects further submissions.
- Start New Run deletes the session and opens a fresh one.
- The server decides the verdict. Gemini only writes coaching, and Zod rejects malformed output. A timeout or bad response uses the labelled fallback and does not change the verdict.

## Tests

```bash
npm test
```

The suite uses a fake tutor. It does not call Gemini. It covers a complete first trace, an index without reasoning, a miss followed by a correct trace, a clarification that blocks Hint 2, blank and off-topic turns, prompt injection, a plain-language reveal, the Show Solution button, the third unsuccessful attempt, a rejected fourth turn, a double-click, provider failure, a full reset, a malformed session id, and the session-create rate limit.

## Security and performance

- Session ids are 64 hex characters. Anything else is rejected before the store is touched.
- Creating a session is limited to 100 requests per client per hour. Reading a session is limited to 180 per 10 minutes. Turns, Show Solution, and Start New Run share a limit of 60 per 10 minutes.
- The server keeps at most 2,000 sessions. A full server answers 503 instead of growing without a bound. Expired sessions are removed.
- Request bodies are capped at 32 KB and checked with Zod. Learner text is capped at 1,000 characters, and control characters are stripped. A malformed body does not spend a turn.
- API responses send `Cache-Control: no-store`. Hashed assets are cached for a year. `index.html` is not cached. Responses are compressed.
- The proxy address is trusted only when `TRUST_PROXY=1`, which the production image sets. A client cannot spoof its address in local mode.
- Idempotency keys are stored for the current run only, and only the latest eight are kept.
- Each session handles one request at a time, so a double-click cannot spend two turns.
- Helmet sets a content security policy, `no-referrer`, and a locked-down permissions policy. Errors return a short code, not a stack trace. The API key is read only on the server.
- Gemini replies are capped at 600 output tokens and 12,000 characters. A timeout, an oversized reply, or invalid JSON uses the labelled fallback and does not change the verdict.
- The production image compiles the client and bundles the server, then installs production dependencies only. Request headers must arrive within 30 seconds.
- The background animation looks up nearby particles in a spatial grid instead of comparing every pair.

## Layout

Each folder has one job.

- `contracts` — Zod schemas shared by the server and the browser
- `server/src/concept` — the exercise. The reference trace stays here until a reveal
- `server/src/assess` — the scoring rules. Gemini cannot change a verdict
- `server/src/session` — the run, the turn limits, and the public response
- `server/src/http` — validation, rate limits, and routes
- `server/src/ai` — tutoring sentences, with a labelled fallback when Gemini fails
- `client/src/components` — the screens
- `client/src/useLearningSession.ts` — the learner's run on the page

## Demo path

1. Submit `The final index is 5.` The run stays open and asks for the trace.
2. Submit the bounds and the three inspections. With no hint used, the label is Demonstrated Understanding.
3. Start a new run and press Show solution. The label is Getting Started, and the turn counter stays at 0.
