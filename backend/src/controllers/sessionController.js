import {
  createSessionSchema,
  joinByCodeSchema,
  objectIdSchema,
  paginationQuerySchema,
  switchProblemSchema,
  updateNotesSchema,
  updateSharedNotesSchema,
} from "../validators/sessionValidator.js";
import {
  createSessionService,
  endSessionService,
  getInterviewerNotesService,
  getSessionByIdService,
  getSessionSummaryService,
  joinSessionByCodeService,
  joinSessionService,
  listActiveSessionsService,
  listMyRecentSessionsService,
  switchSessionProblemService,
  updateInterviewerNotesService,
  updateSharedNotesService,
} from "../services/sessionService.js";

export async function createSession(req, res, next) {
  try {
    const parsed = createSessionSchema.parse(req.body);
    const idempotencyHeader = req.headers["x-idempotency-key"];
    const result = await createSessionService({
      user: req.user,
      ...parsed,
      idempotencyKey:
        parsed.idempotencyKey ||
        (typeof idempotencyHeader === "string" ? idempotencyHeader : undefined),
    });
    res.status(result.deduplicated ? 200 : 201).json({
      success: true,
      session: result.session,
    });
  } catch (error) {
    next(error);
  }
}

export async function getActiveSessions(req, res, next) {
  try {
    const query = paginationQuerySchema.parse(req.query);
    const result = await listActiveSessionsService({
      user: req.user,
      page: query.page,
      limit: query.limit,
      search: query.search,
      difficulty: query.difficulty,
    });
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function getMyRecentSessions(req, res, next) {
  try {
    const query = paginationQuerySchema.parse(req.query);
    const result = await listMyRecentSessionsService({
      user: req.user,
      page: query.page,
      limit: query.limit,
      search: query.search,
      difficulty: query.difficulty,
    });
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function getSessionById(req, res, next) {
  try {
    const sessionId = objectIdSchema.parse(req.params.id);
    const result = await getSessionByIdService({ sessionId, user: req.user });
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function joinSession(req, res, next) {
  try {
    const sessionId = objectIdSchema.parse(req.params.id);
    const inviteCode = typeof req.body?.inviteCode === "string" ? req.body.inviteCode : undefined;
    const result = await joinSessionService({ sessionId, user: req.user, inviteCode });
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function joinSessionByCode(req, res, next) {
  try {
    const { inviteCode } = joinByCodeSchema.parse(req.body);
    const result = await joinSessionByCodeService({ inviteCode, user: req.user });
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function endSession(req, res, next) {
  try {
    const sessionId = objectIdSchema.parse(req.params.id);
    const result = await endSessionService({ sessionId, user: req.user });
    res.status(200).json({
      success: true,
      session: result.session,
      message: result.alreadyCompleted
        ? "Session was already completed."
        : "Session ended successfully.",
    });
  } catch (error) {
    next(error);
  }
}

export async function switchSessionProblem(req, res, next) {
  try {
    const sessionId = objectIdSchema.parse(req.params.id);
    const { problemId } = switchProblemSchema.parse(req.body);
    const result = await switchSessionProblemService({ sessionId, user: req.user, problemId });
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function getInterviewerNotes(req, res, next) {
  try {
    const sessionId = objectIdSchema.parse(req.params.id);
    const result = await getInterviewerNotesService({ sessionId, user: req.user });
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function updateInterviewerNotes(req, res, next) {
  try {
    const sessionId = objectIdSchema.parse(req.params.id);
    const { notes, rating } = updateNotesSchema.parse(req.body);
    const result = await updateInterviewerNotesService({
      sessionId,
      user: req.user,
      notes,
      rating,
    });
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function updateSharedNotes(req, res, next) {
  try {
    const sessionId = objectIdSchema.parse(req.params.id);
    const { sharedNotes } = updateSharedNotesSchema.parse(req.body);
    const result = await updateSharedNotesService({ sessionId, user: req.user, sharedNotes });
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}

export async function getSessionSummary(req, res, next) {
  try {
    const sessionId = objectIdSchema.parse(req.params.id);
    const result = await getSessionSummaryService({ sessionId, user: req.user });
    res.status(200).json({ success: true, ...result });
  } catch (error) {
    next(error);
  }
}
