import axiosInstance from "../lib/axios";

export const sessionApi = {
  createSession: async (data) => {
    const idempotencyKey =
      data.idempotencyKey ||
      (typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : undefined);
    const response = await axiosInstance.post("/sessions", data, {
      headers: idempotencyKey ? { "X-Idempotency-Key": idempotencyKey } : undefined,
    });
    return response.data;
  },

  getActiveSessions: async (params = {}) => {
    const response = await axiosInstance.get("/sessions/active", { params });
    return response.data;
  },

  getMyRecentSessions: async (params = {}) => {
    const response = await axiosInstance.get("/sessions/my-recent", { params });
    return response.data;
  },

  getSessionById: async (id) => {
    const response = await axiosInstance.get(`/sessions/${id}`);
    return response.data;
  },

  getSessionSummary: async (id) => {
    const response = await axiosInstance.get(`/sessions/${id}/summary`);
    return response.data;
  },

  joinSession: async (id, inviteCode) => {
    const response = await axiosInstance.post(
      `/sessions/${id}/join`,
      inviteCode ? { inviteCode } : {}
    );
    return response.data;
  },

  joinSessionByCode: async (inviteCode) => {
    const response = await axiosInstance.post("/sessions/join-by-code", { inviteCode });
    return response.data;
  },

  endSession: async (id) => {
    const response = await axiosInstance.post(`/sessions/${id}/end`);
    return response.data;
  },

  switchProblem: async (id, problemId) => {
    const response = await axiosInstance.patch(`/sessions/${id}/problem`, { problemId });
    return response.data;
  },

  getInterviewerNotes: async (id) => {
    const response = await axiosInstance.get(`/sessions/${id}/notes`);
    return response.data;
  },

  updateInterviewerNotes: async (id, payload) => {
    const response = await axiosInstance.patch(`/sessions/${id}/notes`, payload);
    return response.data;
  },

  updateSharedNotes: async (id, sharedNotes) => {
    const response = await axiosInstance.patch(`/sessions/${id}/shared-notes`, { sharedNotes });
    return response.data;
  },

  getStreamToken: async (sessionId) => {
    const response = await axiosInstance.get("/chat/token", {
      params: sessionId ? { sessionId } : undefined,
    });
    return response.data;
  },
};
