import { getAuth } from "@clerk/express";
import { ensureUserSynced } from "../services/userSyncService.js";
import { AuthError } from "../utils/errors.js";
import { logger } from "../utils/logger.js";

/** @type {((req: any) => Promise<{ clerkId: string, clerkUser?: any } | null>) | null} */
let testAuthResolver = null;

/**
 * Register a test-only auth resolver (strictly ignored outside NODE_ENV=test).
 * @param {((req: any) => Promise<{ clerkId: string, clerkUser?: any } | null>) | null} resolver
 */
export function setTestAuthResolver(resolver) {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("setTestAuthResolver is only permitted when NODE_ENV === 'test'");
  }
  testAuthResolver = resolver;
}

/**
 * Express middleware verifying Clerk authentication and ensuring the user exists in MongoDB.
 * Never trusts client-provided user identity or role headers in non-test environments.
 * @param {any} req
 * @param {import("express").Response} _res
 * @param {import("express").NextFunction} next
 */
export async function protectRoute(req, _res, next) {
  try {
    let clerkId = null;
    let testClerkUser = null;

    if (process.env.NODE_ENV === "test" && testAuthResolver) {
      const resolved = await testAuthResolver(req);
      clerkId = resolved?.clerkId || null;
      testClerkUser = resolved?.clerkUser || null;
    } else {
      const auth = getAuth(req);
      clerkId = auth?.userId || null;
    }

    if (!clerkId) {
      return next(new AuthError("Authentication required. Please sign in to continue."));
    }

    const user = await ensureUserSynced(
      clerkId,
      testClerkUser ? { fetchClerkUser: async () => testClerkUser } : undefined
    );

    if (!user) {
      return next(new AuthError("Unable to synchronize authenticated user account."));
    }

    req.user = user;
    req.clerkId = clerkId;
    return next();
  } catch (error) {
    logger.error("protect_route_failed", { requestId: req.id, err: error });
    if (error?.status === 401 || error?.statusCode === 401) {
      return next(new AuthError("Session expired or invalid token. Please sign in again."));
    }
    return next(error);
  }
}
