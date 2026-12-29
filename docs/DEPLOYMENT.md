# LiveCodeX Deployment Guide

## 1. Backend Deployment (Render)

LiveCodeX ships with a ready-to-use `render.yaml` Blueprint.

- **Root Directory**: `backend`
- **Build Command**: `npm ci`
- **Start Command**: `npm run start`
- **Health Check Path**: `/health`
- **WebSockets**: Supported natively on Render (including the Free tier). Render free services spin down after 15 minutes of total HTTP/WebSocket inactivity; active Yjs WebSocket traffic keeps the service awake and the client reconnects automatically with exponential backoff.
- **Graceful Shutdown**: The backend traps `SIGTERM` and `SIGINT`, flushes all dirty Yjs rooms to MongoDB, closes WebSocket connections, and disconnects Mongoose cleanly before exit.

### Required Render Environment Variables
Set all `sync: false` keys listed in `render.yaml`:
- `CLIENT_URL` — Your production Vercel frontend URL (e.g. `https://livecodex.vercel.app`)
- `DB_URL` — MongoDB Atlas URI
- `CLERK_PUBLISHABLE_KEY` / `CLERK_SECRET_KEY`
- `STREAM_API_KEY` / `STREAM_API_SECRET`
- `INNGEST_EVENT_KEY` / `INNGEST_SIGNING_KEY`
- `EXECUTION_PROVIDER` (`judge0` or `piston`) + corresponding provider URL and API key

## 2. Frontend Deployment (Vercel)

- **Root Directory**: `frontend`
- **Framework Preset**: Vite
- **Build Command**: `npm run build`
- **Output Directory**: `dist`
- **SPA Routing & Security Headers**: Configured in `frontend/vercel.json`.

### Required Vercel Environment Variables
- `VITE_CLERK_PUBLISHABLE_KEY`
- `VITE_API_URL` (e.g., `https://livecodex-backend.onrender.com/api`)
- `VITE_WS_URL` (optional; defaults to `wss://livecodex-backend.onrender.com/ws/collaboration`)
- `VITE_STREAM_API_KEY`

## 3. Code Execution Provider in Production

Public `emkc.org` Piston became whitelist-only on February 15, 2026. Choose one of:
1. **Judge0 CE (Recommended for managed hosting)**: Set `EXECUTION_PROVIDER=judge0`, `EXECUTION_JUDGE0_URL=https://judge0-ce.p.rapidapi.com`, `EXECUTION_JUDGE0_API_KEY=<key>`, `EXECUTION_JUDGE0_API_HOST=judge0-ce.p.rapidapi.com`.
2. **Self-Hosted Piston (Docker)**: Deploy `ghcr.io/engineer-man/piston` on an isolated container host and install the `node`, `python`, and `java` packages. Set `EXECUTION_PROVIDER=piston` and `EXECUTION_PISTON_URL=https://<piston-host>/api/v2`.

## 4. Post-Deployment Verification Checklist

1. `GET https://<backend>/health` returns `200 { status: "ok" }`.
2. `GET https://<backend>/ready` returns `200 { checks: { database: "connected" } }`.
3. Sign in on Vercel frontend with two distinct accounts in two browser profiles.
4. Create a session from Account A, join via invite link/code from Account B, type simultaneously, refresh one tab, and confirm code persistence and live cursors.
5. Run & Submit a solution to confirm backend sandbox execution and submission persistence.
6. End the session from Account A and confirm Account B's editor switches immediately to read-only.
