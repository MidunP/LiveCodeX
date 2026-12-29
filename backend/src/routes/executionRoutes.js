import express from "express";
import { protectRoute } from "../middleware/protectRoute.js";
import { executionRateLimiter } from "../middleware/rateLimit.js";
import {
  getExecutionLanguages,
  runCode,
  submitSolution,
} from "../controllers/executionController.js";

const router = express.Router();

router.get("/languages", protectRoute, getExecutionLanguages);
router.post("/run", protectRoute, executionRateLimiter, runCode);
router.post("/submit", protectRoute, executionRateLimiter, submitSolution);

export default router;
