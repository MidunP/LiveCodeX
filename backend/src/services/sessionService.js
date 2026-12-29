import crypto from "node:crypto";
import mongoose from "mongoose";
import Session, { ACTIVE_SESSION_STATUSES } from "../models/Session.js";
import SessionDocument from "../models/SessionDocument.js";
import Submission from "../models/Submission.js";
import { findProblem } from "../data/problems.js";
import { ENV } from "../config/env.js";
import {
  provisionStreamResources,
  addStreamChannelMember,
  cleanupStreamResources,
  isStreamConfigured,
} from "../lib/stream.js";
import {
  ValidationError,
  NotFoundError,
  ForbiddenError,
  ConflictError,
  ServiceUnavailableError,
} from "../utils/errors.js";
import { logger } from "../utils/logger.js";

export const PUBLIC_USER_SELECT = "name profileImage clerkId";

/** @type {(event: { sessionId: string, type: string, payload?: Record<string, unknown> }) => void} */
let lifecycleNotifier = () => {};

/**
 * Register a collaboration/WebSocket broadcaster for instant session lifecycle events.
 * @param {(event: { sessionId: string, type: string, payload?: Record<string, unknown> }) => void} fn
 */
export function registerSessionLifecycleNotifier(fn) {
  lifecycleNotifier = fn || (() => {});
}

/**
 * Broadcast a session lifecycle event to connected collaboration sockets.
 * @param {{ sessionId: string, type: string, payload?: Record<string, unknown> }} event
 */
export function emitSessionLifecycleEvent(event) {
  lifecycleNotifier(event);
}

/** @type {{ provision: typeof provisionStreamResources, addMember: typeof addStreamChannelMember, cleanup: typeof cleanupStreamResources, isConfigured: typeof isStreamConfigured }} */
let streamAdapter = {
  provision: provisionStreamResources,
  addMember: addStreamChannelMember,
  cleanup: cleanupStreamResources,
  isConfigured: isStreamConfigured,
};

/**
 * Override stream adapter in automated tests.
 * @param {Partial<typeof streamAdapter> | null} custom
 */
export function setStreamAdapterForTest(custom) {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("setStreamAdapterForTest is only permitted in test environment");
  }
  if (!custom) {
    streamAdapter = {
      provision: provisionStreamResources,
      addMember: addStreamChannelMember,
      cleanup: cleanupStreamResources,
      isConfigured: isStreamConfigured,
    };
  } else {
    streamAdapter = { ...streamAdapter, ...custom };
  }
}

function generateInviteCode() {
  return crypto.randomBytes(4).toString("hex").toUpperCase();
}

function generateCallId() {
  return `session_${Date.now()}_${crypto.randomBytes(6).toString("hex")}`;
}

function computeExpiryDate() {
  return new Date(Date.now() + ENV.SESSION_IDLE_TIMEOUT_MINUTES * 60 * 1000);
}

/**
 * Check if a user ObjectId matches either host or participant.
 * @param {any} session
 * @param {any} userId
 */
export function getUserSessionRole(session, userId) {
  const uid = String(userId);
  const hostId = String(session.host?._id || session.host || "");
  const participantId = String(session.participant?._id || session.participant || "");
  if (hostId && hostId === uid) return "host";
  if (participantId && participantId === uid) return "participant";
  return "none";
}

/**
 * Sanitize session document for API responses (never leaks private interviewer notes to non-hosts).
 * @param {any} sessionDoc
 * @param {any} requesterUserId
 */
export function serializeSession(sessionDoc, requesterUserId) {
  const obj = typeof sessionDoc.toObject === "function" ? sessionDoc.toObject() : { ...sessionDoc };
  const role = getUserSessionRole(obj, requesterUserId);

  if (role !== "host") {
    delete obj.interviewerNotes;
    delete obj.interviewerRating;
  }

  // Never leak private invite codes, Stream call IDs, or shared notes to non-members
  if (role === "none") {
    delete obj.inviteCode;
    delete obj.callId;
    delete obj.sharedNotes;
  }

  // Strip email if ever accidentally present on populated user refs
  if (obj.host && typeof obj.host === "object") {
    obj.host = {
      _id: obj.host._id,
      name: obj.host.name,
      profileImage: obj.host.profileImage || "",
      clerkId: obj.host.clerkId,
    };
  }
  if (obj.participant && typeof obj.participant === "object") {
    obj.participant = {
      _id: obj.participant._id,
      name: obj.participant.name,
      profileImage: obj.participant.profileImage || "",
      clerkId: obj.participant.clerkId,
    };
  }

  return {
    ...obj,
    role,
  };
}

/**
 * Mark expired inactive sessions and clean up abandoned Stream resources.
 */
export async function expireAbandonedSessions() {
  const now = new Date();
  const expiredSessions = await Session.find({
    status: { $in: ["provisioning", "waiting", "active"] },
    expiresAt: { $lte: now },
  }).limit(50);

  let count = 0;
  for (const s of expiredSessions) {
    const durationSeconds = Math.max(
      0,
      Math.round((now.getTime() - new Date(s.startedAt || s.createdAt).getTime()) / 1000)
    );
    const updated = await Session.findOneAndUpdate(
      { _id: s._id, status: { $in: ["provisioning", "waiting", "active"] } },
      {
        $set: {
          status: "expired",
          endedAt: now,
          durationSeconds,
        },
      },
      { new: true }
    );

    if (updated) {
      count += 1;
      await streamAdapter.cleanup(updated.callId);
      lifecycleNotifier({
        sessionId: updated._id.toString(),
        type: "session:expired",
        payload: { status: "expired", endedAt: now.toISOString() },
      });
    }
  }

  if (count > 0) {
    logger.info("expired_abandoned_sessions", { count });
  }
  return count;
}

/**
 * Create a new interview session with Stream provisioning & compensation on failure.
 * @param {{ user: any, problemId?: string, problem?: string, difficulty?: string, isPrivate?: boolean, language?: string, idempotencyKey?: string }} params
 */
export async function createSessionService({
  user,
  problemId,
  problem,
  difficulty,
  isPrivate = false,
  language = "javascript",
  idempotencyKey,
}) {
  const matchedProblem = findProblem(problemId || problem || "");
  if (!matchedProblem && !problem) {
    throw new ValidationError("Please select a valid coding problem.");
  }

  const resolvedProblemId = matchedProblem ? matchedProblem.id : "";
  const resolvedTitle = matchedProblem ? matchedProblem.title : String(problem).trim();
  const resolvedDifficulty = (
    matchedProblem ? matchedProblem.difficulty : difficulty || ""
  ).toLowerCase();

  if (!["easy", "medium", "hard"].includes(resolvedDifficulty)) {
    throw new ValidationError("Difficulty must be one of easy, medium, or hard.");
  }

  // Prevent duplicate submission if client supplies an idempotency key
  if (idempotencyKey) {
    const existingByKey = await Session.findOne({ host: user._id, idempotencyKey })
      .populate("host", PUBLIC_USER_SELECT)
      .populate("participant", PUBLIC_USER_SELECT);
    if (existingByKey) {
      return { session: serializeSession(existingByKey, user._id), deduplicated: true };
    }
  }

  const callId = generateCallId();
  const inviteCode = generateInviteCode();
  const now = new Date();

  const session = await Session.create({
    problemId: resolvedProblemId,
    problem: resolvedTitle,
    difficulty: resolvedDifficulty,
    host: user._id,
    status: "provisioning",
    callId,
    isPrivate: Boolean(isPrivate),
    inviteCode,
    language,
    startedAt: now,
    lastActivityAt: now,
    expiresAt: computeExpiryDate(),
    ...(idempotencyKey ? { idempotencyKey } : {}),
  });

  if (streamAdapter.isConfigured()) {
    try {
      await streamAdapter.provision({
        callId,
        clerkId: user.clerkId,
        problem: resolvedTitle,
        difficulty: resolvedDifficulty,
        sessionId: session._id.toString(),
      });
      session.streamReady = true;
    } catch (error) {
      logger.error("session_stream_provisioning_failed", {
        sessionId: session._id.toString(),
        callId,
        err: error,
      });
      session.status = "failed";
      session.provisioningError = error?.message || "Failed to provision video/chat call.";
      session.endedAt = new Date();
      await session.save();
      throw new ServiceUnavailableError(
        "Failed to initialize video and chat room. Please try creating the session again.",
        "STREAM_PROVISIONING_FAILED"
      );
    }
  } else {
    logger.warn("session_created_without_stream", { sessionId: session._id.toString() });
    session.streamReady = false;
  }

  session.status = "waiting";
  await session.save();

  const populated = await Session.findById(session._id)
    .populate("host", PUBLIC_USER_SELECT)
    .populate("participant", PUBLIC_USER_SELECT);

  return { session: serializeSession(populated, user._id), deduplicated: false };
}

/**
 * List active (waiting/active) sessions visible to the requesting user, with pagination & filters.
 * Private sessions are only visible to their host or participant.
 * @param {{ user: any, page?: number, limit?: number, search?: string, difficulty?: string }} params
 */
export async function listActiveSessionsService({
  user,
  page = 1,
  limit = 20,
  search = "",
  difficulty = "",
}) {
  const now = new Date();
  /** @type {Record<string, any>} */
  const query = {
    status: { $in: ACTIVE_SESSION_STATUSES },
    $and: [
      {
        $or: [{ expiresAt: { $exists: false } }, { expiresAt: null }, { expiresAt: { $gt: now } }],
      },
      {
        $or: [{ isPrivate: { $ne: true } }, { host: user._id }, { participant: user._id }],
      },
    ],
  };

  if (difficulty) {
    query.difficulty = difficulty.toLowerCase();
  }

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.problem = { $regex: escaped, $options: "i" };
  }

  const skip = (page - 1) * limit;
  const [sessions, total] = await Promise.all([
    Session.find(query)
      .populate("host", PUBLIC_USER_SELECT)
      .populate("participant", PUBLIC_USER_SELECT)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Session.countDocuments(query),
  ]);

  return {
    sessions: sessions.map((s) => serializeSession(s, user._id)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * List completed/expired sessions where the requesting user participated, with pagination & filters.
 * @param {{ user: any, page?: number, limit?: number, search?: string, difficulty?: string }} params
 */
export async function listMyRecentSessionsService({
  user,
  page = 1,
  limit = 12,
  search = "",
  difficulty = "",
}) {
  /** @type {Record<string, any>} */
  const query = {
    status: { $in: ["completed", "expired"] },
    $or: [{ host: user._id }, { participant: user._id }],
  };

  if (difficulty) {
    query.difficulty = difficulty.toLowerCase();
  }

  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    query.problem = { $regex: escaped, $options: "i" };
  }

  const skip = (page - 1) * limit;
  const [sessions, total] = await Promise.all([
    Session.find(query)
      .populate("host", PUBLIC_USER_SELECT)
      .populate("participant", PUBLIC_USER_SELECT)
      .sort({ endedAt: -1, updatedAt: -1 })
      .skip(skip)
      .limit(limit),
    Session.countDocuments(query),
  ]);

  return {
    sessions: sessions.map((s) => serializeSession(s, user._id)),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Fetch a single session by ID, enforcing access rules on private/completed sessions and lazy expiration.
 * @param {{ sessionId: string, user: any }} params
 */
export async function getSessionByIdService({ sessionId, user }) {
  if (!mongoose.Types.ObjectId.isValid(sessionId)) {
    throw new ValidationError("Invalid session ID format.");
  }

  const session = await Session.findById(sessionId)
    .select("+interviewerNotes")
    .populate("host", PUBLIC_USER_SELECT)
    .populate("participant", PUBLIC_USER_SELECT);

  if (!session) {
    throw new NotFoundError("Session not found. It may have been deleted or never existed.");
  }

  // Lazy expiration check
  if (
    ACTIVE_SESSION_STATUSES.includes(session.status) &&
    session.expiresAt &&
    new Date(session.expiresAt).getTime() <= Date.now()
  ) {
    session.status = "expired";
    session.endedAt = new Date();
    session.durationSeconds = Math.max(
      0,
      Math.round(
        (session.endedAt.getTime() - new Date(session.startedAt || session.createdAt).getTime()) /
          1000
      )
    );
    await session.save();
  }

  const role = getUserSessionRole(session, user._id);

  // Completed/expired/failed sessions can only be viewed by host or participant
  if (!ACTIVE_SESSION_STATUSES.includes(session.status) && role === "none") {
    throw new ForbiddenError("Only participants of this session can view its history.");
  }

  // Full sessions should not expose private notes or room details to third parties
  if (session.participant && role === "none" && session.isPrivate) {
    throw new ForbiddenError("This private interview session is full.");
  }

  return { session: serializeSession(session, user._id) };
}

/**
 * Atomically and idempotently join an interview session.
 * Prevents concurrent join race conditions via MongoDB conditional findOneAndUpdate.
 * @param {{ sessionId: string, user: any, inviteCode?: string }} params
 */
export async function joinSessionService({ sessionId, user, inviteCode }) {
  if (!mongoose.Types.ObjectId.isValid(sessionId)) {
    throw new ValidationError("Invalid session ID format.");
  }

  const existing = await Session.findById(sessionId)
    .populate("host", PUBLIC_USER_SELECT)
    .populate("participant", PUBLIC_USER_SELECT);

  if (!existing) {
    throw new NotFoundError("Session not found.");
  }

  if (
    ACTIVE_SESSION_STATUSES.includes(existing.status) &&
    existing.expiresAt &&
    new Date(existing.expiresAt).getTime() <= Date.now()
  ) {
    existing.status = "expired";
    existing.endedAt = new Date();
    await existing.save();
    throw new ConflictError("This session has expired.", "SESSION_EXPIRED");
  }

  const currentRole = getUserSessionRole(existing, user._id);

  // Idempotent rejoin for host or already-assigned participant
  if (currentRole === "host" || currentRole === "participant") {
    if (!ACTIVE_SESSION_STATUSES.includes(existing.status)) {
      throw new ConflictError(`Cannot join a ${existing.status} session.`, "SESSION_NOT_JOINABLE");
    }
    return { session: serializeSession(existing, user._id), alreadyMember: true };
  }

  if (!ACTIVE_SESSION_STATUSES.includes(existing.status)) {
    throw new ConflictError(
      existing.status === "completed"
        ? "This session has already ended."
        : `Cannot join a ${existing.status} session.`,
      "SESSION_NOT_JOINABLE"
    );
  }

  if (existing.isPrivate) {
    const providedCode = typeof inviteCode === "string" ? inviteCode.trim().toUpperCase() : "";
    if (!providedCode || existing.inviteCode !== providedCode) {
      throw new ForbiddenError(
        providedCode
          ? "Invalid invite code for this private session."
          : "An invite code is required to join this private session.",
        "INVITE_CODE_REQUIRED"
      );
    }
  }

  const now = new Date();
  // Atomic conditional assignment: succeeds ONLY if participant is currently null (or already this user)
  const updated = await Session.findOneAndUpdate(
    {
      _id: sessionId,
      status: { $in: ACTIVE_SESSION_STATUSES },
      host: { $ne: user._id },
      $or: [{ participant: null }, { participant: user._id }],
    },
    {
      $set: {
        participant: user._id,
        status: "active",
        lastActivityAt: now,
        expiresAt: computeExpiryDate(),
      },
    },
    { new: true }
  )
    .populate("host", PUBLIC_USER_SELECT)
    .populate("participant", PUBLIC_USER_SELECT);

  if (!updated) {
    // Re-check reason for conflict
    const latest = await Session.findById(sessionId);
    if (!latest) throw new NotFoundError("Session not found.");
    if (!ACTIVE_SESSION_STATUSES.includes(latest.status)) {
      throw new ConflictError("This session is no longer active.", "SESSION_NOT_JOINABLE");
    }
    throw new ConflictError("This session is already full (2/2 participants).", "SESSION_FULL");
  }

  if (updated.streamReady && updated.callId) {
    try {
      await streamAdapter.addMember(updated.callId, user.clerkId);
    } catch (err) {
      logger.warn("stream_add_member_nonfatal", {
        sessionId: updated._id.toString(),
        err,
      });
    }
  }

  lifecycleNotifier({
    sessionId: updated._id.toString(),
    type: "session:participant_joined",
    payload: {
      status: updated.status,
      participant: {
        _id: user._id,
        name: user.name,
        profileImage: user.profileImage || "",
        clerkId: user.clerkId,
      },
    },
  });

  return { session: serializeSession(updated, user._id), alreadyMember: false };
}

/**
 * Join a session using its invite code (supports both private and public rooms).
 * @param {{ inviteCode: string, user: any }} params
 */
export async function joinSessionByCodeService({ inviteCode, user }) {
  const normalized = inviteCode.trim().toUpperCase();
  const session = await Session.findOne({ inviteCode: normalized });
  if (!session) {
    throw new NotFoundError("No active session matches that invite code.");
  }
  return joinSessionService({
    sessionId: session._id.toString(),
    user,
    inviteCode: normalized,
  });
}

/**
 * Host-only idempotent session termination with duration calculation & real-time notification.
 * @param {{ sessionId: string, user: any }} params
 */
export async function endSessionService({ sessionId, user }) {
  if (!mongoose.Types.ObjectId.isValid(sessionId)) {
    throw new ValidationError("Invalid session ID format.");
  }

  const session = await Session.findById(sessionId)
    .populate("host", PUBLIC_USER_SELECT)
    .populate("participant", PUBLIC_USER_SELECT);

  if (!session) {
    throw new NotFoundError("Session not found.");
  }

  const role = getUserSessionRole(session, user._id);
  if (role !== "host") {
    throw new ForbiddenError("Only the host can end the session.");
  }

  // Idempotent: ending an already completed session returns 200 cleanly
  if (session.status === "completed") {
    return { session: serializeSession(session, user._id), alreadyCompleted: true };
  }

  const now = new Date();
  const startTime = new Date(session.startedAt || session.createdAt).getTime();
  const durationSeconds = Math.max(0, Math.round((now.getTime() - startTime) / 1000));

  session.status = "completed";
  session.endedAt = now;
  session.durationSeconds = durationSeconds;
  await session.save();

  if (session.callId) {
    await streamAdapter.cleanup(session.callId);
  }

  lifecycleNotifier({
    sessionId: session._id.toString(),
    type: "session:ended",
    payload: {
      status: "completed",
      endedAt: now.toISOString(),
      durationSeconds,
    },
  });

  return { session: serializeSession(session, user._id), alreadyCompleted: false };
}

/**
 * Host-only problem switch during an active session.
 * @param {{ sessionId: string, user: any, problemId: string }} params
 */
export async function switchSessionProblemService({ sessionId, user, problemId }) {
  if (!mongoose.Types.ObjectId.isValid(sessionId)) {
    throw new ValidationError("Invalid session ID format.");
  }

  const matchedProblem = findProblem(problemId);
  if (!matchedProblem) {
    throw new ValidationError("Selected problem does not exist.");
  }

  const session = await Session.findById(sessionId)
    .populate("host", PUBLIC_USER_SELECT)
    .populate("participant", PUBLIC_USER_SELECT);

  if (!session) throw new NotFoundError("Session not found.");

  if (getUserSessionRole(session, user._id) !== "host") {
    throw new ForbiddenError("Only the interviewer (host) can switch the active problem.");
  }

  if (!ACTIVE_SESSION_STATUSES.includes(session.status)) {
    throw new ConflictError("Cannot switch problems after a session has ended.");
  }

  session.problemId = matchedProblem.id;
  session.problem = matchedProblem.title;
  session.difficulty = matchedProblem.difficulty;
  session.lastActivityAt = new Date();
  session.expiresAt = computeExpiryDate();
  await session.save();

  lifecycleNotifier({
    sessionId: session._id.toString(),
    type: "session:problem_changed",
    payload: {
      problemId: matchedProblem.id,
      problem: matchedProblem.title,
      difficulty: matchedProblem.difficulty,
    },
  });

  return { session: serializeSession(session, user._id) };
}

/**
 * Retrieve private interviewer notes (strictly host-only).
 * @param {{ sessionId: string, user: any }} params
 */
export async function getInterviewerNotesService({ sessionId, user }) {
  if (!mongoose.Types.ObjectId.isValid(sessionId)) {
    throw new ValidationError("Invalid session ID format.");
  }

  const session = await Session.findById(sessionId).select("+interviewerNotes");
  if (!session) throw new NotFoundError("Session not found.");

  if (getUserSessionRole(session, user._id) !== "host") {
    throw new ForbiddenError("Private interviewer notes are restricted to the host.");
  }

  return {
    notes: session.interviewerNotes || "",
    rating: session.interviewerRating || {
      problemSolving: 0,
      codeQuality: 0,
      communication: 0,
      recommendation: "",
    },
  };
}

/**
 * Update private interviewer notes and optional evaluation rating (strictly host-only).
 * @param {{ sessionId: string, user: any, notes: string, rating?: Record<string, any> }} params
 */
export async function updateInterviewerNotesService({ sessionId, user, notes, rating }) {
  if (!mongoose.Types.ObjectId.isValid(sessionId)) {
    throw new ValidationError("Invalid session ID format.");
  }

  const session = await Session.findById(sessionId).select("+interviewerNotes");
  if (!session) throw new NotFoundError("Session not found.");

  if (getUserSessionRole(session, user._id) !== "host") {
    throw new ForbiddenError("Only the host can update private interviewer notes.");
  }

  session.interviewerNotes = notes;
  if (rating) {
    session.interviewerRating = {
      ...(session.interviewerRating?.toObject?.() || session.interviewerRating || {}),
      ...rating,
    };
  }
  await session.save();

  return {
    notes: session.interviewerNotes,
    rating: session.interviewerRating,
  };
}

/**
 * Update shared session notes (permitted for both host and participant while active).
 * @param {{ sessionId: string, user: any, sharedNotes: string }} params
 */
export async function updateSharedNotesService({ sessionId, user, sharedNotes }) {
  if (!mongoose.Types.ObjectId.isValid(sessionId)) {
    throw new ValidationError("Invalid session ID format.");
  }

  const session = await Session.findById(sessionId);
  if (!session) throw new NotFoundError("Session not found.");

  const role = getUserSessionRole(session, user._id);
  if (role === "none") {
    throw new ForbiddenError("Only session participants can update shared notes.");
  }

  if (!ACTIVE_SESSION_STATUSES.includes(session.status)) {
    throw new ConflictError("Shared notes are read-only after the session ends.");
  }

  session.sharedNotes = sharedNotes;
  session.lastActivityAt = new Date();
  await session.save();

  return { sharedNotes: session.sharedNotes };
}

/**
 * Full session summary for review after completion (or in-progress inspection by members).
 * @param {{ sessionId: string, user: any }} params
 */
export async function getSessionSummaryService({ sessionId, user }) {
  if (!mongoose.Types.ObjectId.isValid(sessionId)) {
    throw new ValidationError("Invalid session ID format.");
  }

  const session = await Session.findById(sessionId)
    .select("+interviewerNotes")
    .populate("host", PUBLIC_USER_SELECT)
    .populate("participant", PUBLIC_USER_SELECT);

  if (!session) throw new NotFoundError("Session not found.");

  const role = getUserSessionRole(session, user._id);
  if (role === "none") {
    throw new ForbiddenError("You do not have access to this session summary.");
  }

  const [doc, submissions] = await Promise.all([
    SessionDocument.findOne({ sessionId: session._id }),
    Submission.find({ sessionId: session._id })
      .populate("userId", PUBLIC_USER_SELECT)
      .sort({ createdAt: -1 })
      .limit(50),
  ]);

  /** @type {Record<string, string>} */
  const codeSnapshots = {};
  if (doc?.codeByLanguage) {
    for (const [lang, code] of doc.codeByLanguage.entries()) {
      codeSnapshots[lang] = code;
    }
  }

  return {
    session: serializeSession(session, user._id),
    activeLanguage: doc?.activeLanguage || session.language || "javascript",
    codeSnapshots,
    codeHistory: Array.isArray(doc?.history) ? [...doc.history].reverse() : [],
    sharedNotes: doc?.sharedNotes || session.sharedNotes || "",
    submissions,
  };
}
