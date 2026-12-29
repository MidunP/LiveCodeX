import express from "express";
import cors from "cors";
import helmet from "helmet";
import { serve } from "inngest/express";
import { clerkMiddleware } from "@clerk/express";

import { isOriginAllowed } from "./config/env.js";
import { isDbConnected } from "./lib/db.js";
import { inngest, functions } from "./lib/inngest.js";

import { requestIdMiddleware } from "./middleware/requestId.js";
import { apiRateLimiter } from "./middleware/rateLimit.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { ForbiddenError } from "./utils/errors.js";

import chatRoutes from "./routes/chatRoutes.js";
import sessionRoutes from "./routes/sessionRoute.js";
import executionRoutes from "./routes/executionRoutes.js";
import problemRoutes from "./routes/problemRoutes.js";
import submissionRoutes from "./routes/submissionRoutes.js";
import userRoutes from "./routes/userRoutes.js";

export function createApp() {
  const app = express();

  app.set("trust proxy", 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
      contentSecurityPolicy: false,
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (isOriginAllowed(origin)) {
          return callback(null, true);
        }
        return callback(
          new ForbiddenError(
            `Origin "${origin}" is not allowed by CORS policy.`,
            "CORS_ORIGIN_DENIED"
          )
        );
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization", "X-Request-Id", "X-Idempotency-Key"],
      exposedHeaders: ["X-Request-Id"],
    })
  );

  app.use(requestIdMiddleware);
  app.use(express.json({ limit: "256kb" }));
  app.use(express.urlencoded({ extended: false, limit: "256kb" }));

  // Health & readiness probes (before auth & rate limiting)
  app.get("/health", (_req, res) => {
    res.status(200).json({
      success: true,
      status: "ok",
      msg: "api is up and running",
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    });
  });

  app.get("/ready", (_req, res) => {
    const dbReady = isDbConnected();
    const statusCode = dbReady ? 200 : 503;
    res.status(statusCode).json({
      success: dbReady,
      status: dbReady ? "ready" : "not_ready",
      checks: {
        database: dbReady ? "connected" : "disconnected",
      },
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api", apiRateLimiter);

  // Inngest webhook handler (handles its own signing key verification)
  app.use("/api/inngest", serve({ client: inngest, functions }));

  // Clerk middleware parses verified session/JWT on API routes
  if (process.env.NODE_ENV !== "test") {
    app.use(clerkMiddleware());
  }

  app.use("/api/chat", chatRoutes);
  app.use("/api/sessions", sessionRoutes);
  app.use("/api/execution", executionRoutes);
  app.use("/api/problems", problemRoutes);
  app.use("/api/submissions", submissionRoutes);
  app.use("/api/users", userRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
