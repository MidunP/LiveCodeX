# LiveCodeX

Real-time collaborative coding interview and technical practice platform built with React 19, Monaco Editor, Yjs CRDTs, Express 5, MongoDB, Clerk, Stream Video/Chat, and a pluggable sandboxed code execution backend.

## Features

- **True Real-Time Code Collaboration**: Conflict-free simultaneous editing via Yjs + `y-monaco` over authenticated WebSockets, live remote cursors with participant names and distinct colors, per-language buffers, shared notes, debounced MongoDB persistence, exponential backoff reconnection, and read-only enforcement after session completion.
- **Backend-Controlled Sandboxed Code Execution**: Provider-abstracted execution service (`Piston` self-hosted/whitelisted or `Judge0 CE`) with runtime metadata caching, per-user rate limits, payload/output size limits, timeouts, custom `stdin`, and distinct Compilation Error / Runtime Error / TLE / Service Unavailable states.
- **Automated Problem Judging**: Separated **Run Code** (public examples or custom input) and **Submit Solution** (public + server-side hidden test cases) with type-aware comparison strategies (`exact`, `unorderedArray`, `nestedArray`, `floatTolerance`, `boolean`, `string`, `number`) and persisted submission history.
- **Reliable Session Lifecycle**: Explicit states (`provisioning`, `waiting`, `active`, `completed`, `failed`, `expired`), atomic MongoDB conditional joins preventing race conditions, idempotent join/end, private invite-only rooms with 8-character invite codes, host-only problem switching, private interviewer notes & rubric ratings, and post-session summaries.
- **Resilient HD Video & Chat**: Stable Stream Video & Chat lifecycle using primitive dependencies, StrictMode-safe cancellation, automatic token refresh via `tokenProvider`, unread chat badges, reconnect controls, and non-blocking camera/microphone permission handling.
- **Practice Mode**: Search, difficulty & category filters, bookmarks, solved tracking, recently solved problems, editor preferences, keyboard shortcuts, and source code download.

## Architecture Overview

```mermaid
flowchart LR
  subgraph Client ["Frontend (React 19 + Vite + Vercel)"]
    UI["Workspace UI & Practice Mode"]
    Monaco["Monaco + y-monaco + Yjs"]
    StreamUI["Stream Video & Chat SDK"]
    Axios["Authenticated Axios (Clerk JWT)"]
  end

  subgraph Server ["Backend (Node.js + Express 5 + Render)"]
    API["REST API (/api/*)"]
    WS["Authenticated Yjs WS (/ws/collaboration/:id)"]
    Judge["Execution & Judging Service"]
    Sync["Clerk JIT Sync + Inngest Webhooks"]
  end

  subgraph External ["Data & External Providers"]
    Mongo[("MongoDB Atlas")]
    Clerk["Clerk Auth"]
    Stream["Stream Video & Chat"]
    Sandbox["Isolated Sandbox (Self-Hosted Piston / Judge0 CE)"]
  end

  Axios -->|HTTPS + Clerk JWT| API
  Monaco -->|WSS + Clerk JWT| WS
  StreamUI -->|WebRTC / WS| Stream
  API --> Mongo
  WS --> Mongo
  API --> Judge --> Sandbox
  API --> Clerk
  WS --> Clerk
  Sync --> Mongo
```

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for deep architectural details.

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, Vite 7, Tailwind CSS v4, TanStack React Query v5, React Router v7, Monaco Editor, Yjs, `y-monaco`, Clerk React, Stream Video & Chat React SDKs |
| Backend | Node.js (>=20), Express 5, Mongoose 8, `ws`, Yjs, `y-protocols`, Zod, Helmet, `express-rate-limit`, Clerk Express, Stream Node SDK, Inngest |
| Code Execution | Pluggable isolated providers: self-hosted/whitelisted Piston API or Judge0 CE |
| Testing & Tooling | Vitest, Supertest, `mongodb-memory-server`, React Testing Library, Playwright, ESLint, Prettier, TypeScript JSDoc (`checkJs`) |
| Deployment | Vercel (frontend SPA), Render (backend HTTP + WebSocket), MongoDB Atlas |

## System Requirements

- **Node.js**: `>= 20.0.0`
- **npm**: `>= 10.0.0`
- **MongoDB**: MongoDB Atlas or local MongoDB instance
- **External Accounts**: Clerk, Stream, Inngest (optional for local dev thanks to JIT user sync), and a Code Execution provider (self-hosted Piston via Docker or Judge0 CE).

## Quick Start

### 1. Clone and Install Dependencies

**Windows PowerShell:**
```powershell
git clone https://github.com/MidunP/LiveCodeX.git
cd LiveCodeX
npm run setup
```

**macOS / Linux:**
```bash
git clone https://github.com/MidunP/LiveCodeX.git
cd LiveCodeX
npm run setup
```

### 2. Configure Environment Variables

Copy the example templates (existing `.env` files are never overwritten):

**Windows PowerShell:**
```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

**macOS / Linux:**
```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Fill in the required variables in `backend/.env` and `frontend/.env` (see [Environment Variable Reference](#environment-variable-reference) below).

### 3. Start Development Servers (Frontend + Backend Together)

```bash
npm run dev
```

- Frontend runs on `http://localhost:5173`
- Backend REST API runs on `http://localhost:3000/api`
- Collaborative WebSocket server runs on `ws://localhost:3000/ws/collaboration/:sessionId`

Press `Ctrl+C` once to terminate both servers cleanly.

## Root Commands Reference

| Command | Description |
| --- | --- |
| `npm run setup` | Deterministic dependency installation (`npm ci`) across root, `backend/`, and `frontend/` |
| `npm run dev` | Starts backend and frontend concurrently with prefixed color logs |
| `npm run dev:frontend` | Starts Vite frontend dev server only |
| `npm run dev:backend` | Starts Express + WebSocket backend with nodemon only |
| `npm run build` | Builds frontend production bundle (`frontend/dist`) |
| `npm start` | Starts backend production server (`node backend/src/server.js`) |
| `npm run lint` | Runs ESLint across backend and frontend |
| `npm run lint:fix` | Auto-fixes ESLint issues across backend and frontend |
| `npm test` | Runs all backend and frontend automated tests |
| `npm run test:backend` | Runs backend Vitest + Supertest + WebSocket integration tests (isolated in-memory MongoDB) |
| `npm run test:frontend` | Runs frontend Vitest + React Testing Library tests |
| `npm run test:e2e` | Runs Playwright E2E responsive smoke tests |
| `npm run typecheck` | Runs TypeScript JSDoc `checkJs` type checking across backend and frontend |
| `npm run format` | Formats source files with Prettier |
| `npm run format:check` | Verifies Prettier formatting without modifying files |
| `npm run verify` | Runs `lint`, `typecheck`, `test`, and `build` end-to-end |

## Environment Variable Reference

### Backend (`backend/.env`)

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No (default `3000`) | HTTP + WebSocket listen port |
| `NODE_ENV` | No (`development`) | `development`, `production`, or `test` |
| `LOG_LEVEL` | No (`info`) | `debug`, `info`, `warn`, `error`, `silent` |
| `CLIENT_URL` | Prod required | Comma-separated allowed CORS origins (e.g., `https://your-app.vercel.app`) |
| `DB_URL` | **Yes** | MongoDB connection string |
| `CLERK_PUBLISHABLE_KEY` | **Yes** | Clerk Publishable Key |
| `CLERK_SECRET_KEY` | **Yes** | Clerk Secret Key |
| `STREAM_API_KEY` | Prod required | Stream Video & Chat API Key |
| `STREAM_API_SECRET` | Prod required | Stream Video & Chat Secret |
| `INNGEST_EVENT_KEY` | Optional | Inngest event key for webhook background jobs |
| `INNGEST_SIGNING_KEY` | Optional | Inngest signing key |
| `EXECUTION_PROVIDER` | No (`piston`) | `piston` or `judge0` |
| `EXECUTION_PISTON_URL` | If `piston` | Self-hosted or whitelisted Piston v2 base URL (e.g. `http://localhost:2000/api/v2`) |
| `EXECUTION_PISTON_API_KEY` | Optional | Bearer token for whitelisted/authenticated Piston |
| `EXECUTION_JUDGE0_URL` | If `judge0` | Judge0 CE URL (e.g. `https://judge0-ce.p.rapidapi.com` or self-hosted) |
| `EXECUTION_JUDGE0_API_KEY` | If RapidAPI | Judge0 / RapidAPI key |
| `EXECUTION_JUDGE0_API_HOST` | If RapidAPI | RapidAPI host (`judge0-ce.p.rapidapi.com`) |
| `EXECUTION_TIMEOUT_MS` | No (`10000`) | Per-execution timeout in milliseconds |
| `EXECUTION_MAX_CODE_BYTES` | No (`65536`) | Max submitted source size in bytes |
| `EXECUTION_MAX_OUTPUT_BYTES` | No (`65536`) | Max returned stdout/stderr bytes |
| `EXECUTION_RATE_LIMIT_PER_MIN` | No (`30`) | Max executions per user per minute |
| `SESSION_IDLE_TIMEOUT_MINUTES` | No (`180`) | Idle duration before sessions auto-expire |

### Frontend (`frontend/.env`)

> Never place server secrets in `VITE_*` variables.

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_CLERK_PUBLISHABLE_KEY` | **Yes** | Clerk Publishable Key |
| `VITE_API_URL` | **Yes** | Backend REST API URL (e.g. `http://localhost:3000/api`) |
| `VITE_WS_URL` | Optional | Explicit WebSocket collaboration URL (auto-derived from `VITE_API_URL` if omitted) |
| `VITE_STREAM_API_KEY` | **Yes** | Stream public API key |

## Service Setup Notes

- **Clerk**: Create an application in Clerk Dashboard, copy Publishable/Secret keys, and configure your frontend origins. LiveCodeX performs server-side Just-In-Time (JIT) user sync on first authenticated request so new users never hit 404 even before Clerk/Inngest webhooks deliver.
- **Stream**: Create a Stream app with both Video and Chat enabled, then set `STREAM_API_KEY`, `STREAM_API_SECRET`, and `VITE_STREAM_API_KEY`.
- **MongoDB**: Create a MongoDB Atlas cluster (or local MongoDB) and paste the connection string into `DB_URL`.
- **Inngest**: Point Clerk webhooks (`user.created`, `user.updated`, `user.deleted`) to Inngest and sync `/api/inngest`.
- **Code Execution Provider**: The public `emkc.org` Piston API became whitelist-only on February 15, 2026. For live code execution, either run self-hosted Piston via Docker (`ghcr.io/engineer-man/piston`) or configure `EXECUTION_PROVIDER=judge0` with Judge0 CE / RapidAPI.

## Additional Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — System design, Yjs collaboration protocol, database schema & migration notes
- [docs/API.md](docs/API.md) — Complete REST & WebSocket API specification
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — Vercel + Render + MongoDB Atlas deployment and rollback guide
- [docs/TESTING.md](docs/TESTING.md) — Unit, integration, WebSocket collaboration, and Playwright E2E testing guide
- [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) — Common errors and recovery steps
