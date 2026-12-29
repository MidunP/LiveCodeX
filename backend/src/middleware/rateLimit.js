import { rateLimit, ipKeyGenerator } from "express-rate-limit";
import { ENV } from "../config/env.js";

const isTestEnv = () => process.env.NODE_ENV === "test";

export const apiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 180,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: isTestEnv,
  message: {
    success: false,
    message: "Too many API requests. Please wait a moment and try again.",
    error: {
      code: "RATE_LIMITED",
      message: "Too many API requests. Please wait a moment and try again.",
    },
  },
});

export const executionRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: ENV.EXECUTION_RATE_LIMIT_PER_MIN,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skip: () => isTestEnv() && process.env.ENABLE_TEST_RATE_LIMIT !== "true",
  keyGenerator: (req) => {
    const clerkId = /** @type {any} */ (req).user?.clerkId;
    if (clerkId) return `exec:${clerkId}`;
    return `exec:ip:${ipKeyGenerator(req.ip || "127.0.0.1")}`;
  },
  message: {
    success: false,
    message: "Execution rate limit exceeded. Please wait before running more code.",
    error: {
      code: "EXECUTION_RATE_LIMITED",
      message: "Execution rate limit exceeded. Please wait before running more code.",
    },
  },
});
