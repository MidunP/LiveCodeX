import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env"), quiet: true });

/**
 * Parse a positive integer environment variable with a safe fallback.
 * @param {string | undefined} raw
 * @param {number} fallback
 * @returns {number}
 */
function parseIntEnv(raw, fallback) {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

/**
 * Parse comma-separated CORS origins.
 * @param {string | undefined} raw
 * @param {string} nodeEnv
 * @returns {string[]}
 */
function parseAllowedOrigins(raw, nodeEnv) {
  const origins = (raw || "")
    .split(",")
    .map((o) => o.trim().replace(/\/$/, ""))
    .filter(Boolean);

  if (nodeEnv !== "production") {
    for (const devOrigin of ["http://localhost:5173", "http://127.0.0.1:5173"]) {
      if (!origins.includes(devOrigin)) {
        origins.push(devOrigin);
      }
    }
  }

  return origins;
}

const NODE_ENV = process.env.NODE_ENV || "development";

/**
 * Determine whether a browser Origin header is permitted by CORS / WebSocket policy.
 * Non-browser requests without an Origin header are permitted.
 * @param {string | undefined} origin
 * @returns {boolean}
 */
export function isOriginAllowed(origin) {
  if (!origin) return true;
  const normalized = origin.replace(/\/$/, "");
  if (ENV.ALLOWED_ORIGINS.includes(normalized)) {
    return true;
  }
  if (
    ENV.NODE_ENV !== "production" &&
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(normalized)
  ) {
    return true;
  }
  return false;
}

export const ENV = {
  PORT: parseIntEnv(process.env.PORT, 3000),
  NODE_ENV,
  LOG_LEVEL: process.env.LOG_LEVEL || (NODE_ENV === "test" ? "error" : "info"),
  DB_URL: process.env.DB_URL || "",
  CLIENT_URL: (process.env.CLIENT_URL || "http://localhost:5173").replace(/\/$/, ""),
  ALLOWED_ORIGINS: parseAllowedOrigins(process.env.CLIENT_URL, NODE_ENV),

  CLERK_PUBLISHABLE_KEY: process.env.CLERK_PUBLISHABLE_KEY || "",
  CLERK_SECRET_KEY: process.env.CLERK_SECRET_KEY || "",

  STREAM_API_KEY: process.env.STREAM_API_KEY || "",
  STREAM_API_SECRET: process.env.STREAM_API_SECRET || "",

  INNGEST_EVENT_KEY: process.env.INNGEST_EVENT_KEY || "",
  INNGEST_SIGNING_KEY: process.env.INNGEST_SIGNING_KEY || "",

  EXECUTION_PROVIDER: (process.env.EXECUTION_PROVIDER || "piston").toLowerCase(),
  EXECUTION_PISTON_URL: (
    process.env.EXECUTION_PISTON_URL || "http://localhost:2000/api/v2"
  ).replace(/\/$/, ""),
  EXECUTION_PISTON_API_KEY: process.env.EXECUTION_PISTON_API_KEY || "",
  EXECUTION_JUDGE0_URL: (
    process.env.EXECUTION_JUDGE0_URL || "https://judge0-ce.p.rapidapi.com"
  ).replace(/\/$/, ""),
  EXECUTION_JUDGE0_API_KEY: process.env.EXECUTION_JUDGE0_API_KEY || "",
  EXECUTION_JUDGE0_API_HOST: process.env.EXECUTION_JUDGE0_API_HOST || "judge0-ce.p.rapidapi.com",

  EXECUTION_TIMEOUT_MS: parseIntEnv(process.env.EXECUTION_TIMEOUT_MS, 10000),
  EXECUTION_MAX_CODE_BYTES: parseIntEnv(process.env.EXECUTION_MAX_CODE_BYTES, 65536),
  EXECUTION_MAX_OUTPUT_BYTES: parseIntEnv(process.env.EXECUTION_MAX_OUTPUT_BYTES, 65536),
  EXECUTION_RATE_LIMIT_PER_MIN: parseIntEnv(process.env.EXECUTION_RATE_LIMIT_PER_MIN, 30),

  SESSION_IDLE_TIMEOUT_MINUTES: parseIntEnv(process.env.SESSION_IDLE_TIMEOUT_MINUTES, 180),
};

/**
 * Validate required environment variables at startup with actionable guidance.
 * @param {{ strict?: boolean }} [options]
 * @returns {{ valid: boolean, missing: string[], warnings: string[] }}
 */
export function validateEnv(options = {}) {
  const strict = options.strict ?? ENV.NODE_ENV !== "test";
  const missing = [];
  const warnings = [];

  const useInMemoryDevDb = ENV.NODE_ENV !== "production" && process.env.USE_IN_MEMORY_DB === "true";

  const required = [
    ...(useInMemoryDevDb
      ? []
      : [["DB_URL", "MongoDB connection string (see backend/.env.example)"]]),
    ["CLERK_SECRET_KEY", "Clerk Secret Key from Clerk Dashboard -> API Keys"],
    ["CLERK_PUBLISHABLE_KEY", "Clerk Publishable Key from Clerk Dashboard -> API Keys"],
  ];

  if (ENV.NODE_ENV === "production") {
    required.push(
      ["CLIENT_URL", "Production frontend origin URL (e.g. https://your-app.vercel.app)"],
      ["STREAM_API_KEY", "Stream API key from Stream Dashboard"],
      ["STREAM_API_SECRET", "Stream API secret from Stream Dashboard"]
    );
  }

  for (const [key, hint] of required) {
    if (!process.env[key] || !String(process.env[key]).trim()) {
      missing.push(`${key}: ${hint}`);
    }
  }

  const optional = [
    ["STREAM_API_KEY", "Video call and chat features require STREAM_API_KEY"],
    ["STREAM_API_SECRET", "Video call and chat features require STREAM_API_SECRET"],
    ["INNGEST_EVENT_KEY", "Clerk webhook background sync requires INNGEST_EVENT_KEY"],
  ];

  for (const [key, hint] of optional) {
    if (!process.env[key] && !missing.some((m) => m.startsWith(`${key}:`))) {
      warnings.push(`${key}: ${hint}`);
    }
  }

  if (
    ENV.EXECUTION_PROVIDER === "piston" &&
    ENV.EXECUTION_PISTON_URL.includes("emkc.org") &&
    !ENV.EXECUTION_PISTON_API_KEY
  ) {
    warnings.push(
      "EXECUTION_PISTON_URL points to public emkc.org without EXECUTION_PISTON_API_KEY; public Piston became whitelist-only on 2026-02-15. Configure self-hosted Piston or Judge0 CE."
    );
  }

  if (ENV.EXECUTION_PROVIDER === "judge0" && !ENV.EXECUTION_JUDGE0_API_KEY) {
    warnings.push(
      "EXECUTION_PROVIDER=judge0 without EXECUTION_JUDGE0_API_KEY (fine for self-hosted Judge0, required for RapidAPI)."
    );
  }

  if (missing.length > 0 && strict) {
    const details = missing.map((item) => `  - ${item}`).join("\n");
    throw new Error(
      `Missing required backend environment variables:\n${details}\n\nCopy backend/.env.example to backend/.env and fill in the missing values.`
    );
  }

  return { valid: missing.length === 0, missing, warnings };
}
