import { truncateOutput, LANGUAGE_METADATA } from "./utils.js";
import { logger } from "../../utils/logger.js";

const DEFAULT_JUDGE0_LANG_IDS = {
  javascript: { id: 63, name: "JavaScript (Node.js)" },
  python: { id: 71, name: "Python 3" },
  java: { id: 62, name: "Java (OpenJDK)" },
  cpp: { id: 54, name: "C++ (GCC)" },
  typescript: { id: 74, name: "TypeScript" },
};

function toBase64(str) {
  return Buffer.from(str || "", "utf8").toString("base64");
}

function fromBase64(b64) {
  if (!b64) return "";
  return Buffer.from(String(b64), "base64").toString("utf8");
}

export class Judge0Provider {
  /**
   * @param {{ baseUrl: string, apiKey?: string, apiHost?: string, maxOutputBytes?: number, fetchImpl?: typeof fetch }} config
   */
  constructor({ baseUrl, apiKey = "", apiHost = "", maxOutputBytes = 65536, fetchImpl = fetch }) {
    this.name = "judge0";
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.apiKey = apiKey;
    this.apiHost = apiHost;
    this.maxOutputBytes = maxOutputBytes;
    this.fetchImpl = fetchImpl;
    /** @type {{ data: Record<string, { id: number, version: string }>, expiresAt: number } | null} */
    this.langCache = null;
  }

  _headers() {
    /** @type {Record<string, string>} */
    const headers = { "Content-Type": "application/json" };
    if (this.apiKey) {
      headers["X-RapidAPI-Key"] = this.apiKey;
      headers["X-Auth-Token"] = this.apiKey;
    }
    if (this.apiHost) {
      headers["X-RapidAPI-Host"] = this.apiHost;
    }
    return headers;
  }

  async _resolveLanguages() {
    if (this.langCache && this.langCache.expiresAt > Date.now()) {
      return this.langCache.data;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/languages`, {
        method: "GET",
        headers: this._headers(),
        signal: controller.signal,
      });

      if (!res.ok) throw new Error(`Judge0 /languages returned HTTP ${res.status}`);
      const list = await res.json();

      /** @type {Record<string, { id: number, version: string }>} */
      const resolved = {};
      if (Array.isArray(list)) {
        const findMatch = (regex) => list.find((item) => regex.test(String(item.name || "")));
        const js = findMatch(/^JavaScript\s*\(Node\.js/i);
        const py = findMatch(/^Python\s*\(3\./i);
        const java = findMatch(/^Java\s*\(OpenJDK/i);
        const cpp = findMatch(/^C\+\+\s*\(GCC/i);
        const ts = findMatch(/^TypeScript/i);

        if (js) resolved.javascript = { id: js.id, version: js.name };
        if (py) resolved.python = { id: py.id, version: py.name };
        if (java) resolved.java = { id: java.id, version: java.name };
        if (cpp) resolved.cpp = { id: cpp.id, version: cpp.name };
        if (ts) resolved.typescript = { id: ts.id, version: ts.name };
      }

      if (Object.keys(resolved).length > 0) {
        this.langCache = { data: resolved, expiresAt: Date.now() + 10 * 60 * 1000 };
        return resolved;
      }
    } catch (error) {
      logger.warn("judge0_languages_fallback", { message: error?.message });
    } finally {
      clearTimeout(timer);
    }

    return Object.fromEntries(
      Object.entries(DEFAULT_JUDGE0_LANG_IDS).map(([k, v]) => [k, { id: v.id, version: v.name }])
    );
  }

  async getLanguages() {
    const map = await this._resolveLanguages();
    return ["javascript", "python", "java", "cpp", "typescript"]
      .filter((id) => Boolean(map[id]))
      .map((id) => ({
        ...LANGUAGE_METADATA[id],
        version: map[id].version,
        available: true,
      }));
  }

  /**
   * Execute code via Judge0 CE synchronous Base64 endpoint.
   * @param {{ language: string, code: string, stdin?: string, timeoutMs?: number }} params
   */
  async execute({ language, code, stdin = "", timeoutMs = 10000 }) {
    const languages = await this._resolveLanguages();
    const langEntry = languages[language];
    if (!langEntry) {
      return {
        success: false,
        status: "service_unavailable",
        stdout: "",
        stderr: `Language "${language}" is not supported by the configured Judge0 provider.`,
        compileOutput: "",
        executionTime: null,
        memory: null,
        exitCode: null,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    // Judge0 CE always compiles Java sources as Main.java; normalize non-Main public classes
    const normalizedCode =
      language === "java" && !/\bpublic\s+class\s+Main\b/.test(code)
        ? code.replace(/\bpublic\s+class\s+([A-Za-z_][A-Za-z0-9_]*)\b/, "public class Main")
        : code;

    try {
      const res = await this.fetchImpl(
        `${this.baseUrl}/submissions?base64_encoded=true&wait=true`,
        {
          method: "POST",
          headers: this._headers(),
          body: JSON.stringify({
            language_id: langEntry.id,
            source_code: toBase64(normalizedCode),
            stdin: toBase64(stdin),
            cpu_time_limit: Math.min(Math.ceil(timeoutMs / 1000), 10),
          }),
          signal: controller.signal,
        }
      );

      if (!res.ok) {
        return {
          success: false,
          status: "service_unavailable",
          stdout: "",
          stderr: `Judge0 execution service returned HTTP ${res.status}.`,
          compileOutput: "",
          executionTime: null,
          memory: null,
          exitCode: null,
        };
      }

      const data = await res.json();
      const statusId = data?.status?.id;
      const stdout = truncateOutput(fromBase64(data?.stdout), this.maxOutputBytes);
      const stderr = truncateOutput(fromBase64(data?.stderr), this.maxOutputBytes);
      const compileOutput = truncateOutput(fromBase64(data?.compile_output), this.maxOutputBytes);
      const executionTime =
        data?.time !== null && data?.time !== undefined && Number.isFinite(Number(data.time))
          ? Math.round(Number(data.time) * 1000)
          : null;
      const memory =
        data?.memory !== null && data?.memory !== undefined && Number.isFinite(Number(data.memory))
          ? Number(data.memory)
          : null;
      const exitCode =
        typeof data?.exit_code === "number" ? data.exit_code : statusId === 3 ? 0 : 1;

      if (statusId === 3) {
        return {
          success: true,
          status: "accepted",
          stdout,
          stderr,
          compileOutput,
          executionTime,
          memory,
          exitCode: 0,
        };
      }

      if (statusId === 5) {
        return {
          success: false,
          status: "time_limit_exceeded",
          stdout,
          stderr: stderr || "Time Limit Exceeded.",
          compileOutput,
          executionTime,
          memory,
          exitCode: 124,
        };
      }

      if (statusId === 6) {
        return {
          success: false,
          status: "compilation_error",
          stdout: "",
          stderr: "",
          compileOutput: compileOutput || "Compilation failed.",
          executionTime,
          memory,
          exitCode: 1,
        };
      }

      if (statusId >= 7 && statusId <= 12) {
        return {
          success: false,
          status: "runtime_error",
          stdout,
          stderr: stderr || data?.status?.description || "Runtime error occurred.",
          compileOutput,
          executionTime,
          memory,
          exitCode,
        };
      }

      return {
        success: false,
        status: "service_unavailable",
        stdout,
        stderr: stderr || data?.message || data?.status?.description || "Execution failed.",
        compileOutput,
        executionTime,
        memory,
        exitCode: null,
      };
    } catch (error) {
      if (error?.name === "AbortError") {
        return {
          success: false,
          status: "time_limit_exceeded",
          stdout: "",
          stderr: `Execution timed out after ${Math.round(timeoutMs / 1000)}s.`,
          compileOutput: "",
          executionTime: null,
          memory: null,
          exitCode: 124,
        };
      }
      return {
        success: false,
        status: "service_unavailable",
        stdout: "",
        stderr: `Judge0 service unreachable: ${error?.message || "network error"}`,
        compileOutput: "",
        executionTime: null,
        memory: null,
        exitCode: null,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}
