import { describe, it, expect, beforeAll, afterAll, beforeEach } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import User from "../models/User.js";
import Session from "../models/Session.js";
import {
  clearTestDatabase,
  configureMockStreamAdapter,
  configureTestAuth,
  startTestDatabase,
  stopTestDatabase,
} from "./testHelpers.js";

const TOKENS = {
  hostToken: {
    clerkId: "clerk_host_1",
    firstName: "Alice",
    lastName: "Host",
    email: "alice@example.com",
  },
  candidateToken: {
    clerkId: "clerk_cand_1",
    firstName: "Bob",
    lastName: "Candidate",
    email: "bob@example.com",
  },
  thirdUserToken: {
    clerkId: "clerk_third_1",
    firstName: "Charlie",
    lastName: "Observer",
    email: "charlie@example.com",
  },
};

describe("Phase 2: Authentication, JIT Sync & Session Lifecycle", () => {
  const app = createApp();

  beforeAll(async () => {
    await startTestDatabase();
    configureTestAuth(TOKENS);
    configureMockStreamAdapter();
  });

  beforeEach(async () => {
    await clearTestDatabase();
    configureMockStreamAdapter();
  });

  afterAll(async () => {
    await stopTestDatabase();
  });

  it("exposes /health and /ready probes", async () => {
    const health = await request(app).get("/health");
    expect(health.status).toBe(200);
    expect(health.body.status).toBe("ok");

    const ready = await request(app).get("/ready");
    expect(ready.status).toBe(200);
    expect(ready.body.checks.database).toBe("connected");
  });

  it("rejects unauthenticated requests with 401", async () => {
    const res = await request(app).get("/api/sessions/active");
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHORIZED");
  });

  it("auto-provisions user via JIT sync when Clerk webhook has not run yet", async () => {
    const before = await User.findOne({ clerkId: "clerk_host_1" });
    expect(before).toBeNull();

    const res = await request(app).get("/api/users/me").set("Authorization", "Bearer hostToken");

    expect(res.status).toBe(200);
    expect(res.body.user.clerkId).toBe("clerk_host_1");
    expect(res.body.user.name).toBe("Alice Host");

    const after = await User.findOne({ clerkId: "clerk_host_1" });
    expect(after).not.toBeNull();
  });

  it("creates a session, does not leak emails, and deduplicates via idempotency key", async () => {
    const res1 = await request(app)
      .post("/api/sessions")
      .set("Authorization", "Bearer hostToken")
      .set("X-Idempotency-Key", "idem-001")
      .send({ problemId: "two-sum" });

    expect(res1.status).toBe(201);
    expect(res1.body.session.status).toBe("waiting");
    expect(res1.body.session.problem).toBe("Two Sum");
    expect(res1.body.session.host.email).toBeUndefined();
    expect(res1.body.session.inviteCode).toBeTruthy();

    const res2 = await request(app)
      .post("/api/sessions")
      .set("Authorization", "Bearer hostToken")
      .set("X-Idempotency-Key", "idem-001")
      .send({ problemId: "two-sum" });

    expect(res2.status).toBe(200);
    expect(res2.body.session._id).toBe(res1.body.session._id);
  });

  it("prevents concurrent joins from overfilling a session (atomic update)", async () => {
    const created = await request(app)
      .post("/api/sessions")
      .set("Authorization", "Bearer hostToken")
      .send({ problemId: "two-sum" });
    const sessionId = created.body.session._id;

    // Pre-sync both candidate and third user so both hit join simultaneously
    await Promise.all([
      request(app).get("/api/users/me").set("Authorization", "Bearer candidateToken"),
      request(app).get("/api/users/me").set("Authorization", "Bearer thirdUserToken"),
    ]);

    const [joinA, joinB] = await Promise.all([
      request(app)
        .post(`/api/sessions/${sessionId}/join`)
        .set("Authorization", "Bearer candidateToken"),
      request(app)
        .post(`/api/sessions/${sessionId}/join`)
        .set("Authorization", "Bearer thirdUserToken"),
    ]);

    const statuses = [joinA.status, joinB.status].sort();
    expect(statuses).toEqual([200, 409]);

    const fullErr = joinA.status === 409 ? joinA : joinB;
    expect(fullErr.body.error.code).toBe("SESSION_FULL");
  });

  it("allows idempotent rejoin for host and already-assigned participant", async () => {
    const created = await request(app)
      .post("/api/sessions")
      .set("Authorization", "Bearer hostToken")
      .send({ problemId: "valid-palindrome" });
    const sessionId = created.body.session._id;

    const hostRejoin = await request(app)
      .post(`/api/sessions/${sessionId}/join`)
      .set("Authorization", "Bearer hostToken");
    expect(hostRejoin.status).toBe(200);
    expect(hostRejoin.body.alreadyMember).toBe(true);

    const candJoin1 = await request(app)
      .post(`/api/sessions/${sessionId}/join`)
      .set("Authorization", "Bearer candidateToken");
    expect(candJoin1.status).toBe(200);
    expect(candJoin1.body.session.status).toBe("active");

    const candJoin2 = await request(app)
      .post(`/api/sessions/${sessionId}/join`)
      .set("Authorization", "Bearer candidateToken");
    expect(candJoin2.status).toBe(200);
    expect(candJoin2.body.alreadyMember).toBe(true);
  });

  it("supports private invite-only sessions hidden from public listing", async () => {
    const created = await request(app)
      .post("/api/sessions")
      .set("Authorization", "Bearer hostToken")
      .send({ problemId: "maximum-subarray", isPrivate: true });
    const { _id: sessionId, inviteCode } = created.body.session;

    // Candidate cannot see private room in public active list
    const publicList = await request(app)
      .get("/api/sessions/active")
      .set("Authorization", "Bearer candidateToken");
    expect(publicList.status).toBe(200);
    expect(publicList.body.sessions.some((s) => s._id === sessionId)).toBe(false);

    // Candidate joins using invite code
    const joined = await request(app)
      .post("/api/sessions/join-by-code")
      .set("Authorization", "Bearer candidateToken")
      .send({ inviteCode });
    expect(joined.status).toBe(200);
    expect(joined.body.session._id).toBe(sessionId);
  });

  it("enforces host-only endSession (idempotent) and restricts private interviewer notes to host", async () => {
    const created = await request(app)
      .post("/api/sessions")
      .set("Authorization", "Bearer hostToken")
      .send({ problemId: "two-sum" });
    const sessionId = created.body.session._id;

    await request(app)
      .post(`/api/sessions/${sessionId}/join`)
      .set("Authorization", "Bearer candidateToken");

    // Host saves private notes
    const saveNotes = await request(app)
      .patch(`/api/sessions/${sessionId}/notes`)
      .set("Authorization", "Bearer hostToken")
      .send({
        notes: "Strong problem solving",
        rating: { problemSolving: 5, recommendation: "hire" },
      });
    expect(saveNotes.status).toBe(200);

    // Candidate CANNOT read or update private interviewer notes
    const candGetNotes = await request(app)
      .get(`/api/sessions/${sessionId}/notes`)
      .set("Authorization", "Bearer candidateToken");
    expect(candGetNotes.status).toBe(403);

    const candPatchNotes = await request(app)
      .patch(`/api/sessions/${sessionId}/notes`)
      .set("Authorization", "Bearer candidateToken")
      .send({ notes: "Injected note" });
    expect(candPatchNotes.status).toBe(403);

    // Candidate CANNOT see interviewerNotes in GET /sessions/:id
    const candGetSession = await request(app)
      .get(`/api/sessions/${sessionId}`)
      .set("Authorization", "Bearer candidateToken");
    expect(candGetSession.status).toBe(200);
    expect(candGetSession.body.session.interviewerNotes).toBeUndefined();

    // Candidate CANNOT end session
    const candEnd = await request(app)
      .post(`/api/sessions/${sessionId}/end`)
      .set("Authorization", "Bearer candidateToken");
    expect(candEnd.status).toBe(403);

    // Host ends session (and second call is idempotent)
    const hostEnd1 = await request(app)
      .post(`/api/sessions/${sessionId}/end`)
      .set("Authorization", "Bearer hostToken");
    expect(hostEnd1.status).toBe(200);
    expect(hostEnd1.body.session.status).toBe("completed");
    expect(typeof hostEnd1.body.session.durationSeconds).toBe("number");

    const hostEnd2 = await request(app)
      .post(`/api/sessions/${sessionId}/end`)
      .set("Authorization", "Bearer hostToken");
    expect(hostEnd2.status).toBe(200);
    expect(hostEnd2.body.session.status).toBe("completed");
  });

  it("marks session failed and returns 503 when Stream provisioning fails", async () => {
    configureMockStreamAdapter({
      provision: async () => {
        throw new Error("Stream API unavailable");
      },
    });

    const res = await request(app)
      .post("/api/sessions")
      .set("Authorization", "Bearer hostToken")
      .send({ problemId: "two-sum" });

    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe("STREAM_PROVISIONING_FAILED");

    const failedSessions = await Session.find({ status: "failed" });
    expect(failedSessions.length).toBe(1);
    expect(failedSessions[0].provisioningError).toContain("Stream API unavailable");
  });

  it("returns 400 for invalid ObjectId format", async () => {
    const res = await request(app)
      .get("/api/sessions/not-a-valid-id")
      .set("Authorization", "Bearer hostToken");
    expect(res.status).toBe(400);
  });

  it("handles concurrent idempotent user upserts, profile updates, and deletion safely", async () => {
    const { upsertUserFromClerkProfile, deleteSyncedUser } =
      await import("../services/userSyncService.js");

    const [u1, u2] = await Promise.all([
      upsertUserFromClerkProfile({
        clerkId: "clerk_race_user",
        email: "race@example.com",
        firstName: "Race",
        lastName: "One",
        syncStream: false,
      }),
      upsertUserFromClerkProfile({
        clerkId: "clerk_race_user",
        email: "race@example.com",
        firstName: "Race",
        lastName: "One",
        syncStream: false,
      }),
    ]);

    expect(u1._id.toString()).toBe(u2._id.toString());

    const updated = await upsertUserFromClerkProfile({
      clerkId: "clerk_race_user",
      email: "race@example.com",
      firstName: "Updated",
      lastName: "Name",
      syncStream: false,
    });
    expect(updated.name).toBe("Updated Name");

    await deleteSyncedUser("clerk_race_user", { syncStream: false });
    expect(await User.findOne({ clerkId: "clerk_race_user" })).toBeNull();
  });

  it("rejects joining expired sessions and transitions them to expired status", async () => {
    const created = await request(app)
      .post("/api/sessions")
      .set("Authorization", "Bearer hostToken")
      .send({ problemId: "two-sum" });
    const sessionId = created.body.session._id;

    await Session.updateOne(
      { _id: sessionId },
      { $set: { expiresAt: new Date(Date.now() - 60_000) } }
    );

    const joinRes = await request(app)
      .post(`/api/sessions/${sessionId}/join`)
      .set("Authorization", "Bearer candidateToken");

    expect(joinRes.status).toBe(409);
    expect(joinRes.body.error.code).toBe("SESSION_EXPIRED");

    const updated = await Session.findById(sessionId);
    expect(updated.status).toBe("expired");
  });

  it("enforces inviteCode on private session direct join and never leaks inviteCode/callId to non-members", async () => {
    const created = await request(app)
      .post("/api/sessions")
      .set("Authorization", "Bearer hostToken")
      .send({ problemId: "two-sum", isPrivate: true });
    const { _id: sessionId, inviteCode } = created.body.session;
    expect(inviteCode).toBeTruthy();

    // Non-member reading session metadata never receives inviteCode, callId, or sharedNotes
    const probe = await request(app)
      .get(`/api/sessions/${sessionId}`)
      .set("Authorization", "Bearer candidateToken");
    expect(probe.status).toBe(200);
    expect(probe.body.session.inviteCode).toBeUndefined();
    expect(probe.body.session.callId).toBeUndefined();
    expect(probe.body.session.sharedNotes).toBeUndefined();

    // Direct join WITHOUT inviteCode MUST be rejected with 403
    const noCodeJoin = await request(app)
      .post(`/api/sessions/${sessionId}/join`)
      .set("Authorization", "Bearer candidateToken")
      .send({});
    expect(noCodeJoin.status).toBe(403);
    expect(noCodeJoin.body.error.code).toBe("INVITE_CODE_REQUIRED");

    // Direct join with WRONG inviteCode MUST be rejected with 403
    const wrongCodeJoin = await request(app)
      .post(`/api/sessions/${sessionId}/join`)
      .set("Authorization", "Bearer candidateToken")
      .send({ inviteCode: "WRONG999" });
    expect(wrongCodeJoin.status).toBe(403);

    // Direct join with VALID inviteCode succeeds
    const validJoin = await request(app)
      .post(`/api/sessions/${sessionId}/join`)
      .set("Authorization", "Bearer candidateToken")
      .send({ inviteCode });
    expect(validJoin.status).toBe(200);
    expect(validJoin.body.session.role).toBe("participant");
  });

  it("returns 403 on disallowed CORS origins and 400 on invalid chat token sessionId", async () => {
    const corsBlocked = await request(app).get("/health").set("Origin", "https://evil.example.com");
    expect(corsBlocked.status).toBe(403);
    expect(corsBlocked.body.error.code).toBe("CORS_ORIGIN_DENIED");

    const badChatToken = await request(app)
      .get("/api/chat/token?sessionId=not-a-valid-id")
      .set("Authorization", "Bearer hostToken");
    expect(badChatToken.status).toBe(400);
  });
});
