import express from "express";
import { protectRoute } from "../middleware/protectRoute.js";
import {
  createSession,
  endSession,
  getActiveSessions,
  getInterviewerNotes,
  getMyRecentSessions,
  getSessionById,
  getSessionSummary,
  joinSession,
  joinSessionByCode,
  switchSessionProblem,
  updateInterviewerNotes,
  updateSharedNotes,
} from "../controllers/sessionController.js";

const router = express.Router();

router.post("/", protectRoute, createSession);
router.get("/active", protectRoute, getActiveSessions);
router.get("/my-recent", protectRoute, getMyRecentSessions);
router.post("/join-by-code", protectRoute, joinSessionByCode);

router.get("/:id", protectRoute, getSessionById);
router.get("/:id/summary", protectRoute, getSessionSummary);
router.post("/:id/join", protectRoute, joinSession);
router.post("/:id/end", protectRoute, endSession);
router.patch("/:id/problem", protectRoute, switchSessionProblem);
router.get("/:id/notes", protectRoute, getInterviewerNotes);
router.patch("/:id/notes", protectRoute, updateInterviewerNotes);
router.patch("/:id/shared-notes", protectRoute, updateSharedNotes);

export default router;
