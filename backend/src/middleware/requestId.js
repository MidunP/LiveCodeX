import crypto from "node:crypto";
import { logger } from "../utils/logger.js";

/**
 * Attach a correlation ID (`req.id` and `X-Request-Id` header) and log completion.
 * @param {import("express").Request & { id?: string }} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export function requestIdMiddleware(req, res, next) {
  const incoming = req.headers["x-request-id"];
  const requestId =
    typeof incoming === "string" && incoming.trim().length > 0 && incoming.length <= 128
      ? incoming.trim()
      : crypto.randomUUID();

  req.id = requestId;
  res.setHeader("X-Request-Id", requestId);

  const startedAt = Date.now();
  res.on("finish", () => {
    const durationMs = Date.now() - startedAt;
    if (req.path === "/health" || req.path === "/ready") return;
    logger.info("http_request", {
      requestId,
      method: req.method,
      path: req.originalUrl?.split("?")[0] || req.path,
      statusCode: res.statusCode,
      durationMs,
    });
  });

  next();
}
