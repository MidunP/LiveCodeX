# LiveCodeX — Frontend

React 19 + Vite 7 + Tailwind CSS v4 + DaisyUI v5 (`forest` theme) single-page application for LiveCodeX.

## Technology Stack

- **React 19** + **React Router v7** (with route-level `React.lazy` code splitting)
- **Vite 7** with Windows Hyper-V port-exclusion fallback (`5173` → `4173` / `3001` / `5500` / `8080`)
- **Tailwind CSS v4** + **DaisyUI v5** (`forest` theme only for lean CSS output)
- **Monaco Editor** (`@monaco-editor/react`) + **Yjs** + **`y-monaco`** for CRDT real-time collaborative editing and live cursors
- **HTML5 Canvas + Yjs CRDT** collaborative system-design whiteboard (`WhiteboardPanel`)
- **Clerk React** (`@clerk/clerk-react`) for authentication and JWT attachment via Axios interceptors
- **Stream Video & Chat SDKs** (`@stream-io/video-react-sdk`, `stream-chat-react`) with stable primitive lifecycle hooks
- **TanStack React Query v5** for server-state management
- **Authenticated Backend Execution API** (`/api/execution/run` & `/api/execution/submit` — never exposes provider keys in the browser)

## Environment Variables (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env` (never put server secrets in `VITE_*` variables):

```env
VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_clerk_publishable_key
VITE_API_URL=http://localhost:3000/api
VITE_WS_URL=ws://localhost:3000/ws/collaboration
VITE_STREAM_API_KEY=your_stream_api_key
```

## Development & Verification

Run from the repository root (recommended):

```bash
npm run setup          # Deterministic npm ci across root, backend, and frontend
npm run dev            # Run backend + frontend together
npm run dev:frontend   # Run frontend Vite dev server only
npm run test:frontend  # Run Vitest + React Testing Library tests
npm run test:e2e       # Run Playwright responsive E2E smoke tests
npm run build          # Production Vite build (frontend/dist)
npm run verify         # Full lint + typecheck + tests + build
```
