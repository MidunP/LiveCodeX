import express from "express";
import { protectRoute } from "../middleware/protectRoute.js";
import {
  getMyProfile,
  toggleBookmark,
  updateMyPreferences,
} from "../controllers/problemController.js";

const router = express.Router();

router.get("/me", protectRoute, getMyProfile);
router.post("/bookmarks/:problemId", protectRoute, toggleBookmark);
router.patch("/preferences", protectRoute, updateMyPreferences);

export default router;
