# LiveCodeX — Project Status & Architecture Overview

> **Status Snapshot**: **Production-Ready (`v2.0.0`)** — Full real-time Yjs CRDT collaboration, authenticated WebSocket sync, collaborative system-design whiteboard, backend sandboxed code execution & hidden-test judging, atomic session lifecycle, resilient Stream Video/Chat, DaisyUI `forest` UI/UX, security hardening, CI/CD, and 53 automated tests passing.

---

## 1. Completed Platform Capabilities

| Feature Module | Implementation Details | Status |
| :--- | :--- | :--- |
| **Authentication & JIT Sync** | Clerk JWT auth on REST & WebSockets + idempotent Just-In-Time MongoDB provisioning (`protectRoute.js`, `userSyncService.js`) + Inngest webhook handlers (`created`, `updated`, `deleted`, expired-session cleanup cron). | ✅ Completed |
| **Real-Time Code Collaboration** | Yjs CRDT + `y-monaco` over Clerk-authenticated WebSockets (`ws://.../ws/collaboration/:sessionId`), live remote cursors with names & distinct colors, per-language Yjs buffers, CRDT delta shared notes, debounced MongoDB persistence with monotonic revision guards, and read-only locking after completion. | ✅ Completed |
| **Collaborative System Design Whiteboard** | Real-time vector drawing canvas (`WhiteboardPanel.jsx`) synced via `Y.Array("whiteboardStrokes")` in the shared Yjs document (Pen, Box, Arrow, 6 colors, stroke widths, Undo, Clear confirmation, Export PNG, read-only after end). | ✅ Completed |
| **Backend Execution & Problem Judging** | Provider abstraction (`PistonProvider` + `Judge0Provider`) with runtime caching, timeouts, rate limits, output caps, separated Run vs Submit, 8 curated problems (4 Easy, 3 Medium, 1 Hard) with server-side hidden tests, live submission push broadcasts, and persisted `Submission` history. | ✅ Completed |
| **Atomic Session Lifecycle** | Explicit states (`provisioning`, `waiting`, `active`, `completed`, `failed`, `expired`), atomic conditional participant joins, private invite-only sessions with mandatory invite-code enforcement & `?code=` links, Stream provisioning compensation, host-only problem switching, private interviewer notes + rubric, and post-session summary (`/session/:id/summary`). | ✅ Completed |
| **HD Video & Chat Reliability** | Primitive-dependency `useStreamClient` hook, StrictMode-safe cancellation, `tokenProvider` refresh, non-blocking camera/mic permission alerts, unread chat badge, reconnect controls, and slide-out chat drawer. | ✅ Completed |
| **Practice Mode & Preferences** | Search, difficulty & category filters, bookmarks, solved stats & acceptance rate, recently solved strip, expandable submission history with **"Load into Editor"**, persisted editor preferences, keyboard shortcuts, and mobile pane switching. | ✅ Completed |
| **Security & Production Readiness** | Helmet headers, strict CORS + WebSocket Origin validation (`403 CORS_ORIGIN_DENIED`), private session credential redaction, cross-session submission authorization, request correlation IDs, redacting structured logs, `/health` & `/ready` probes, graceful shutdown, GitHub Actions CI, `render.yaml`, and `vercel.json`. | ✅ Completed |

---

## 2. Verification & Test Coverage

- **Backend Integration Suite**: 31/31 passing (`sessions.test.js`, `execution.test.js`, `collaboration.test.js`) with isolated `mongodb-memory-server` and live `ws` Yjs clients.
- **Frontend Unit & Component Suite**: 18/18 passing (Vitest + React Testing Library across 9 test files).
- **Playwright Responsive E2E Suite**: 4/4 viewports passing (Desktop `1440×900`, Laptop `1280×720`, Tablet `768×1024`, Mobile `390×844`).
- **Static Quality Gates**: Prettier (`format:check`), ESLint (backend + frontend), and TypeScript JSDoc `checkJs` (`typecheck`) all passing with 0 errors and 0 warnings.

---

## 3. Quick Start & Commands

```bash
npm run setup        # Deterministic dependency install (root, backend, frontend)
npm run dev          # Run backend + frontend concurrently
npm run verify       # Run lint + typecheck + tests + production build
npm run test:e2e     # Run Playwright responsive E2E smoke tests
```

See [README.md](README.md), [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/API.md](docs/API.md), [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), and [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md) for full references.
