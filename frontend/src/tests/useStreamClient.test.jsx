import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";

const mockJoin = vi.fn().mockResolvedValue(undefined);
const mockLeave = vi.fn().mockResolvedValue(undefined);
const mockCamDisable = vi.fn().mockResolvedValue(undefined);
const mockMicDisable = vi.fn().mockResolvedValue(undefined);
const mockCall = vi.fn(() => ({
  join: mockJoin,
  leave: mockLeave,
  camera: { disable: mockCamDisable },
  microphone: { disable: mockMicDisable },
}));

const mockInitStreamClient = vi.fn().mockResolvedValue({ call: mockCall });
const mockDisconnectStreamClient = vi.fn().mockResolvedValue(undefined);

const mockWatch = vi.fn().mockResolvedValue(undefined);
const mockOn = vi.fn();
const mockOff = vi.fn();
const mockChatChannel = vi.fn(() => ({
  watch: mockWatch,
  on: mockOn,
  off: mockOff,
}));
const mockConnectUser = vi.fn().mockResolvedValue(undefined);
const mockDisconnectChatUser = vi.fn().mockResolvedValue(undefined);

const mockGetStreamToken = vi.fn().mockResolvedValue({
  token: "stream_token_1",
  userId: "clerk_user_1",
  userName: "Alice",
  userImage: "",
});

vi.mock("../lib/stream", () => ({
  initializeStreamClient: (...args) => mockInitStreamClient(...args),
  disconnectStreamClient: (...args) => mockDisconnectStreamClient(...args),
}));

vi.mock("../api/sessions", () => ({
  sessionApi: {
    getStreamToken: (...args) => mockGetStreamToken(...args),
  },
}));

vi.mock("stream-chat", () => ({
  StreamChat: {
    getInstance: () => ({
      userID: null,
      connectUser: mockConnectUser,
      disconnectUser: mockDisconnectChatUser,
      channel: mockChatChannel,
    }),
  },
}));

import useStreamClient from "../hooks/useStreamClient";

describe("Phase 5: useStreamClient lifecycle reliability", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("VITE_STREAM_API_KEY", "test_stream_key");
  });

  it("initializes once and does NOT re-initialize when session object reference changes with same primitives", async () => {
    const initialSession = {
      _id: "sess_1",
      callId: "call_1",
      status: "active",
      problem: "Two Sum",
    };

    const { result, rerender } = renderHook(
      ({ session }) => useStreamClient(session, false, true, false),
      { initialProps: { session: initialSession } }
    );

    await waitFor(() => {
      expect(result.current.isInitializingCall).toBe(false);
    });

    expect(mockInitStreamClient).toHaveBeenCalledTimes(1);
    expect(mockJoin).toHaveBeenCalledTimes(1);

    // Simulate React Query refetch returning a brand-new session object reference with identical IDs
    rerender({
      session: { ...initialSession, updatedAt: new Date().toISOString() },
    });

    await new Promise((r) => setTimeout(r, 50));
    expect(mockInitStreamClient).toHaveBeenCalledTimes(1);
    expect(mockJoin).toHaveBeenCalledTimes(1);
  });

  it("handles camera/microphone permission denial gracefully without blocking call join", async () => {
    Object.defineProperty(navigator, "permissions", {
      configurable: true,
      value: {
        query: vi.fn().mockResolvedValue({ state: "denied" }),
      },
    });

    const session = { _id: "sess_2", callId: "call_2", status: "active" };
    const { result } = renderHook(() => useStreamClient(session, false, true, false));

    await waitFor(() => {
      expect(result.current.connectionState).toBe("connected");
    });

    expect(mockCamDisable).toHaveBeenCalledTimes(1);
    expect(mockMicDisable).toHaveBeenCalledTimes(1);
    expect(result.current.mediaPermissions.camera).toBe("denied");
    expect(result.current.mediaPermissions.microphone).toBe("denied");
  });

  it("cleans up call and disconnects client on unmount and supports manual reconnect", async () => {
    const session = { _id: "sess_3", callId: "call_3", status: "active" };
    const { result, unmount } = renderHook(() => useStreamClient(session, false, true, false));

    await waitFor(() => {
      expect(result.current.connectionState).toBe("connected");
    });

    act(() => {
      result.current.reconnect();
    });

    await waitFor(() => {
      expect(mockInitStreamClient).toHaveBeenCalledTimes(2);
    });

    unmount();
    await waitFor(() => {
      expect(mockLeave).toHaveBeenCalled();
      expect(mockDisconnectStreamClient).toHaveBeenCalled();
    });
  });
});
