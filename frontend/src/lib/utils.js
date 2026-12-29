export const getDifficultyBadgeClass = (difficulty) => {
  switch (difficulty?.toLowerCase()) {
    case "easy":
      return "badge badge-success";
    case "medium":
      return "badge badge-warning";
    case "hard":
      return "badge badge-error";
    default:
      return "badge badge-ghost";
  }
};

export const formatDifficulty = (difficulty) => {
  if (!difficulty) return "Easy";
  return difficulty.charAt(0).toUpperCase() + difficulty.slice(1).toLowerCase();
};

export const getExecutionStatusMeta = (status) => {
  switch (status) {
    case "running":
      return { label: "Running", className: "bg-info/15 text-info border-info/35" };
    case "compiling":
      return {
        label: "Compiling",
        className: "bg-secondary/15 text-secondary border-secondary/35",
      };
    case "accepted":
      return {
        label: "Accepted",
        className: "bg-success/15 text-success border-success/35",
      };
    case "wrong_answer":
      return {
        label: "Wrong Answer",
        className: "bg-error/15 text-error border-error/35",
      };
    case "compilation_error":
      return {
        label: "Compilation Error",
        className: "bg-warning/15 text-warning border-warning/35",
      };
    case "runtime_error":
      return {
        label: "Runtime Error",
        className: "bg-error/15 text-error border-error/35",
      };
    case "time_limit_exceeded":
      return {
        label: "Time Limit Exceeded",
        className: "bg-warning/15 text-warning border-warning/35",
      };
    case "service_unavailable":
      return {
        label: "Service Unavailable",
        className: "bg-base-300 text-base-content/75 border-base-content/25",
      };
    default:
      return { label: "Ready", className: "bg-base-300 text-base-content/70 border-base-300" };
  }
};

export const formatDurationSeconds = (seconds) => {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
};

export const LANGUAGE_EXTENSIONS = {
  javascript: "js",
  python: "py",
  java: "java",
  cpp: "cpp",
  typescript: "ts",
};

/**
 * Trigger a browser file download of the current source code buffer.
 * @param {string} filenameBase
 * @param {string} language
 * @param {string} code
 */
export function downloadSourceCode(filenameBase, language, code) {
  const ext = LANGUAGE_EXTENSIONS[language] || "txt";
  const slug = (filenameBase || "solution")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const blob = new Blob([code || ""], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${slug || "solution"}.${ext}`;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
