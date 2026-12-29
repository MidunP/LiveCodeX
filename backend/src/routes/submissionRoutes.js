import express from "express";
import { protectRoute } from "../middleware/protectRoute.js";
import { getMySubmissions, getMySubmissionStats } from "../controllers/problemController.js";

const router = express.Router();

router.get("/", protectRoute, getMySubmissions);
router.get("/stats", protectRoute, getMySubmissionStats);

export default router;
