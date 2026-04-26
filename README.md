# Live Interview Preparation MVP

Next.js app for Gemini Live interview simulations with transcript-only storage and Agent2 post-interview evaluation.

## Run locally

```bash
cp .env.example .env
docker compose up -d postgres
npx prisma migrate dev
npm run dev
```

Open `http://localhost:3000`.

## Environment

- `GEMINI_API_KEY`: enables real `gemini-3.1-flash-live-preview` voice sessions. Without it, the UI uses text/mock fallback.
- `DATABASE_URL`: Postgres connection for Prisma.
- `AGENT2_EVALUATOR_URL`: optional Agent2 evaluator endpoint, e.g. `http://localhost:8025/tasks?mode=sync`.
- `AGENT2_API_TOKEN`: optional bearer token for Agent2 auth.

## Agent2 evaluator

The evaluator agent lives at:

```text
./agent-two/agents/interview-evaluator
```

This repository is self-contained: a copy of Agent2 is included in `./agent-two`.

Start the evaluator locally:

```bash
cd agent-two
uv sync --extra dev
set -a && source .env.example && set +a
uv run python - <<'PY'
import uvicorn
from shared.api import create_app

uvicorn.run(create_app("interview-evaluator"), host="127.0.0.1", port=8025)
PY
```

For real Agent2 LLM evaluation, put an `OPENROUTER_API_KEY` into `agent-two/.env`.
Without it, Agent2 returns a schema-valid mock response. The Next.js app still works.

For the Next.js app, set:

```bash
AGENT2_EVALUATOR_URL="http://localhost:8025/tasks?mode=sync"
AGENT2_API_TOKEN="dev-token-change-me"
```

## Smoke validation

With the dev server running:

```bash
npm run smoke:app
```

The CLI loads the provided markdown artifacts, checks the Gemini Live token endpoint, creates a session, appends transcript turns, finishes the interview, and verifies that a report is produced.

Use this when you explicitly require a real Gemini token:

```bash
npm run smoke:app -- --live-required
```

That mode fails if `GEMINI_API_KEY` is not configured. Without a key, the app intentionally validates the text/mock fallback path.

Use this to open a real Gemini Live WebSocket and verify that the model returns an audio/text signal:

```bash
npm run smoke:app -- --live-required --live-probe
```
