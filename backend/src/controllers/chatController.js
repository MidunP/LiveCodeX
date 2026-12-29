import mongoose from "mongoose";
import { createStreamUserToken, upsertStreamUser } from "../lib/stream.js";
import Session from "../models/Session.js";
import { getUserSessionRole } from "../services/sessionService.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../utils/errors.js";

export async function getStreamToken(req, res, next) {
  try {
    // Optionally verify membership if sessionId is provided
    const sessionId = typeof req.query?.sessionId === "string" ? req.query.sessionId.trim() : null;
    if (sessionId) {
      if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        throw new ValidationError("Invalid session ID format.");
      }
      const session = await Session.findById(sessionId);
      if (!session) throw new NotFoundError("Session not found.");
      const role = getUserSessionRole(session, req.user._id);
      if (role === "none") {
        throw new ForbiddenError("You are not a member of this session.");
      }
    }

    // Ensure user exists in Stream before issuing token (best-effort)
    await upsertStreamUser({
      id: req.user.clerkId,
      name: req.user.name,
      image: req.user.profileImage || "",
    });

    const { token, expiresAt } = createStreamUserToken(req.user.clerkId);

    res.status(200).json({
      success: true,
      token,
      expiresAt,
      userId: req.user.clerkId,
      userName: req.user.name,
      userImage: req.user.profileImage || "",
    });
  } catch (error) {
    next(error);
  }
}
