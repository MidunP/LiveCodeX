import { useCallback, useEffect, useRef, useState } from "react";
import { StreamChat } from "stream-chat";
import { initializeStreamClient, disconnectStreamClient } from "../lib/stream";
import { sessionApi } from "../api/sessions";
import { getApiErrorMessage } from "../lib/axios";

/**
 * Inspect browser camera/microphone permission states without triggering a prompt.
 */
async function queryMediaPermissions() {
  const result = { camera: "prompt", microphone: "prompt" };
  if (typeof navigator === "undefined" || !navigator.permissions?.query) {
    return result;
  }

  try {
    const cam = await navigator.permissions.query(
      /** @type {PermissionDescriptor} */ ({ name: "camera" })
    );
    result.camera = cam.state;
  } catch {
    // Some browsers do not support querying camera permission
  }

  try {
    const mic = await navigator.permissions.query(
      /** @type {PermissionDescriptor} */ ({ name: "microphone" })
    );
    result.microphone = mic.state;
  } catch {
    // Some browsers do not support querying microphone permission
  }

  return result;
}

/**
 * Stable, StrictMode-safe Stream Video + Stream Chat lifecycle hook.
 *
 * Key reliability guarantees:
 * - Depends ONLY on stable primitive values (callId, sessionId, sessionStatus, canJoinCall)
 *   — NEVER on the full `session` object reference.
 * - Cancellation flag prevents stale async resolutions after unmount or StrictMode double-invoke.
 * - Uses tokenProvider for automatic token refresh on expiry.
 * - Disables camera/mic cleanly if permissions are denied so the collaborative editor is NEVER blocked.
 * - Tracks unread chat messages and provides a manual reconnect trigger.
 *
 * @param {any} session
 * @param {boolean} loadingSession
 * @param {boolean} isHost
 * @param {boolean} isParticipant
 */
function useStreamClient(session, loadingSession, isHost, isParticipant) {
  const [streamClient, setStreamClient] = useState(null);
  const [call, setCall] = useState(null);
  const [chatClient, setChatClient] = useState(null);
  const [channel, setChannel] = useState(null);
  const [isInitializingCall, setIsInitializingCall] = useState(true);
  const [connectionState, setConnectionState] = useState("idle"); // idle | connecting | connected | error | ended
  const [errorMessage, setErrorMessage] = useState(null);
  const [mediaPermissions, setMediaPermissions] = useState({
    camera: "prompt",
    microphone: "prompt",
  });
  const [unreadCount, setUnreadCount] = useState(0);
  const [retryNonce, setRetryNonce] = useState(0);

  // Extract stable primitives so React Query refetches never tear down active calls!
  const sessionId = session?._id || null;
  const callId = session?.callId || null;
  const sessionStatus = session?.status || null;
  const canJoinCall = Boolean(isHost || isParticipant);
  const isChatOpenRef = useRef(false);

  const setChatOpenFlag = useCallback((open) => {
    isChatOpenRef.current = Boolean(open);
    if (open) setUnreadCount(0);
  }, []);

  const clearUnread = useCallback(() => {
    setUnreadCount(0);
  }, []);

  const reconnect = useCallback(() => {
    setErrorMessage(null);
    setRetryNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (loadingSession) return undefined;

    if (!callId || sessionStatus === "completed" || sessionStatus === "expired") {
      setIsInitializingCall(false);
      setConnectionState(
        sessionStatus === "completed" || sessionStatus === "expired" ? "ended" : "idle"
      );
      return undefined;
    }

    if (!canJoinCall) {
      // Waiting for atomic join mutation to complete before initializing media
      setIsInitializingCall(true);
      setConnectionState("connecting");
      return undefined;
    }

    const apiKey = import.meta.env.VITE_STREAM_API_KEY;
    if (!apiKey) {
      setIsInitializingCall(false);
      setConnectionState("error");
      setErrorMessage("Video & chat are unavailable: VITE_STREAM_API_KEY is not configured.");
      return undefined;
    }

    let cancelled = false;
    /** @type {any} */
    let videoCall = null;
    /** @type {any} */
    let chatClientInstance = null;
    /** @type {any} */
    let chatChannel = null;
    /** @type {(() => void) | null} */
    let removeMessageListener = null;

    const initCall = async () => {
      setIsInitializingCall(true);
      setConnectionState("connecting");
      setErrorMessage(null);

      try {
        const perms = await queryMediaPermissions();
        if (!cancelled) {
          setMediaPermissions(perms);
        }

        const { token, userId, userName, userImage } = await sessionApi.getStreamToken(sessionId);
        if (cancelled) return;

        const userObj = {
          id: userId,
          name: userName,
          image: userImage,
        };

        const tokenProvider = async () => {
          const fresh = await sessionApi.getStreamToken(sessionId);
          return fresh.token;
        };

        const client = await initializeStreamClient(userObj, token, tokenProvider);
        if (cancelled) {
          await disconnectStreamClient();
          return;
        }
        setStreamClient(client);

        videoCall = client.call("default", callId);

        // If camera or microphone is explicitly denied, disable tracks before join so join never fails
        if (perms.camera === "denied") {
          try {
            await videoCall.camera.disable();
          } catch {
            // ignore pre-join camera disable errors
          }
        }
        if (perms.microphone === "denied") {
          try {
            await videoCall.microphone.disable();
          } catch {
            // ignore pre-join mic disable errors
          }
        }

        await videoCall.join({ create: true });
        if (cancelled) {
          await videoCall.leave().catch(() => {});
          return;
        }
        setCall(videoCall);

        // Initialize Stream Chat independently so a chat issue never kills video or the code editor
        try {
          chatClientInstance = StreamChat.getInstance(apiKey);
          if (chatClientInstance.userID && chatClientInstance.userID !== userId) {
            await chatClientInstance.disconnectUser();
          }
          if (!chatClientInstance.userID) {
            await chatClientInstance.connectUser(userObj, tokenProvider);
          }

          if (cancelled) {
            await chatClientInstance.disconnectUser().catch(() => {});
            return;
          }
          setChatClient(chatClientInstance);

          chatChannel = chatClientInstance.channel("messaging", callId);
          await chatChannel.watch();

          if (cancelled) return;
          setChannel(chatChannel);

          const onNewMessage = (event) => {
            if (!isChatOpenRef.current && event?.user?.id !== userId) {
              setUnreadCount((prev) => prev + 1);
            }
          };
          chatChannel.on("message.new", onNewMessage);
          removeMessageListener = () => {
            chatChannel?.off("message.new", onNewMessage);
          };
        } catch (chatErr) {
          console.error("Stream chat initialization warning:", chatErr);
        }

        if (!cancelled) {
          setConnectionState("connected");
        }
      } catch (error) {
        if (cancelled) return;
        console.error("Stream initialization error:", error);
        const msg = getApiErrorMessage(
          error,
          "Unable to connect to the video call. You can still use the collaborative editor."
        );
        setErrorMessage(msg);
        setConnectionState("error");
      } finally {
        if (!cancelled) {
          setIsInitializingCall(false);
        }
      }
    };

    initCall();

    return () => {
      cancelled = true;
      removeMessageListener?.();
      setCall(null);
      setChannel(null);
      setChatClient(null);
      setStreamClient(null);

      (async () => {
        try {
          if (videoCall) {
            await videoCall.leave().catch(() => {});
          }
          if (chatClientInstance?.userID) {
            await chatClientInstance.disconnectUser().catch(() => {});
          }
          await disconnectStreamClient();
        } catch (cleanupErr) {
          console.error("Stream cleanup error:", cleanupErr);
        }
      })();
    };
  }, [callId, sessionId, sessionStatus, loadingSession, canJoinCall, retryNonce]);

  return {
    streamClient,
    call,
    chatClient,
    channel,
    isInitializingCall,
    connectionState,
    errorMessage,
    mediaPermissions,
    unreadCount,
    clearUnread,
    setChatOpenFlag,
    reconnect,
  };
}

export default useStreamClient;
