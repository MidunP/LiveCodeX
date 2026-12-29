import axiosInstance from "../lib/axios";

export const executionApi = {
  getLanguages: async () => {
    const response = await axiosInstance.get("/execution/languages");
    return response.data;
  },

  runCode: async (payload, signal) => {
    const response = await axiosInstance.post("/execution/run", payload, { signal });
    return response.data;
  },

  submitSolution: async (payload, signal) => {
    const response = await axiosInstance.post("/execution/submit", payload, { signal });
    return response.data;
  },
};

export const problemsApi = {
  listProblems: async (params = {}) => {
    const response = await axiosInstance.get("/problems", { params });
    return response.data;
  },

  getProblemById: async (id) => {
    const response = await axiosInstance.get(`/problems/${id}`);
    return response.data;
  },

  getSubmissions: async (params = {}) => {
    const response = await axiosInstance.get("/submissions", { params });
    return response.data;
  },

  getSubmissionStats: async () => {
    const response = await axiosInstance.get("/submissions/stats");
    return response.data;
  },
};

export const userApi = {
  getMe: async () => {
    const response = await axiosInstance.get("/users/me");
    return response.data;
  },

  toggleBookmark: async (problemId) => {
    const response = await axiosInstance.post(`/users/bookmarks/${problemId}`);
    return response.data;
  },

  updatePreferences: async (preferences) => {
    const response = await axiosInstance.patch("/users/preferences", preferences);
    return response.data;
  },
};
