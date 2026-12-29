import axios from "axios";

const DEFAULT_API_URL = "http://localhost:3000/api";
const apiBaseUrl = (import.meta.env.VITE_API_URL || DEFAULT_API_URL).replace(/\/$/, "");

const axiosInstance = axios.create({
  baseURL: apiBaseUrl,
  withCredentials: true,
  timeout: 20000,
});

/**
 * Derive the WebSocket collaboration base URL from VITE_WS_URL or VITE_API_URL.
 * @returns {string}
 */
export function getCollaborationWsBaseUrl() {
  const explicit = import.meta.env.VITE_WS_URL;
  if (explicit && String(explicit).trim()) {
    return String(explicit).trim().replace(/\/$/, "");
  }

  const originBase = apiBaseUrl.replace(/\/api$/, "");
  const wsOrigin = originBase.replace(/^https:\/\//i, "wss://").replace(/^http:\/\//i, "ws://");

  return `${wsOrigin}/ws/collaboration`;
}

/**
 * Extract a clear, user-facing error message from an Axios or generic error.
 * @param {any} error
 * @param {string} [fallback]
 * @returns {string}
 */
export function getApiErrorMessage(error, fallback = "Something went wrong. Please try again.") {
  if (error?.name === "CanceledError" || error?.code === "ERR_CANCELED") {
    return "Request canceled.";
  }
  if (error?.code === "ECONNABORTED") {
    return "Request timed out. Please check your connection and try again.";
  }
  if (!error?.response && error?.message === "Network Error") {
    return "Unable to reach the server. Please check your internet connection.";
  }
  return (
    error?.response?.data?.error?.message ||
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}

export default axiosInstance;
