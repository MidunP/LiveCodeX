import { ZodError } from "zod";
import { ENV } from "../config/env.js";
import { AppError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

/**
 * 404 fallback for unmatched API routes.
 * @param {import("express").Request & { id?: string }} req
 * @param {import("express").Response} res
 */
export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    error: {
      code: "ROUTE_NOT_FOUND",
      message: `Route not found: ${req.method} ${req.originalUrl}`,
      requestId: req.id || null,
    },
  });
}

/**
 * Centralized Express error handler.
 * Never leaks internal stack traces in production.
 * @param {any} err
 * @param {import("express").Request & { id?: string }} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} _next
 */
export function errorHandler(err, req, res, _next) {
  const requestId = req.id || null;

  if (err instanceof ZodError) {
    const details = err.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
    const message = details[0]?.message || "Invalid request payload.";
    return res.status(400).json({
      success: false,
      message,
      error: {
        code: "VALIDATION_ERROR",
        message,
        details,
        requestId,
      },
    });
  }

  if (err?.name === "CastError") {
    const message = `Invalid identifier format for field "${err.path || "id"}".`;
    return res.status(400).json({
      success: false,
      message,
      error: {
        code: "INVALID_ID",
        message,
        requestId,
      },
    });
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || "resource";
    const message = `A record with that ${field} already exists.`;
    return res.status(409).json({
      success: false,
      message,
      error: {
        code: "DUPLICATE_KEY",
        message,
        requestId,
      },
    });
  }

  if (err?.type === "entity.too.large") {
    const message = "Request payload exceeds the maximum allowed size.";
    return res.status(413).json({
      success: false,
      message,
      error: {
        code: "PAYLOAD_TOO_LARGE",
        message,
        requestId,
      },
    });
  }

  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error("operational_server_error", {
        requestId,
        code: err.code,
        statusCode: err.statusCode,
        message: err.message,
      });
    }

    return res.status(err.statusCode).json({
      success: false,
      message: err.message,
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
        requestId,
      },
    });
  }

  logger.error("unhandled_error", {
    requestId,
    method: req.method,
    path: req.originalUrl?.split("?")[0],
    err,
  });

  const message =
    ENV.NODE_ENV === "production"
      ? "Internal server error. Please try again later."
      : err?.message || "Internal server error.";

  return res.status(err?.statusCode || 500).json({
    success: false,
    message,
    error: {
      code: "INTERNAL_ERROR",
      message,
      requestId,
    },
  });
}
