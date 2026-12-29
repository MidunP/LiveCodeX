import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { sessionApi } from "../api/sessions";
import { getApiErrorMessage } from "../lib/axios";

export const useCreateSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["createSession"],
    mutationFn: sessionApi.createSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activeSessions"] });
      toast.success("Interview session created");
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Failed to create session")),
  });
};

export const useActiveSessions = (params = {}) => {
  return useQuery({
    queryKey: ["activeSessions", params],
    queryFn: () => sessionApi.getActiveSessions(params),
    staleTime: 10_000,
    refetchInterval: 20_000,
  });
};

export const useMyRecentSessions = (params = {}) => {
  return useQuery({
    queryKey: ["myRecentSessions", params],
    queryFn: () => sessionApi.getMyRecentSessions(params),
    staleTime: 15_000,
  });
};

/**
 * Fetch session details. Real-time lifecycle updates arrive over the collaboration WebSocket,
 * so polling is reduced to a conservative 30s recovery fallback (or disabled once completed).
 */
export const useSessionById = (id) => {
  return useQuery({
    queryKey: ["session", id],
    queryFn: () => sessionApi.getSessionById(id),
    enabled: Boolean(id),
    retry: (failureCount, /** @type {any} */ error) => {
      const status = error?.response?.status;
      if (status === 400 || status === 403 || status === 404) return false;
      return failureCount < 2;
    },
    refetchInterval: (query) => {
      const status = query.state.data?.session?.status;
      if (status === "completed" || status === "expired" || status === "failed") return false;
      return 30_000;
    },
  });
};

export const useSessionSummary = (id) => {
  return useQuery({
    queryKey: ["sessionSummary", id],
    queryFn: () => sessionApi.getSessionSummary(id),
    enabled: Boolean(id),
    staleTime: 30_000,
  });
};

export const useJoinSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["joinSession"],
    mutationFn: (/** @type {string | { id: string, inviteCode?: string }} */ arg) => {
      if (typeof arg === "string") return sessionApi.joinSession(arg);
      return sessionApi.joinSession(arg.id, arg.inviteCode);
    },
    onSuccess: (data, /** @type {string | { id: string, inviteCode?: string }} */ arg) => {
      const sessionId = typeof arg === "string" ? arg : arg.id;
      queryClient.invalidateQueries({ queryKey: ["session", sessionId] });
      queryClient.invalidateQueries({ queryKey: ["activeSessions"] });
      if (!data?.alreadyMember) {
        toast.success("Joined session");
      }
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Failed to join session")),
  });
};

export const useJoinSessionByCode = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["joinSessionByCode"],
    mutationFn: (inviteCode) => sessionApi.joinSessionByCode(inviteCode),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["activeSessions"] });
      toast.success("Joined session via invite code");
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Invalid or expired invite code")),
  });
};

export const useEndSession = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["endSession"],
    mutationFn: sessionApi.endSession,
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["session", id] });
      queryClient.invalidateQueries({ queryKey: ["activeSessions"] });
      queryClient.invalidateQueries({ queryKey: ["myRecentSessions"] });
      toast.success("Session ended");
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Failed to end session")),
  });
};

export const useSwitchSessionProblem = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["switchSessionProblem"],
    mutationFn: (/** @type {{ id: string, problemId: string }} */ { id, problemId }) =>
      sessionApi.switchProblem(id, problemId),
    onSuccess: (_data, /** @type {{ id: string, problemId: string }} */ { id }) => {
      queryClient.invalidateQueries({ queryKey: ["session", id] });
      toast.success("Problem updated for all participants");
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Failed to switch problem")),
  });
};

export const useInterviewerNotes = (id, enabled = false) => {
  return useQuery({
    queryKey: ["interviewerNotes", id],
    queryFn: () => sessionApi.getInterviewerNotes(id),
    enabled: Boolean(id && enabled),
    staleTime: 30_000,
  });
};

export const useSaveInterviewerNotes = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["saveInterviewerNotes"],
    mutationFn: (
      /** @type {{ id: string, notes: string, rating?: any }} */ { id, notes, rating }
    ) => sessionApi.updateInterviewerNotes(id, { notes, rating }),
    onSuccess: (_data, /** @type {{ id: string, notes: string, rating?: any }} */ { id }) => {
      queryClient.invalidateQueries({ queryKey: ["interviewerNotes", id] });
    },
    onError: (error) => toast.error(getApiErrorMessage(error, "Failed to save private notes")),
  });
};
