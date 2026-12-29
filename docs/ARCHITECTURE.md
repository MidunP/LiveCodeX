# LiveCodeX Architecture

## 1. High-Level Component Separation

- **Frontend (`frontend/src/`)**:
  - `api/`: Typed Axios wrappers for sessions, execution, problems, submissions, and user preferences.
  - `features/collaboration/`: `AuthenticatedYjsProvider` (binary Yjs sync + awareness + JSON lifecycle events over authenticated WebSocket) and `useCollaborativeEditor` (`y-monaco` binding, per-language buffers, dynamic remote cursor styles, read-only locking).
  - `features/execution/`: `useCodeExecution` with monotonic execution IDs and `AbortController` request cancellation.
  - `hooks/`: `useSessions`, `useStreamClient`, `useEditorPreferences`, `useProblems`.
  - `pages/`: Route-level lazy-loaded pages (`DashboardPage`, `ProblemsPage`, `ProblemPage`, `SessionPage`, `SessionSummaryPage`) + eagerly loaded `HomePage`.
- **Backend (`backend/src/`)**:
  - `config/`: Environment parsing & actionable startup validation (`env.js`).
  - `collaboration/`: `CollaborationRoom` (per-session `Y.Doc`, coalesced DB hydration, single-init starter seeding, debounced MongoDB persistence with monotonic revision guards, read-only enforcement) and `collaborationServer` (HTTP upgrade auth with Clerk JWT + MongoDB membership verification + heartbeat).
  - `services/execution/`: Provider abstraction (`PistonProvider`, `Judge0Provider`), language test harness adapters (`adapters.js`), type-aware comparator (`comparator.js`), and judging orchestrator (`executionService.js`).
  - `services/sessionService.js`: Atomic MongoDB conditional joins, Stream provisioning with compensation, lifecycle event notifications, private interviewer notes isolation, and abandoned session expiration.
  - `services/userSyncService.js`: Idempotent upsert + Clerk JIT provisioning.

## 2. Real-Time Collaboration Protocol

WebSocket endpoint: `wss://<host>/ws/collaboration/:sessionId`

- **Authentication**: Clerk JWT sent via `Sec-WebSocket-Protocol: livecodex.v1, bearer.<token>` (or `Authorization: Bearer <token>` / `?token=` fallback). Verified server-side using `@clerk/express`'s `verifyToken`.
- **Authorization & Origin Protection**: Server validates the browser `Origin` header against `ALLOWED_ORIGINS` (CSWSH defense), verifies Clerk JWT, and queries MongoDB `Session` to permit upgrades ONLY if the verified user is `host` or `participant` (`403` otherwise).
- **Binary Framing**:
  - `0` (`MSG_SYNC`): Standard `y-protocols/sync` (`SyncStep1`, `SyncStep2`, `Update`). Server rejects write updates (`SyncStep2`/`Update`) when `room.readOnly === true`.
  - `1` (`MSG_AWARENESS`): Standard `y-protocols/awareness` carrying remote cursor positions, text selections, participant name, role, and distinct deterministic color.
  - `2` (`MSG_CONTROL`): UTF-8 JSON control messages (`room:ready`, `session:ended`, `session:expired`, `session:problem_changed`, `session:participant_joined`, `session:submission_created`, `doc:flush`, `doc:saved`, `error`).
- **Y.Doc Structure**:
  - `meta` (`Y.Map`): `initialized`, `activeLanguage`, `activeProblemId`, `problemTitle`
  - `code:javascript`, `code:python`, `code:java` (`Y.Text`): isolated CRDT buffer per language
  - `sharedNotes` (`Y.Text`): collaborative session scratchpad (updated via minimal CRDT diffs)
  - `whiteboardStrokes` (`Y.Array`): real-time collaborative vector whiteboard strokes (Pen, Box, Arrow) persisted inside `yjsState`
- **Persistence & Concurrency**:
  - `ensureLoaded()` coalesces simultaneous joins onto one `Promise` so starter code is seeded at most once.
  - Dirty updates debounce at `1200ms` (with `5000ms` max wait) and flush on `Ctrl+S`, room empty, session end, and `SIGTERM`/`SIGINT`.
  - MongoDB updates use monotonic `revision` guards (`revision: { $lt: nextRevision }`) so stale writes never clobber newer snapshots.

## 3. Data Model & Migrations

### Collections
1. **`users`**: Unique indexes on `clerkId` and `email`; stores `bookmarks`, `solvedProblems`, and `preferences`.
2. **`sessions`**: Backward-compatible with legacy `"active"` / `"completed"` documents while adding `"provisioning"`, `"waiting"`, `"failed"`, `"expired"`, `problemId`, `inviteCode`, `isPrivate`, `durationSeconds`, `sharedNotes`, `interviewerNotes` (`select: false`), and `interviewerRating`.
3. **`sessiondocuments`**: Stores binary `yjsState`, `revision`, `activeLanguage`, `activeProblemId`, `codeByLanguage`, and `sharedNotes` with unique index on `sessionId`.
4. **`submissions`**: Stores judged submissions with indexes on `{ userId, problemId, createdAt: -1 }` and `{ sessionId, createdAt: -1 }`.

### Migration & Rollback Strategy
- All new fields on `User` and `Session` have safe Mongoose defaults; existing production records continue working without destructive migrations.
- **Important Index Note**: `sessions` uses a partial unique index `{ host: 1, idempotencyKey: 1 }` with `partialFilterExpression: { idempotencyKey: { $type: "string" } }`. If a prior deployment created a non-partial sparse index on `{ host: 1, idempotencyKey: 1 }`, drop that index before restarting.
- **Rollback**: Reverting to an earlier release leaves `sessiondocuments` and `submissions` collections untouched and ignores additive fields on `users` and `sessions`.
