import mongoose from "mongoose";
import { findProblem, listPublicProblems, toPublicProblem } from "../data/problems.js";
import Session from "../models/Session.js";
import Submission from "../models/Submission.js";
import User from "../models/User.js";
import { getUserSessionRole, PUBLIC_USER_SELECT } from "../services/sessionService.js";
import { ForbiddenError, NotFoundError, ValidationError } from "../utils/errors.js";
import { updatePreferencesSchema } from "../validators/executionValidator.js";

export async function getProblems(req, res, next) {
  try {
    const difficulty = String(req.query.difficulty || "")
      .trim()
      .toLowerCase();
    const category = String(req.query.category || "")
      .trim()
      .toLowerCase();
    const search = String(req.query.search || "")
      .trim()
      .toLowerCase();

    let problems = listPublicProblems();

    if (difficulty) {
      problems = problems.filter((p) => p.difficulty === difficulty);
    }
    if (category) {
      problems = problems.filter((p) => p.categories.some((c) => c.toLowerCase() === category));
    }
    if (search) {
      problems = problems.filter(
        (p) =>
          p.title.toLowerCase().includes(search) ||
          p.category.toLowerCase().includes(search) ||
          p.description.text.toLowerCase().includes(search)
      );
    }

    res.status(200).json({
      success: true,
      problems,
      total: problems.length,
    });
  } catch (error) {
    next(error);
  }
}

export async function getProblemById(req, res, next) {
  try {
    const problem = findProblem(req.params.id);
    if (!problem) {
      throw new NotFoundError("Problem not found.");
    }
    res.status(200).json({
      success: true,
      problem: toPublicProblem(problem),
    });
  } catch (error) {
    next(error);
  }
}

export async function getMySubmissions(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, Number.parseInt(String(req.query.limit || "20"), 10) || 20)
    );
    const problemId = String(req.query.problemId || "").trim();
    const sessionId = String(req.query.sessionId || "").trim();

    /** @type {Record<string, any>} */
    const query = {};
    if (sessionId) {
      if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        throw new ValidationError("Invalid session ID format.");
      }
      const session = await Session.findById(sessionId);
      if (!session) {
        throw new NotFoundError("Session not found.");
      }
      if (getUserSessionRole(session, req.user._id) === "none") {
        throw new ForbiddenError("Only session participants can view session submissions.");
      }
      query.sessionId = session._id;
    } else {
      query.userId = req.user._id;
    }
    if (problemId) query.problemId = problemId;

    const skip = (page - 1) * limit;
    const [submissions, total] = await Promise.all([
      Submission.find(query)
        .populate("userId", PUBLIC_USER_SELECT)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Submission.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      submissions,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getMySubmissionStats(req, res, next) {
  try {
    const [totalSubmissions, acceptedSubmissions, recentSolved] = await Promise.all([
      Submission.countDocuments({ userId: req.user._id }),
      Submission.countDocuments({ userId: req.user._id, status: "accepted" }),
      Submission.find({ userId: req.user._id, status: "accepted" })
        .sort({ createdAt: -1 })
        .limit(10)
        .select("problemId language executionTime createdAt"),
    ]);

    const solvedIds = (req.user.solvedProblems || []).map((s) => s.problemId);
    const allProblems = listPublicProblems();
    const solvedByDifficulty = { easy: 0, medium: 0, hard: 0 };
    for (const p of allProblems) {
      if (solvedIds.includes(p.id)) {
        solvedByDifficulty[p.difficulty] += 1;
      }
    }

    res.status(200).json({
      success: true,
      stats: {
        totalSubmissions,
        acceptedSubmissions,
        acceptanceRate:
          totalSubmissions > 0 ? Math.round((acceptedSubmissions / totalSubmissions) * 100) : 0,
        solvedCount: solvedIds.length,
        totalProblems: allProblems.length,
        solvedProblemIds: solvedIds,
        solvedByDifficulty,
        bookmarkedProblemIds: req.user.bookmarks || [],
        recentlySolved: recentSolved,
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyProfile(req, res, next) {
  try {
    res.status(200).json({
      success: true,
      user: {
        _id: req.user._id,
        clerkId: req.user.clerkId,
        name: req.user.name,
        profileImage: req.user.profileImage || "",
        bookmarks: req.user.bookmarks || [],
        solvedProblems: req.user.solvedProblems || [],
        preferences: req.user.preferences || {
          fontSize: 14,
          tabSize: 2,
          wordWrap: "on",
          minimap: false,
          defaultLanguage: "javascript",
        },
      },
    });
  } catch (error) {
    next(error);
  }
}

export async function toggleBookmark(req, res, next) {
  try {
    const problemId = req.params.problemId;
    const problem = findProblem(problemId);
    if (!problem) {
      throw new ValidationError("Invalid problem ID.");
    }

    const currentBookmarks = req.user.bookmarks || [];
    const exists = currentBookmarks.includes(problem.id);

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      exists ? { $pull: { bookmarks: problem.id } } : { $addToSet: { bookmarks: problem.id } },
      { new: true }
    );

    res.status(200).json({
      success: true,
      bookmarked: !exists,
      bookmarks: updated?.bookmarks || [],
    });
  } catch (error) {
    next(error);
  }
}

export async function updateMyPreferences(req, res, next) {
  try {
    const prefs = updatePreferencesSchema.parse(req.body);
    const merged = {
      ...(req.user.preferences?.toObject?.() || req.user.preferences || {}),
      ...prefs,
    };

    const updated = await User.findByIdAndUpdate(
      req.user._id,
      { $set: { preferences: merged } },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      preferences: updated?.preferences || merged,
    });
  } catch (error) {
    next(error);
  }
}
