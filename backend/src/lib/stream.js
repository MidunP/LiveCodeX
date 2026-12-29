import { StreamChat } from "stream-chat";
import { StreamClient } from "@stream-io/node-sdk";
import { ENV } from "../config/env.js";
import { logger } from "../utils/logger.js";
import { ServiceUnavailableError } from "../utils/errors.js";

/** @type {StreamChat | null} */
let _chatClient = null;
/** @type {StreamClient | null} */
let _streamClient = null;

export function isStreamConfigured() {
  return Boolean(ENV.STREAM_API_KEY && ENV.STREAM_API_SECRET);
}

/**
 * Lazily initialize and return StreamChat server client.
 * @returns {StreamChat | null}
 */
export function getChatClient() {
  if (!isStreamConfigured()) return null;
  if (!_chatClient) {
    _chatClient = StreamChat.getInstance(ENV.STREAM_API_KEY, ENV.STREAM_API_SECRET);
  }
  return _chatClient;
}

/**
 * Lazily initialize and return Stream Video server client.
 * @returns {StreamClient | null}
 */
export function getStreamClient() {
  if (!isStreamConfigured()) return null;
  if (!_streamClient) {
    _streamClient = new StreamClient(ENV.STREAM_API_KEY, ENV.STREAM_API_SECRET);
  }
  return _streamClient;
}

// Backwards-compatible getters for existing imports
export const chatClient = isStreamConfigured() ? getChatClient() : null;
export const streamClient = isStreamConfigured() ? getStreamClient() : null;

/**
 * Retry an async operation with exponential backoff for transient external errors.
 * @template T
 * @param {() => Promise<T>} fn
 * @param {{ retries?: number, baseDelayMs?: number, label?: string }} [options]
 * @returns {Promise<T>}
 */
async function withRetry(fn, { retries = 2, baseDelayMs = 250, label = "stream_op" } = {}) {
  let lastError;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        const delay = baseDelayMs * 2 ** attempt;
        logger.warn("stream_retry", { label, attempt: attempt + 1, delayMs: delay });
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
  throw lastError;
}

/**
 * Upsert a user into Stream Chat/Video safely.
 * @param {{ id: string, name: string, image?: string }} userData
 */
export const upsertStreamUser = async (userData) => {
  const client = getChatClient();
  if (!client) {
    logger.warn("stream_not_configured_skip_upsert", { userId: userData.id });
    return false;
  }

  try {
    await withRetry(() => client.upsertUser(userData), { label: "upsertStreamUser" });
    logger.info("stream_user_upserted", { userId: userData.id });
    return true;
  } catch (error) {
    logger.error("stream_user_upsert_failed", { userId: userData.id, err: error });
    return false;
  }
};

/**
 * Delete a user from Stream safely.
 * @param {string} userId
 */
export const deleteStreamUser = async (userId) => {
  const client = getChatClient();
  if (!client) return false;

  try {
    await withRetry(() => client.deleteUser(userId), { label: "deleteStreamUser" });
    logger.info("stream_user_deleted", { userId });
    return true;
  } catch (error) {
    logger.error("stream_user_delete_failed", { userId, err: error });
    return false;
  }
};

/**
 * Provision Stream video call and chat channel with compensating rollback on partial failure.
 * @param {{ callId: string, clerkId: string, problem: string, difficulty: string, sessionId: string }} params
 */
export async function provisionStreamResources({
  callId,
  clerkId,
  problem,
  difficulty,
  sessionId,
}) {
  const video = getStreamClient();
  const chat = getChatClient();

  if (!video || !chat) {
    throw new ServiceUnavailableError(
      "Video and chat service is not configured on this server.",
      "STREAM_NOT_CONFIGURED"
    );
  }

  let videoCreated = false;
  try {
    await withRetry(
      () =>
        video.video.call("default", callId).getOrCreate({
          data: {
            created_by_id: clerkId,
            custom: { problem, difficulty, sessionId },
          },
        }),
      { label: "stream_create_call" }
    );
    videoCreated = true;

    await withRetry(
      () =>
        chat
          .channel(
            "messaging",
            callId,
            /** @type {any} */ ({
              name: `${problem} Session`,
              created_by_id: clerkId,
              members: [clerkId],
            })
          )
          .create(),
      { label: "stream_create_channel" }
    );
  } catch (error) {
    if (videoCreated) {
      try {
        await video.video.call("default", callId).delete({ hard: true });
        logger.info("stream_compensated_call_deleted", { callId, sessionId });
      } catch (cleanupErr) {
        logger.error("stream_compensation_failed", { callId, err: cleanupErr });
      }
    }
    throw error;
  }
}

/**
 * Add a participant to a Stream chat channel idempotently.
 * @param {string} callId
 * @param {string} clerkId
 */
export async function addStreamChannelMember(callId, clerkId) {
  const chat = getChatClient();
  if (!chat || !callId) return;

  await withRetry(
    async () => {
      const channel = chat.channel("messaging", callId);
      await channel.addMembers([clerkId]);
    },
    { label: "stream_add_member" }
  );
}

/**
 * Clean up Stream video call and chat channel safely (non-fatal if already deleted).
 * @param {string} callId
 */
export async function cleanupStreamResources(callId) {
  if (!callId) return;
  const video = getStreamClient();
  const chat = getChatClient();

  if (video) {
    try {
      await video.video.call("default", callId).delete({ hard: true });
    } catch (err) {
      logger.warn("stream_call_cleanup_warning", { callId, message: err?.message });
    }
  }

  if (chat) {
    try {
      await chat.channel("messaging", callId).delete();
    } catch (err) {
      logger.warn("stream_channel_cleanup_warning", { callId, message: err?.message });
    }
  }
}

/**
 * Create a Stream user token with an explicit expiration window (4 hours).
 * @param {string} clerkId
 */
export function createStreamUserToken(clerkId) {
  const chat = getChatClient();
  if (!chat) {
    throw new ServiceUnavailableError(
      "Video and chat service is not configured on this server.",
      "STREAM_NOT_CONFIGURED"
    );
  }
  const exp = Math.floor(Date.now() / 1000) + 4 * 60 * 60;
  const iat = Math.floor(Date.now() / 1000) - 60;
  return {
    token: chat.createToken(clerkId, exp, iat),
    expiresAt: new Date(exp * 1000).toISOString(),
  };
}
