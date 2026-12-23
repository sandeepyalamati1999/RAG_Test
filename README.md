# Local LLM Playground

A beginner-friendly full-stack app for chatting with **local Ollama models**, with request logging,
token usage tracking and cost tracking.

- **Frontend:** React + Vite (`frontend/`)
- **Backend:** Node.js + Express + MongoDB/Mongoose (`backend/`)
- **LLM:** Ollama local API (`llama3.2:3b` for text generation)

`bge-m3:latest` (configured as `EMBEDDING_MODEL`) turns uploaded documents into vectors, stored in Qdrant.

---

## Features

**Playground:** a chat with the default model (`DEFAULT_MODEL`). Text appears as it is generated, a **Stop**
button cancels the generation and keeps the partial text, and answers can be copied. Tokens, timings and
cost of each request are in **Request Logs**.

**Document Upload:** upload PDF, DOCX and TXT files. They are split into chunks and stored in Qdrant.

**Ask AI:** a chat that answers only from the uploaded documents and lists the document parts it used.

**Usage Dashboard:** totals calculated from MongoDB: total/successful/failed requests, input/output/total
tokens, total estimated API cost, average response time, total model execution time and an optional
local infrastructure estimate.

**Request Logs:** a paginated table with model and status filters, plus a detail view for each request
(full prompt, response, tokens, timings, cost and error).

**Status indicator:** the header shows whether the API, Ollama and MongoDB are reachable.

---

## Project structure

```
RAG_TEST/
├── AI/                all AI code: llmController, ollamaService, tokenUsage, costCalculator, pricing, ndjson, textExtractor, chunker, embeddingService,
│                      vectorStore, ingestService, ingestAll, retriever, ragService, ragController, ask
├── backend/
│   ├── config/        env.js (settings), db.js (MongoDB connection)
│   ├── controllers/   documentController.js (upload, list and view documents)
│   ├── models/        RequestLog.js, Document.js (Mongoose schemas)
│   ├── routes/        llmRoutes.js, documentRoutes.js, ragRoutes.js
│   ├── services/      logService.js, usageService.js
│   ├── utils/         AppError, validators, upload, errorHandler
│   ├── tests/         unit tests (node:test)
│   ├── .env.example
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/   reusable UI pieces (Chat, ChatAnswer, LogsTable, …)
│   │   ├── pages/        PlaygroundPage, DashboardPage, LogsPage, DocumentsPage, AskPage
│   │   ├── services/     api.js (all backend calls)
│   │   ├── utils/        format.js (display helpers)
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── vite.config.js    (proxies /api to the backend)
│   └── package.json
└── README.md
```

---

## Prerequisites

- Node.js **20.19+** (needed by Vite 8)
- MongoDB running locally (default `mongodb://127.0.0.1:27017`)
- Ollama running (`http://localhost:11434`) with `llama3.2:3b` installed

## Getting started

```bash
# 0. Vector database (Qdrant, needs Docker). Dashboard: http://localhost:6335/dashboard
docker compose up -d

# 1. AI packages (once)
cd AI && npm install && cd ..

# 2. Backend
cd backend
cp .env.example .env      # then adjust if needed
npm install
npm run dev               # http://localhost:5000  (npm start for no auto-reload)

# 3. Frontend (in a second terminal)
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Open **http://localhost:5173**.

### Backend `.env`

| Variable | Default | Description |
|---|---|---|
| `PORT` | `5000` | Backend port |
| `CORS_ORIGIN` | `http://localhost:5173` | Allowed frontend origin(s), comma-separated |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/local_llm_playground` | MongoDB connection string |
| `OLLAMA_BASE_URL` | `http://localhost:11434` | Ollama API URL |
| `DEFAULT_MODEL` | `llama3.2:3b` | Model used by the Playground and Ask AI |
| `EMBEDDING_MODEL` | `bge-m3:latest` | Turns document chunks into vectors |
| `VECTOR_DB_URL` | `http://localhost:6335` | Qdrant (vector database) URL |
| `VECTOR_COLLECTION` | `document_chunks` | Qdrant collection that holds the chunks |
| `OLLAMA_TIMEOUT_MS` | `120000` | Generation timeout |
| `MAX_PROMPT_LENGTH` | `20000` | Max prompt length in characters |
| `COST_CURRENCY` | `INR` | Currency label for costs |
| `INFRA_COST_PER_HOUR` | *(empty)* | Optional local infrastructure cost per hour of model execution |

### Frontend `.env` (optional)

| Variable | Default | Description |
|---|---|---|
| `VITE_BACKEND_URL` | `http://localhost:5000` | Where the Vite dev proxy sends `/api` requests |
| `VITE_API_BASE_URL` | *(empty)* | Call the backend directly (e.g. for `npm run build` deployments) |

---

## API

All responses have the form `{ "success": true, "data": … }` or
`{ "success": false, "error": { "code", "message", "requestId?" } }`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/llm/generate` | Body `{ "prompt": "...", "model": "llama3.2:3b", "stream": false }`. Generates a response, returns usage, timing and cost, and logs the request. `"stream": true` switches to streaming (see below). |
| `GET` | `/api/llm/models` | Installed local text-generation models (embedding-only and cloud models are listed separately and are not selectable). |
| `GET` | `/api/llm/logs?page=1&limit=10&model=&status=` | Paginated logs (newest first). `status` = `success` or `failed`; `limit` ≤ 100. |
| `GET` | `/api/llm/logs/:id` | One log, by `requestId` (UUID) or MongoDB `_id`. |
| `GET` | `/api/llm/usage` | Aggregated usage statistics. |
| `POST` | `/api/rag/ask` | Body `{ "question": "..." }`. Answers from the uploaded documents and returns the source chunks. |
| `GET` | `/api/health` | API / MongoDB / Ollama status. |

Example:

```bash
curl -X POST http://localhost:5000/api/llm/generate \
  -H "Content-Type: application/json" \
  -d '{"prompt":"What is a large language model?","model":"llama3.2:3b"}'
```

### Streaming (`"stream": true`)

The response is **NDJSON** (`Content-Type: application/x-ndjson`): one JSON event per line.

```
{"type":"start","requestId":"…","model":"llama3.2:3b"}
{"type":"chunk","text":"The"}
{"type":"chunk","text":" moon"}
…
{"type":"done","data":{ …same shape as the non-streaming "data"… }}
```

- Token usage and timings are in the final `done` event. Ollama only reports them at the end, and
  `timing.timeToFirstTokenMs` is added.
- Errors before any text is generated (empty prompt, model not installed, Ollama down) come back as
  normal JSON errors with the usual HTTP status.
- Errors after streaming has started (e.g. a timeout) arrive as `{"type":"error","error":{code,message,requestId}}`.
- If the client disconnects (the UI's **Stop** button), the backend cancels the Ollama generation and
  logs the request as `failed` / `CANCELLED`, keeping the partial text.

```bash
curl -N -X POST http://localhost:5000/api/llm/generate \
  -H "Content-Type: application/json" \
  -d '{"prompt":"Name three planets.","model":"llama3.2:3b","stream":true}'
```

---

## How tracking works

**Tokens** come only from Ollama's response metadata: `prompt_eval_count` gives input tokens,
`eval_count` gives output tokens, and total tokens is their sum. Nothing is estimated. If Ollama leaves
a value out, it is stored as `null`, shown as **N/A**, marked "usage data unavailable", and left out of
the dashboard totals (which also report how many requests had no usage data).

**Timing:** `responseTimeMs` is the wall-clock time the backend measured for the Ollama call. The raw
Ollama durations (`total_duration`, `load_duration`, `prompt_eval_duration`, `eval_duration`, in
nanoseconds) are stored in `ollamaMetrics`. The first request after Ollama starts includes model load
time, so it is slower.

**Cost:**
- *Direct API cost* is always ₹0 for local Ollama models.
- *Infrastructure estimate* is optional and kept separate: model execution hours × `INFRA_COST_PER_HOUR`.
- To track a paid cloud provider later, add its **official** per-1M-token prices to
  `AI/pricing.js`. No prices are invented or included.

**Logging:** both successful and failed generations are saved. If MongoDB is down, generation still
works: the response comes back with `logged: false` and a warning, and is never reported as a failure.
Requests rejected by input validation (empty prompt, malformed JSON) get a `400` and are not logged,
because no generation was attempted. Only the prompt, response and metrics are stored, never secrets.

---

## Error handling

| Situation | HTTP | Code |
|---|---|---|
| Empty prompt | 400 | `EMPTY_PROMPT` |
| Invalid body / JSON / params | 400 | `INVALID_REQUEST` / `INVALID_JSON` |
| Model not installed | 404 | `MODEL_NOT_FOUND` |
| Embedding-only or cloud model selected | 400 | `MODEL_NOT_SUPPORTED` |
| Ollama not running | 503 | `OLLAMA_UNAVAILABLE` |
| Generation timeout | 504 | `OLLAMA_TIMEOUT` |
| Streaming cancelled by the client | (logged only) | `CANCELLED` |
| Ollama generation error | 502 | `GENERATION_FAILED` |
| MongoDB unavailable (logs/usage endpoints) | 503 | `DB_UNAVAILABLE` |

The backend starts even when MongoDB is down and retries the connection every 10 seconds.

---

## Tests

```bash
cd backend && npm test        # unit tests: token extraction, cost calculation, validation, NDJSON parsing
cd frontend && npm run build  # production build check
```

To clear all logged requests:
`mongosh local_llm_playground --eval "db.requestlogs.deleteMany({})"`

## Limitations / next steps

- Single-turn prompts (no chat history or system prompt).
- A stopped or failed stream has no token counts, because Ollama only reports usage when generation finishes.
- Ask AI questions are not saved in the request logs. They also work in the terminal: `cd AI && npm run ask -- "your question"`.
- No authentication (intended for local use only).
