# LiveCodeX Engineering Transformation Checklist (`TASKS.md`)

> Maintained continuously across Phases 1–9. Every checked item has verified command output.

## Phase 1 Audit Summary (Baseline Findings)

### Broken / Missing Functionality
1. **No Real-Time Code Collaboration**: `SessionPage.jsx` stored `code` and `selectedLanguage` in local React state only.
2. **Broken External Code Execution (`frontend/src/lib/piston.js`)**: Browser called `https://emkc.org/api/v2/piston/execute` directly with hardcoded versions. Public `emkc.org` Piston became whitelist-only on Feb 15, 2026 (HTTP 401).
3. **Naive Problem Judging (`ProblemPage.jsx`)**: Raw stdout string comparison against client-side `expectedOutput` embedded in the frontend bundle; no hidden test cases, no Run vs Submit separation, no submission history.
4. **Fake Marketing Metrics & Dead Buttons (`HomePage.jsx`)**: Hardcoded fake stats ("10K+ Active Users", "50K+ Sessions", "99.9% Uptime") and non-functional "Watch Demo" button.
5. **Missing Root Tooling & Tests**: Root `package.json` installed dependencies inside `build`; no `setup`, `dev`, `lint`, `test`, `typecheck`, `format`, or `verify` commands; zero tests; no CI workflow.

### Architecture, Race Conditions & Security Findings
6. **Clerk / Inngest User Sync Race (`protectRoute.js` & `inngest.js`)**: Newly signed-in users hit 404 `"User not found"` before webhook completion; non-idempotent `User.create`; missing `clerk/user.updated`.
7. **Session Join Race Condition (`sessionController.js`)**: Non-atomic read-then-save allowed concurrent joins to overwrite each other.
8. **No Stream Compensation / Provisioning Lifecycle**: Orphaned active sessions on Stream failure; missing lifecycle states, duration tracking, and expiration cleanup.
9. **PII Over-Exposure**: Populated `email` returned in public session APIs.
10. **Stream Video/Chat Lifecycle Bugs (`useStreamClient.js`)**: `useEffect` depended on full `session` object reference (re-initialized every 5s poll), lacked cancellation guards, token refresh, and permission recovery.
11. **No Backend Security / Resilience Middleware**: Missing `helmet`, rate limiting, payload size caps, correlation IDs, structured redacting logger, centralized error handler, `/ready` probe, and graceful shutdown.

---

## Phase Progress Checklist

### PHASE 1 — Audit, Baseline Verification, Dev Commands & Env Config (`COMPLETED`)
- [x] Inspect complete repository & preserve existing uncommitted changes
- [x] Establish baseline lint & production build metrics
- [x] Verify external provider docs (Piston whitelist status, Judge0 CE API, Render WebSocket/healthCheckPath, Yjs/y-monaco React 19 compatibility)
- [x] Update root `package.json` with all 16 commands & Node `engines >= 20`
- [x] Add backend ESLint, Prettier formatting, and JSDoc `checkJs` typechecking
- [x] Strengthen backend environment validation & update `.env.example` files (preserved `.env`)
- [x] Verify Phase 1 commands (`lint`, `typecheck`, `format:check`, `build`)

### PHASE 2 — Authentication, Database Sync & Session Lifecycle Reliability (`COMPLETED`)
- [x] Modularize backend config, redacting structured logger, custom errors, request IDs, Helmet security headers, rate limits, centralized error handler, graceful shutdown, `/health` & `/ready`
- [x] Fix Clerk auth + idempotent JIT user sync in `protectRoute.js` and retry-safe `inngest.js` (`created`, `updated`, `deleted`, expired-session cron)
- [x] Upgrade `User`, `Session`, `SessionDocument`, `Submission` schemas with indexes (including partial unique `idempotencyKey` index) and backward compatibility
- [x] Implement atomic conditional `joinSession`, idempotent join/end, host-only end/problem-switch/private-notes, invite-only sessions, Stream provisioning compensation, pagination, expiration cleanup, and minimal user projections (no email leak)
- [x] Verified 10/10 backend session & auth integration tests (`backend/src/tests/sessions.test.js`)

### PHASE 3 — Real-Time Collaborative Monaco Editor (`COMPLETED`)
- [x] Install compatible `yjs`, `y-monaco`, `y-protocols`, `lib0`, `ws`
- [x] Implement authenticated WebSocket collaboration server (`backend/src/collaboration/`) with Clerk JWT verification, DB membership verification, per-language Yjs buffers, shared meta/notes, coalesced single-init race guard, debounced MongoDB persistence with monotonic revision guard, read-only enforcement on completed sessions, and live session lifecycle push events
- [x] Implement frontend `AuthenticatedYjsProvider` with exponential backoff & fresh Clerk token refresh
- [x] Implement `useCollaborativeEditor` hook with `y-monaco`, lightweight `monacoApiShim`, remote cursors + names + distinct colors, remote selections, language switching preservation, read-only mode, StrictMode safety, and explicit reset confirmation
- [x] Verified multi-client real-time Yjs WebSocket collaboration integration test (`backend/src/tests/collaboration.test.js`)

### PHASE 4 — Code Execution Service & Automated Problem Judging (`COMPLETED`)
- [x] Implement backend execution provider abstraction (`PistonProvider`, `Judge0Provider`) with runtime metadata caching, Java class-name mapping, stdin, timeouts, output limits, compilation vs runtime error separation
- [x] Implement backend problem catalog with server-side private test cases, function signatures, and language adapters (JS, Python, Java)
- [x] Implement comparison strategies (`exact`, `unorderedArray`, `nestedArray`, `floatTolerance`, `boolean`, `string`, `number`)
- [x] Implement `/api/execution/languages`, `/api/execution/run`, `/api/execution/submit`, `/api/problems`, `/api/submissions`, `/api/users/*`
- [x] Implement frontend `useCodeExecution` with execution IDs, request cancellation, separated Run Code vs Submit Solution, verified-only confetti
- [x] Verified 10/10 backend execution & judging tests (`backend/src/tests/execution.test.js`)

### PHASE 5 — Stream Video & Chat Lifecycle Reliability (`COMPLETED`)
- [x] Refactor `frontend/src/lib/stream.js` & `frontend/src/hooks/useStreamClient.js` to use stable primitive dependencies, StrictMode-safe cancellation, `tokenProvider` refresh, and non-blocking permission handling
- [x] Upgrade `VideoCallUI.jsx` with participant status, connection state indicator, reconnect control, camera/mic/screen-share/device controls, unread chat badge, and permission-denied recovery without blocking editor
- [x] Verified frontend Vitest + RTL tests for `useStreamClient` (`frontend/src/tests/useStreamClient.test.jsx`)

### PHASE 6 — Interview Workspace, Landing Page & Dashboard Redesign (`COMPLETED`)
- [x] Redesign design system (`index.css`, neutral dark developer aesthetic, accessible focus states, removed DaisyUI `themes: all` CSS bloat)
- [x] Redesign `HomePage.jsx` (removed fake metrics & dead buttons; added interactive preview, workflow, supported languages, footer)
- [x] Redesign `DashboardPage.jsx` (welcome, create session, join by invite code, practice stats, search/filters, pagination, skeletons, error recovery)
- [x] Redesign `SessionPage.jsx` resizable workspace (top toolbar with timer/status/invite/settings, collapsible problem/notes/submissions sidebar, collaborative Monaco center panel with keyboard shortcuts, bottom test-case/output console, right video/chat panel, responsive mobile fallback)
- [x] Add React `ErrorBoundary` and accessible `ConfirmModal`

### PHASE 7 — High-Value Interview & Practice Features (`COMPLETED`)
- [x] Copy invite link & private invite-only sessions
- [x] Interview timer (play/pause/reset stopwatch)
- [x] Host-only problem switching synced in real time
- [x] Private interviewer notes + rubric ratings (strictly host-only) & shared collaborative session notes
- [x] Submission history, session summary & review page (`/session/:id/summary`), download source code
- [x] Practice mode: bookmarks, difficulty & category filters, recently solved problems, persisted user editor preferences

### PHASE 8 — Performance Optimization & Accessibility (`COMPLETED`)
- [x] Route-level `React.lazy` + `Suspense` splitting isolating Stream & Monaco chunks from Landing/Dashboard
- [x] Eliminated duplicate Monaco ESM bundling via `monacoApiShim.js`
- [x] Measured before/after production build (React 19 verified in real Chromium):
  - `index.css`: **558.56 kB → 40.35 kB** (-92.8%; gzip 80.16 kB → 7.55 kB)
  - `index.js` (initial entry): **243.26 kB → 199.01 kB** (-18.2%; gzip 72.86 kB → 62.50 kB)
  - `vendor-monaco.js`: **2,836.77 kB (unshimmed y-monaco) → 18.85 kB** (-99.3%; gzip 736.03 kB → 6.43 kB)
  - `vendor-stream.js` (1,889.66 kB) & `SessionPage.css` (455.83 kB): now strictly lazy-loaded only on `/session/:id`
- [x] Verified ARIA labels, keyboard navigation (`Ctrl/Cmd+Enter`, `Ctrl/Cmd+Shift+Enter`, `Ctrl/Cmd+S`, `Escape`), visible focus outlines

### PHASE 9 — Full Testing, Deployment & Documentation (`COMPLETED`)
- [x] Restored original DaisyUI `forest` single-theme visual identity (`index.css`: 558.56 kB → 101 kB) with signature 1/3 + 2/3 dashboard and 50/50 split session workspace
- [x] Completed deep security & reliability audit: enforced mandatory invite codes on private session joins, redacted non-member `inviteCode`/`callId`/`sharedNotes`, blocked cross-session submission injection, added WebSocket Origin CSWSH guard + `403 CORS_ORIGIN_DENIED`, upgraded shared notes to minimal CRDT diffs, broadcast live `session:submission_created` events, and prevented `service_unavailable` outages from polluting submission stats
- [x] Expanded catalog to 8 balanced problems (4 Easy, 3 Medium, 1 Hard) and added real-time Yjs collaborative system-design whiteboard (`WhiteboardPanel.jsx`) + keyboard shortcuts popover + mobile practice pane switcher
- [x] Automated tests: **31/31 backend** + **18/18 frontend** + **4/4 Playwright E2E** (Desktop, Laptop, Tablet, Mobile) = **53/53 passing**
- [x] Updated `render.yaml`, `frontend/vercel.json`, `.github/workflows/ci.yml`, `README.md`, `frontend/README.md`, `PROJECT_STATUS_AND_ROADMAP.md`, and `docs/*`

### External / Live Environment Notes (`AWAITING EXTERNAL CONFIG`)
- Live code execution against a real sandbox requires either a running self-hosted Piston Docker container (`EXECUTION_PISTON_URL`) or Judge0 CE credentials (`EXECUTION_PROVIDER=judge0`, `EXECUTION_JUDGE0_API_KEY`) because public `emkc.org` Piston became whitelist-only on Feb 15, 2026.
- Live two-account browser E2E testing with real Clerk/Stream sessions requires test credentials configured in Clerk & Stream dashboards.
