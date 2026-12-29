# LiveCodeX Troubleshooting Guide

## Startup & Environment Issues

### `Error: listen EACCES: permission denied ::1:5173` on Windows
- Windows Hyper-V / WSL2 / Docker Desktop dynamically reserves port ranges (often including `5141–5240`, which contains `5173`).
- `frontend/vite.config.js` automatically detects reserved ports on `127.0.0.1` and falls back to an available port (`4173`, `3001`, `5500`, or `8080`). You can also set `VITE_PORT=4173` explicitly.

### `querySrv ENOTFOUND _mongodb._tcp.<cluster>.mongodb.net`
- The MongoDB Atlas cluster hostname configured in `backend/.env` (`DB_URL`) no longer resolves in DNS (cluster may have been deleted/paused or mistyped).
- Copy a fresh connection string from MongoDB Atlas into `backend/.env`, or run locally with an ephemeral in-memory database:
  ```powershell
  $env:USE_IN_MEMORY_DB="true"; npm run dev
  ```

### `Missing required backend environment variables`
- Copy `backend/.env.example` to `backend/.env` and ensure `DB_URL`, `CLERK_SECRET_KEY`, and `CLERK_PUBLISHABLE_KEY` are populated.
- In production (`NODE_ENV=production`), `CLIENT_URL`, `STREAM_API_KEY`, and `STREAM_API_SECRET` are also required.

### `Missing VITE_CLERK_PUBLISHABLE_KEY` screen in browser
- Copy `frontend/.env.example` to `frontend/.env` and set `VITE_CLERK_PUBLISHABLE_KEY`. Restart `npm run dev` because Vite reads `.env` at startup.

### CORS errors in production (Vercel -> Render)
- Set `CLIENT_URL` on Render to the exact Vercel origin without a trailing slash (e.g. `https://livecodex.vercel.app`). Multiple origins can be comma-separated.

## Code Execution Issues

### `Service Unavailable` or HTTP 401 from Piston
- As of February 15, 2026, the public `emkc.org` Piston API is whitelist-only.
- Run a local Piston Docker container (`docker run -d -p 2000:2000 ghcr.io/engineer-man/piston`) and set `EXECUTION_PISTON_URL=http://localhost:2000/api/v2`, OR switch to Judge0 CE (`EXECUTION_PROVIDER=judge0`).

## Collaboration & WebSocket Issues

### Editor shows `Reconnecting` or `Sync Error`
- Verify the backend server is running and `VITE_API_URL` / `VITE_WS_URL` points to the same backend host.
- If using Render Free tier, wait ~30–60 seconds for cold spin-up; `AuthenticatedYjsProvider` automatically reconnects with exponential backoff and refreshes the Clerk JWT.
- If the status shows `403`, confirm you have joined the session as the host or assigned participant.

## Video & Chat Issues

### Camera or Microphone Permission Denied
- LiveCodeX detects denied permissions and disables local tracks before joining so you can still view/hear the call and use the collaborative editor without interruption.
- Re-enable camera/microphone access in your browser's site permission menu and click **Reconnect Call**.

## Testing Issues

### First `npm run test:backend` run takes ~60–90 seconds
- `mongodb-memory-server` downloads and caches the MongoDB binary locally on its first run. Subsequent test runs execute in ~5–15 seconds using the cached binary.
