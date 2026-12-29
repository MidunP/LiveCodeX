import { ENV } from "../config/env.js";

const LEVELS = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
  silent: 100,
};

const REDACTED_KEY_PATTERN =
  /token|secret|password|authorization|cookie|apikey|api_key|private|internote|interviewernotes|sourcecode|source_code|submittedcode/i;

/**
 * Recursively redact sensitive fields before logging.
 * @param {unknown} value
 * @param {number} [depth]
 * @returns {unknown}
 */
function sanitize(value, depth = 0) {
  if (depth > 4) return "[Truncated]";
  if (value === null || value === undefined) return value;
  if (value instanceof Error) {
    return {
      name: value.name,
      message: value.message,
      ...(ENV.NODE_ENV !== "production" && value.stack ? { stack: value.stack } : {}),
    };
  }
  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => sanitize(item, depth + 1));
  }
  if (typeof value === "object") {
    /** @type {Record<string, unknown>} */
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      if (REDACTED_KEY_PATTERN.test(k)) {
        out[k] = "[REDACTED]";
      } else {
        out[k] = sanitize(v, depth + 1);
      }
    }
    return out;
  }
  if (typeof value === "string" && value.length > 500) {
    return `${value.slice(0, 500)}...[truncated]`;
  }
  return value;
}

const activeThreshold = LEVELS[ENV.LOG_LEVEL] ?? LEVELS.info;

/**
 * Emit a structured log entry.
 * @param {"debug"|"info"|"warn"|"error"} level
 * @param {string} msg
 * @param {Record<string, unknown>} [meta]
 */
function emit(level, msg, meta = {}) {
  if ((LEVELS[level] ?? 20) < activeThreshold) return;

  const entry = {
    ts: new Date().toISOString(),
    level,
    msg,
    ...(Object.keys(meta).length > 0
      ? /** @type {Record<string, unknown>} */ (sanitize(meta))
      : {}),
  };

  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.log(line);
  }
}

export const logger = {
  debug: (msg, meta) => emit("debug", msg, meta),
  info: (msg, meta) => emit("info", msg, meta),
  warn: (msg, meta) => emit("warn", msg, meta),
  error: (msg, meta) => emit("error", msg, meta),
};
