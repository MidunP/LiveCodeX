import { WebSocketServer } from "ws";
import { verifyToken } from "@clerk/express";
import mongoose from "mongoose";
import { ENV, isOriginAllowed } from "../config/env.js";
import Session from "../models/Session.js";
import { ensureUserSynced } from "../services/userSyncService.js";
import {
  getUserSessionRole,
  registerSessionLifecycleNotifier,
} from "../services/sessionService.js";
import { logger } from "../utils/logger.js";
import { CollaborationRoom } from "./CollaborationRoom.js";
import { WS_CLOSE_FORBIDDEN, WS_CLOSE_NOT_FOUND, WS_CLOSE_UNAUTHORIZED } from "./protocol.js";

/** @type {((token: string) => Promise<{ clerkId: string, clerkUser?: any } | null>) | null} */
let testWsTokenVerifier = null;

/**
 * Set a test-only WebSocket token verifier (strictly permitted only in NODE_ENV=test).
 * @param {((token: string) => Promise<{ clerkId: string, clerkUser?: any } | null>) | null} fn
 */
export function setTestWsTokenVerifier(fn) {
  if (process.env.NODE_ENV !== "test") {
    throw new Error("setTestWsTokenVerifier is only permitted when NODE_ENV === 'test'");
  }
  testWsTokenVerifier = fn;
}

/**
 * Extract Clerk JWT from Sec-WebSocket-Protocol (`bearer.<jwt>`), Authorization header, or `?token=`.
 * @param {import("node:http").IncomingMessage} req
 * @param {URL} url
 */
function extractAuthToken(req, url) {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === "string" && authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }

  const protocols = req.headers["sec-websocket-protocol"];
  if (typeof protocols === "string") {
    for (const part of protocols.split(",").map((s) => s.trim())) {
      if (part.startsWith("bearer.")) {
        return part.slice("bearer.".length).trim();
      }
    }
  }

  const queryToken = url.searchParams.get("token");
  if (queryToken && queryToken.trim()) {
    return queryToken.trim();
  }

  return null;
}

/**
 * Extract sessionId from `/ws/collaboration/:sessionId` or `?sessionId=`.
 * @param {URL} url
 */
function extractSessionId(url) {
  const match = url.pathname.match(/^\/ws\/collaboration\/([^/]+)\/?$/);
  if (match) return decodeURIComponent(match[1]);
  return url.searchParams.get("sessionId");
}

/**
 * Attach the authenticated Yjs WebSocket collaboration server to an HTTP server.
 * @param {import("node:http").Server} httpServer
 */
export function attachCollaborationServer(httpServer) {
  /** @type {Map<string, CollaborationRoom>} */
  const rooms = new Map();

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 2 * 1024 * 1024, // 2 MiB guard against oversized frames
    handleProtocols: (protocols) => {
      if (protocols.has("livecodex.v1")) return "livecodex.v1";
      return false;
    },
  });

  /**
   * @param {string} sessionId
   */
  function getOrCreateRoom(sessionId) {
    let room = rooms.get(sessionId);
    if (!room || room.destroyed) {
      room = new CollaborationRoom({
        sessionId,
        onEmpty: (id) => {
          if (rooms.get(id) === room) {
            rooms.delete(id);
          }
        },
      });
      rooms.set(sessionId, room);
    }
    return room;
  }

  // Wire instant session lifecycle push notifications (end, expire, problem switch, join)
  registerSessionLifecycleNotifier((event) => {
    const room = rooms.get(event.sessionId);
    if (room && !room.destroyed) {
      room.handleLifecycleEvent(event);
    }
  });

  // Heartbeat loop to clean up dead sockets and prevent zombie awareness cursors
  const heartbeatInterval = setInterval(() => {
    for (const room of rooms.values()) {
      for (const [conn, meta] of room.conns.entries()) {
        if (!meta.isAlive) {
          conn.terminate();
          room.removeConnection(conn);
          continue;
        }
        meta.isAlive = false;
        if (conn.readyState === 1) {
          conn.ping();
        }
      }
    }
  }, 30000);
  heartbeatInterval.unref?.();

  /**
   * Authenticate token and verify MongoDB session membership.
   * @param {import("node:http").IncomingMessage} req
   * @param {URL} url
   */
  async function authenticateUpgrade(req, url) {
    const sessionId = extractSessionId(url);
    if (!sessionId || !mongoose.Types.ObjectId.isValid(sessionId)) {
      return {
        ok: false,
        status: 400,
        closeCode: WS_CLOSE_NOT_FOUND,
        reason: "Invalid session ID",
      };
    }

    const token = extractAuthToken(req, url);
    if (!token) {
      return {
        ok: false,
        status: 401,
        closeCode: WS_CLOSE_UNAUTHORIZED,
        reason: "Missing auth token",
      };
    }

    let clerkId;
    let testClerkUser = null;

    try {
      if (process.env.NODE_ENV === "test" && testWsTokenVerifier) {
        const verified = await testWsTokenVerifier(token);
        clerkId = verified?.clerkId || null;
        testClerkUser = verified?.clerkUser || null;
      } else {
        const payload = await verifyToken(token, {
          secretKey: ENV.CLERK_SECRET_KEY,
        });
        clerkId = payload?.sub || null;
      }
    } catch (err) {
      logger.warn("ws_token_verification_failed", { message: err?.message });
      return { ok: false, status: 401, closeCode: WS_CLOSE_UNAUTHORIZED, reason: "Invalid token" };
    }

    if (!clerkId) {
      return { ok: false, status: 401, closeCode: WS_CLOSE_UNAUTHORIZED, reason: "Unauthorized" };
    }

    const user = await ensureUserSynced(
      clerkId,
      testClerkUser ? { fetchClerkUser: async () => testClerkUser } : undefined
    );
    if (!user) {
      return {
        ok: false,
        status: 401,
        closeCode: WS_CLOSE_UNAUTHORIZED,
        reason: "User not synced",
      };
    }

    const session = await Session.findById(sessionId);
    if (!session) {
      return { ok: false, status: 404, closeCode: WS_CLOSE_NOT_FOUND, reason: "Session not found" };
    }

    const role = getUserSessionRole(session, user._id);
    if (role === "none") {
      return {
        ok: false,
        status: 403,
        closeCode: WS_CLOSE_FORBIDDEN,
        reason: "Not a member of this session",
      };
    }

    return {
      ok: true,
      sessionId: session._id.toString(),
      member: {
        userId: user._id.toString(),
        clerkId: user.clerkId,
        name: user.name,
        role,
      },
    };
  }

  /**
   * @param {import("node:stream").Duplex} socket
   * @param {number} statusCode
   * @param {string} reason
   */
  function rejectUpgrade(socket, statusCode, reason) {
    const statusText =
      statusCode === 401
        ? "Unauthorized"
        : statusCode === 403
          ? "Forbidden"
          : statusCode === 404
            ? "Not Found"
            : "Bad Request";
    socket.write(`HTTP/1.1 ${statusCode} ${statusText}\r\nConnection: close\r\n\r\n${reason}`);
    socket.destroy();
  }

  httpServer.on("upgrade", async (req, socket, head) => {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (!url.pathname.startsWith("/ws/collaboration")) {
      return;
    }

    if (!isOriginAllowed(req.headers.origin)) {
      logger.warn("ws_origin_rejected", { origin: req.headers.origin });
      rejectUpgrade(socket, 403, "Origin not allowed");
      return;
    }

    try {
      const authResult = await authenticateUpgrade(req, url);
      if (!authResult.ok || !authResult.sessionId || !authResult.member) {
        rejectUpgrade(socket, authResult.status || 401, authResult.reason || "Unauthorized");
        return;
      }

      const { sessionId, member } = authResult;
      const room = getOrCreateRoom(sessionId);
      await room.ensureLoaded();

      wss.handleUpgrade(req, socket, head, (ws) => {
        room.addConnection(ws, member);

        ws.on("pong", () => {
          const meta = room.conns.get(ws);
          if (meta) meta.isAlive = true;
        });

        ws.on("message", (data) => {
          const buf =
            data instanceof Uint8Array
              ? data
              : Array.isArray(data)
                ? Buffer.concat(data)
                : new Uint8Array(/** @type {ArrayBuffer} */ (data));
          room.handleMessage(ws, buf);
        });

        ws.on("close", () => {
          room.removeConnection(ws);
        });

        ws.on("error", (err) => {
          logger.debug("ws_client_error", { sessionId, message: err.message });
          room.removeConnection(ws);
        });
      });
    } catch (error) {
      logger.error("ws_upgrade_error", { err: error });
      rejectUpgrade(socket, 500, "Collaboration server error");
    }
  });

  async function shutdown() {
    clearInterval(heartbeatInterval);
    const flushes = [];
    for (const room of rooms.values()) {
      flushes.push(
        room.persistNow().catch((err) => {
          logger.error("collab_shutdown_persist_failed", { sessionId: room.sessionId, err });
        })
      );
      for (const conn of room.conns.keys()) {
        try {
          conn.close(1001, "Server shutting down");
        } catch {
          // ignore close errors on shutdown
        }
      }
      room.destroy();
    }
    await Promise.allSettled(flushes);
    rooms.clear();
    await /** @type {Promise<void>} */ (new Promise((resolve) => wss.close(() => resolve())));
  }

  return {
    wss,
    rooms,
    shutdown,
  };
}
