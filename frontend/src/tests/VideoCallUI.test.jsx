import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router";

vi.mock("@stream-io/video-react-sdk", () => ({
  CallingState: {
    JOINED: "joined",
    JOINING: "joining",
    RECONNECTING: "reconnecting",
    LEFT: "left",
  },
  SpeakerLayout: () => <div data-testid="speaker-layout">SpeakerLayout</div>,
  CallControls: ({ onLeave }) => (
    <button type="button" onClick={onLeave}>
      Leave Call
    </button>
  ),
  useCallStateHooks: () => ({
    useCallCallingState: () => "reconnecting",
    useParticipantCount: () => 2,
    useParticipants: () => [
      {
        sessionId: "p1",
        userId: "u1",
        name: "Alice Host",
        isLocalParticipant: true,
        publishedTracks: [1],
      },
      {
        sessionId: "p2",
        userId: "u2",
        name: "Bob Candidate",
        isLocalParticipant: false,
        publishedTracks: [],
      },
    ],
  }),
}));

vi.mock("stream-chat-react", () => ({
  Chat: ({ children }) => <div data-testid="stream-chat">{children}</div>,
  Channel: ({ children }) => <div>{children}</div>,
  Window: ({ children }) => <div>{children}</div>,
  MessageList: () => <div>Messages</div>,
  MessageInput: () => <div>Input</div>,
  Thread: () => null,
}));

import VideoCallUI from "../components/VideoCallUI";

describe("VideoCallUI", () => {
  it("shows participant statuses, permission-denied banner, unread chat badge, and reconnect control", () => {
    const onReconnect = vi.fn();
    const onChatOpenChange = vi.fn();

    render(
      <MemoryRouter>
        <VideoCallUI
          chatClient={{ userID: "u1" }}
          channel={{ id: "call_1" }}
          mediaPermissions={{ camera: "denied", microphone: "granted" }}
          unreadCount={3}
          onChatOpenChange={onChatOpenChange}
          onReconnect={onReconnect}
        />
      </MemoryRouter>
    );

    expect(screen.getByText(/2 participants/i)).toBeInTheDocument();
    expect(screen.getByText(/Alice Host/i)).toBeInTheDocument();
    expect(screen.getByText(/Bob Candidate/i)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent(
      /Camera or microphone permission is blocked/i
    );
    expect(screen.getByTestId("unread-chat-badge")).toHaveTextContent("3");

    fireEvent.click(screen.getByRole("button", { name: /Reconnect/i }));
    expect(onReconnect).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: /Show session chat/i }));
    expect(onChatOpenChange).toHaveBeenCalledWith(true);
    expect(screen.getByTestId("stream-chat")).toBeInTheDocument();
  });
});
