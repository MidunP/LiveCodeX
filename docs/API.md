# LiveCodeX API Reference

All `/api/*` endpoints (except `/api/inngest`) require a valid Clerk JWT in the `Authorization: Bearer <token>` header.

## Health & Readiness

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Liveness probe returning uptime and timestamp (`200 OK`) |
| `GET` | `/ready` | Public | Readiness probe verifying MongoDB connectivity (`200` or `503`) |

## Sessions (`/api/sessions`)

| Method | Path | Description |
| --- | --- | --- |
| `POST` | `/api/sessions` | Create a new session (`problemId`, `isPrivate`, `language`, optional `X-Idempotency-Key`) |
| `GET` | `/api/sessions/active` | Paginated active/waiting sessions visible to the user (`page`, `limit`, `search`, `difficulty`) |
| `GET` | `/api/sessions/my-recent` | Paginated completed/expired sessions where user is host or participant |
| `POST` | `/api/sessions/join-by-code` | Atomically join an active/waiting session via `{ inviteCode }` |
| `GET` | `/api/sessions/:id` | Get session details (strips private interviewer notes for non-hosts; redacts `inviteCode`/`callId`/`sharedNotes` for non-members; never returns emails) |
| `GET` | `/api/sessions/:id/summary` | Full post-session summary (duration, code snapshots, coding history checkpoints, shared notes, submissions, host-only notes) |
| `POST` | `/api/sessions/:id/join` | Atomic, idempotent participant join (requires valid `inviteCode` for private sessions → `403 INVITE_CODE_REQUIRED`; `409 SESSION_FULL` if already occupied) |
| `POST` | `/api/sessions/:id/end` | Host-only idempotent session termination; broadcasts `session:ended` over WebSocket |
| `PATCH` | `/api/sessions/:id/problem` | Host-only active problem switch; updates Yjs shared buffers in real time |
| `GET` | `/api/sessions/:id/notes` | **Host-only (`403` for candidates)** — retrieve private interviewer notes & ratings |
| `PATCH` | `/api/sessions/:id/notes` | **Host-only (`403` for candidates)** — save private interviewer notes & rubric ratings |
| `PATCH` | `/api/sessions/:id/shared-notes` | Update shared session notes (host or participant while active) |

## Code Execution (`/api/execution`)

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/execution/languages` | Returns active execution provider and supported languages/versions |
| `POST` | `/api/execution/run` | Rate-limited execution against public examples or custom `stdin` |
| `POST` | `/api/execution/submit` | Rate-limited judging against public + hidden server-side test cases; validates session membership if `sessionId` is provided, persists `Submission` (skips `service_unavailable` outages), and broadcasts `session:submission_created` |

### Standard Execution Response Shape
```json
{
  "success": true,
  "status": "accepted",
  "stdout": "",
  "stderr": "",
  "compileOutput": "",
  "executionTime": 18,
  "memory": 4096,
  "exitCode": 0,
  "passedTests": 6,
  "totalTests": 6,
  "testResults": []
}
```

## Problems, Submissions & User Preferences

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/problems` | List public problem definitions (private test cases stripped) |
| `GET` | `/api/problems/:id` | Single public problem definition |
| `GET` | `/api/submissions` | Paginated submission history (`problemId`, `sessionId`, `page`, `limit`) |
| `GET` | `/api/submissions/stats` | Acceptance rate, solved problem IDs, bookmarks, and recently solved problems |
| `GET` | `/api/users/me` | Current user profile, bookmarks, solved problems, and editor preferences |
| `POST` | `/api/users/bookmarks/:problemId` | Toggle problem bookmark |
| `PATCH` | `/api/users/preferences` | Update persisted editor preferences (`fontSize`, `tabSize`, `wordWrap`, `minimap`, `defaultLanguage`) |
| `GET` | `/api/chat/token` | Issue short-lived Stream Video & Chat token (optional `?sessionId=` membership verification) |

## Error Format

All error responses return both a top-level `message` and structured `error` object:
```json
{
  "success": false,
  "message": "This session is already full (2/2 participants).",
  "error": {
    "code": "SESSION_FULL",
    "message": "This session is already full (2/2 participants).",
    "requestId": "uuid-v4"
  }
}
```
