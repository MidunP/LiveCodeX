import { StreamVideoClient } from "@stream-io/video-react-sdk";

const apiKey = import.meta.env.VITE_STREAM_API_KEY;

/** @type {StreamVideoClient | null} */
let activeClient = null;
/** @type {string | null} */
let activeUserId = null;
/** @type {Promise<StreamVideoClient> | null} */
let initPromise = null;

/**
 * Create or reuse a scoped StreamVideoClient with automatic token refresh via tokenProvider.
 * Prevents duplicate client instances under React StrictMode or rapid re-renders.
 * @param {{ id: string, name?: string, image?: string }} user
 * @param {string} initialToken
 * @param {() => Promise<string>} [tokenProvider]
 */
export async function initializeStreamClient(user, initialToken, tokenProvider) {
  if (!apiKey) {
    throw new Error("Stream API key (VITE_STREAM_API_KEY) is not configured.");
  }

  if (activeClient && activeUserId === user.id) {
    return activeClient;
  }

  if (initPromise) {
    await initPromise.catch(() => {});
    if (activeClient && activeUserId === user.id) {
      return activeClient;
    }
  }

  if (activeClient) {
    await disconnectStreamClient();
  }

  initPromise = (async () => {
    const client = new StreamVideoClient({
      apiKey,
      user,
      token: initialToken,
      ...(tokenProvider ? { tokenProvider } : {}),
    });
    activeClient = client;
    activeUserId = user.id;
    return client;
  })();

  try {
    return await initPromise;
  } finally {
    initPromise = null;
  }
}

export async function disconnectStreamClient() {
  const client = activeClient;
  activeClient = null;
  activeUserId = null;

  if (client) {
    try {
      await client.disconnectUser();
    } catch (error) {
      console.error("Error disconnecting Stream video client:", error);
    }
  }
}

export function getActiveStreamClient() {
  return activeClient;
}
