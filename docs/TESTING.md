# LiveCodeX Testing Guide

## Test Layers & Isolation Policy

- **Never run automated tests against production databases.**
- Backend integration tests automatically provision an isolated in-memory MongoDB instance via `mongodb-memory-server` (`backend/src/tests/globalSetup.js`).
- External paid/remote services (Clerk API, Stream Video/Chat, Piston/Judge0 HTTP APIs) are mocked in repeatable automated test suites so tests run deterministically offline and in CI.

## Running Tests

```bash
# Run all backend + frontend unit & integration tests
npm test

# Backend only (Vitest + Supertest + real WebSocket Yjs clients + in-memory MongoDB)
npm run test:backend

# Frontend only (Vitest + React Testing Library + jsdom)
npm run test:frontend

# End-to-end responsive smoke tests (Playwright across desktop, laptop, tablet, mobile)
npm run test:e2e

# Complete verification pipeline (lint + typecheck + test + production build)
npm run verify
```

## Automated Coverage Breakdown

### Backend (`backend/src/tests/`)
- `sessions.test.js` (14 tests):
  - `/health` and `/ready` probes
  - Unauthenticated `401` rejection
  - Clerk Just-In-Time (JIT) user sync when webhook has not arrived yet
  - Concurrent idempotent user upserts, profile updates, and user deletion
  - Session creation, email stripping (no PII leak), and `X-Idempotency-Key` deduplication
  - Concurrent join race test (atomic MongoDB conditional update guarantees `200` + `409 SESSION_FULL`)
  - Idempotent host & participant rejoin
  - Expired session rejection (`409 SESSION_EXPIRED`) and status transition
  - Private invite-only sessions hidden from public list + mandatory `inviteCode` enforcement (`403 INVITE_CODE_REQUIRED`) + non-member redaction of `inviteCode`/`callId`/`sharedNotes`
  - Host-only `endSession` (idempotent) and strict `403` isolation of private interviewer notes
  - Stream provisioning failure compensation (`503 STREAM_PROVISIONING_FAILED` + session marked `failed`)
  - Invalid ObjectId validation (`400`) on sessions and chat tokens + disallowed CORS origin `403 CORS_ORIGIN_DENIED`
- `collaboration.test.js` (3 tests):
  - Real `ws` + `Y.Doc` + `y-protocols` clients against the actual HTTP+WS server
  - Rejection of unauthenticated (`401`) and non-member (`403`) WebSocket upgrades
  - Simultaneous host + candidate connection without duplicate starter code
  - Conflict-free simultaneous typing convergence
  - Remote cursor awareness propagation
  - Separate per-language buffers (`code:javascript`, `code:python`) preserved across switches
  - Explicit persistence flush + full disconnect + reconnect restoration from MongoDB
  - Candidate coding history checkpoints + host problem-switch reconciliation across room eviction
  - Live `session:submission_created` WebSocket broadcast to interviewer when candidate submits
  - Cross-session isolation
  - Real-time `session:ended` push notification and `SESSION_READ_ONLY` write rejection
- `execution.test.js` (14 tests):
  - Output comparators (numbers, strings, booleans, float tolerance, unordered arrays, nested arrays)
  - Java public class to `.java` filename mapping + Judge0 non-`Main` Java class normalization
  - JS, Python, and Java test harness generation across all 8 problems
  - `PistonProvider` dynamic runtime lookup & compilation error separation
  - `Judge0Provider` Base64 encoding/decoding & runtime/memory extraction
  - Private test case hiding on `GET /api/problems/:id`
  - Unsupported language & empty code validation
  - `service_unavailable` failure handling (never falsely reports `success: true` and never pollutes submission history)
  - Cross-session submission injection prevention (`403`) + shared session submission history for interviewer & candidate
  - Full `POST /api/execution/submit` judging, persistence, `solvedProblems` update, and hidden test masking
  - `wrong_answer`, `compilation_error`, `runtime_error`, and `time_limit_exceeded` verdicts

### Frontend (`frontend/src/tests/`)
- `useStreamClient.test.jsx`: Stable primitive dependency test (zero duplicate init on session refetch), camera/mic permission denial fallback, unmount cleanup, and manual reconnect.
- `VideoCallUI.test.jsx`: Live participant status badges, permission-denied notice, unread chat indicator, reconnect control, and chat drawer toggle.
- `CodeEditorPanel.test.jsx`: Language switcher, editor settings popover + `Escape` dismissal, Run & Submit triggers.
- `ActiveSessions.test.jsx`: Error recovery retry button, Full badge, Resume link, and private invite code display.
- `OutputPanel.test.jsx`: Execution state badges, public/hidden test case rendering, compilation error & service unavailable states, custom `stdin` input.
- `ConfirmModalAndErrorBoundary.test.jsx`: Escape key modal dismissal, confirm action, and React ErrorBoundary crash recovery.
- `HomePage.test.jsx`: Verifies zero fabricated marketing metrics and interactive language preview toggles.
- `useCollaborativeEditor.test.js`: Verifies minimal CRDT text diffing and deterministic participant cursor colors.
- `WhiteboardPanel.test.jsx`: Verifies drawing tools, color controls, undo/clear triggers, and read-only session locking.

### E2E (`e2e/smoke.spec.js`)
- Verifies Desktop (`1440x900`), Laptop (`1280x720`), Tablet (`768x1024`), and Mobile (`390x844`) viewports for zero horizontal overflow, interactive preview behavior, and keyboard Tab navigation.

## Mocked vs Live Integration Verification

- **Mocked Integration Tests**: Automated `npm test` suites verify all backend routes, MongoDB transactions/indexes, Yjs WebSocket binary sync, and React UI flows using mocked external HTTP providers and in-memory MongoDB.
- **Live External Verification**: Requires live Clerk, Stream, MongoDB Atlas, and either a self-hosted Piston container or Judge0 CE key configured in `backend/.env` and `frontend/.env`.
