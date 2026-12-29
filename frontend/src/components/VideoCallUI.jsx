import { useEffect, useState } from "react";
import {
  CallControls,
  CallingState,
  SpeakerLayout,
  useCallStateHooks,
} from "@stream-io/video-react-sdk";
import {
  AlertTriangleIcon,
  Loader2Icon,
  MessageSquareIcon,
  MicIcon,
  MicOffIcon,
  RefreshCwIcon,
  UsersIcon,
  WifiIcon,
  XIcon,
} from "lucide-react";
import { useNavigate } from "react-router";
import { Channel, Chat, MessageInput, MessageList, Thread, Window } from "stream-chat-react";

import "@stream-io/video-react-sdk/dist/css/styles.css";
import "stream-chat-react/dist/css/v2/index.css";

function VideoCallUI({
  chatClient,
  channel,
  mediaPermissions = { camera: "prompt", microphone: "prompt" },
  unreadCount = 0,
  onChatOpenChange,
  onReconnect,
}) {
  const navigate = useNavigate();
  const { useCallCallingState, useParticipantCount, useParticipants } = useCallStateHooks();
  const callingState = useCallCallingState();
  const participantCount = useParticipantCount();
  const participants = useParticipants();
  const [isChatOpen, setIsChatOpen] = useState(false);

  useEffect(() => {
    onChatOpenChange?.(isChatOpen);
  }, [isChatOpen, onChatOpenChange]);

  const hasDeniedPermission =
    mediaPermissions?.camera === "denied" || mediaPermissions?.microphone === "denied";

  const connectionLabel =
    callingState === CallingState.JOINED
      ? "Connected"
      : callingState === CallingState.RECONNECTING
        ? "Reconnecting..."
        : callingState === CallingState.JOINING
          ? "Joining..."
          : "Offline";

  if (callingState === CallingState.JOINING) {
    return (
      <div className="h-full flex items-center justify-center bg-base-100 rounded-xl border border-base-300 shadow">
        <div className="text-center space-y-3">
          <Loader2Icon className="size-10 mx-auto animate-spin text-primary" />
          <p className="text-sm font-medium text-base-content/75">Joining video call...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex gap-3 relative str-video min-h-0 overflow-hidden">
      {/* Main Video Column */}
      <div className="flex-1 flex flex-col gap-3 min-w-0 min-h-0">
        {/* Participants count header & Chat toggle */}
        <div className="flex items-center justify-between gap-2 bg-base-100 p-3 rounded-xl shadow border border-base-300">
          <div className="flex items-center gap-3 text-sm">
            <div className="flex items-center gap-2">
              <UsersIcon className="size-4 text-primary" />
              <span className="font-semibold">
                {participantCount} {participantCount === 1 ? "participant" : "participants"}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs text-base-content/65">
              <WifiIcon
                className={`size-3.5 ${
                  callingState === CallingState.JOINED ? "text-success" : "text-warning"
                }`}
              />
              {connectionLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {callingState !== CallingState.JOINED && onReconnect && (
              <button
                type="button"
                onClick={onReconnect}
                className="btn btn-sm btn-outline gap-1.5"
              >
                <RefreshCwIcon className="size-3.5" />
                Reconnect
              </button>
            )}

            {chatClient && channel && (
              <button
                type="button"
                onClick={() => setIsChatOpen((prev) => !prev)}
                aria-label={isChatOpen ? "Hide session chat" : "Show session chat"}
                title={isChatOpen ? "Hide chat" : "Show chat"}
                className={`btn btn-sm gap-2 ${isChatOpen ? "btn-primary" : "btn-ghost"}`}
              >
                <MessageSquareIcon className="size-4" />
                Chat
                {!isChatOpen && unreadCount > 0 && (
                  <span
                    data-testid="unread-chat-badge"
                    className="badge badge-error badge-xs font-bold"
                  >
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Live Participant Audio Status Chips */}
        {Array.isArray(participants) && participants.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-1">
            {participants.map((p) => {
              const hasAudio = Boolean(p.publishedTracks?.includes?.(1) || p.audioStream);
              return (
                <span
                  key={p.sessionId || p.userId}
                  className="badge badge-sm bg-base-100 border-base-300 gap-1.5 py-2.5"
                >
                  {hasAudio ? (
                    <MicIcon className="size-3 text-success" />
                  ) : (
                    <MicOffIcon className="size-3 text-base-content/50" />
                  )}
                  <span className="max-w-[120px] truncate">{p.name || p.userId}</span>
                  {p.isLocalParticipant && <span className="opacity-60">(You)</span>}
                </span>
              );
            })}
          </div>
        )}

        {/* Non-blocking camera/microphone permission notice */}
        {hasDeniedPermission && (
          <div role="status" className="alert alert-warning text-xs py-2.5 px-3 shadow-sm">
            <AlertTriangleIcon className="size-4 shrink-0" />
            <span>
              Camera or microphone permission is blocked in your browser. You can still hear the
              call and use the collaborative editor. Enable permissions in your browser site
              settings to broadcast audio/video.
            </span>
          </div>
        )}

        {/* Speaker Video Layout */}
        <div className="flex-1 bg-base-300 rounded-xl overflow-hidden relative border border-base-300 min-h-[180px]">
          <SpeakerLayout />
        </div>

        {/* Call Controls Bar */}
        <div className="bg-base-100 p-3 rounded-xl shadow border border-base-300 flex justify-center">
          <CallControls onLeave={() => navigate("/dashboard")} />
        </div>
      </div>

      {/* Original Slide-Out Chat Drawer (side-by-side on xl, overlay on narrower panels) */}
      {chatClient && channel && (
        <div
          className={`flex flex-col rounded-xl shadow-xl overflow-hidden bg-base-100 border border-base-300 transition-all duration-300 ease-in-out ${
            isChatOpen
              ? "absolute inset-0 z-20 xl:static xl:inset-auto xl:z-auto xl:w-80 opacity-100"
              : "w-0 opacity-0 pointer-events-none border-0"
          }`}
        >
          {isChatOpen && (
            <>
              <div className="bg-base-200 px-4 py-3 border-b border-base-300 flex items-center justify-between">
                <h3 className="font-semibold text-sm text-base-content">Session Chat</h3>
                <button
                  type="button"
                  onClick={() => setIsChatOpen(false)}
                  aria-label="Close chat"
                  title="Close chat"
                  className="btn btn-ghost btn-xs btn-circle"
                >
                  <XIcon className="size-4" />
                </button>
              </div>
              <div className="flex-1 overflow-hidden stream-chat-dark min-h-0">
                <Chat client={chatClient} theme="str-chat__theme-dark">
                  <Channel channel={channel}>
                    <Window>
                      <MessageList />
                      <MessageInput />
                    </Window>
                    <Thread />
                  </Channel>
                </Chat>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default VideoCallUI;
