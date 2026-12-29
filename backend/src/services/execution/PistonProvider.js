import { resolveFilename, truncateOutput, LANGUAGE_METADATA } from "./utils.js";
import { logger } from "../../utils/logger.js";

const PISTON_ALIASES = {
  javascript: ["javascript", "node", "js"],
  python: ["python", "python3", "py"],
  java: ["java"],
  cpp: ["c++", "cpp", "g++"],
  typescript: ["typescript", "ts"],
};

export class PistonProvider {
  /**
   * @param {{ baseUrl: string, apiKey?: string, maxOutputBytes?: number, fetchImpl?: typeof fetch }} config
   */
  constructor({ baseUrl, apiKey = "", maxOutputBytes = 65536, fetchImpl = fetch }) {
    this.name = "piston";
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.apiKey = apiKey;
    this.maxOutputBytes = maxOutputBytes;
    this.fetchImpl = fetchImpl;
    /** @type {{ data: Record<string, { language: string, version: string }>, expiresAt: number } | null} */
    this.runtimeCache = null;
  }

  _headers() {
    /** @type {Record<string, string>} */
    const headers = { "Content-Type": "application/json" };
    if (this.apiKey) {
      headers.Authorization = this.apiKey.startsWith("Bearer ")
        ? this.apiKey
        : `Bearer ${this.apiKey}`;
    }
    return headers;
  }

  /**
   * Fetch and cache available Piston runtimes for 5 minutes.
   */
  async getRuntimes() {
    if (this.runtimeCache && this.runtimeCache.expiresAt > Date.now()) {
      return this.runtimeCache.data;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await this.fetchImpl(`${this.baseUrl}/runtimes`, {
        method: "GET",
        headers: this._headers(),
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`Piston runtimes returned HTTP ${res.status}`);
      }

      const list = await res.json();
      /** @type {Record<string, { language: string, version: string }>} */
      const resolved = {};

      if (Array.isArray(list)) {
        for (const [langKey, aliases] of Object.entries(PISTON_ALIASES)) {
          const match = list.find(
            (rt) =>
              aliases.includes(String(rt.language || "").toLowerCase()) ||
              (Array.isArray(rt.aliases) &&
                rt.aliases.some((a) => aliases.includes(String(a).toLowerCase())))
          );
          if (match) {
            resolved[langKey] = {
              language: match.language,
              version: match.version,
            };
          }
        }
      }

      this.runtimeCache = {
        data: resolved,
        expiresAt: Date.now() + 5 * 60 * 1000,
      };
      return resolved;
    } finally {
      clearTimeout(timer);
    }
  }

  async getLanguages() {
    try {
      const runtimes = await this.getRuntimes();
      return Object.entries(runtimes).map(([id, rt]) => ({
        ...(LANGUAGE_METADATA[id] || { id, name: id, monacoLang: id, extension: "txt" }),
        version: rt.version,
        available: true,
      }));
    } catch (error) {
      logger.warn("piston_runtimes_unavailable", { message: error?.message });
      return ["javascript", "python", "java"].map((id) => ({
        ...LANGUAGE_METADATA[id],
        version: null,
        available: false,
      }));
    }
  }

  /**
   * Execute code on the configured Piston instance.
   * @param {{ language: string, code: string, stdin?: string, timeoutMs?: number }} params
   */
  async execute({ language, code, stdin = "", timeoutMs = 10000 }) {
    let runtime;
    try {
      const runtimes = await this.getRuntimes();
      runtime = runtimes[language];
    } catch (err) {
      return {
        success: false,
        status: "service_unavailable",
        stdout: "",
        stderr: `Execution service is currently unavailable (${err?.message || "unable to fetch runtimes"}).`,
        compileOutput: "",
        executionTime: null,
        memory: null,
        exitCode: null,
      };
    }

    if (!runtime) {
      return {
        success: false,
        status: "service_unavailable",
        stdout: "",
        stderr: `Runtime for "${language}" is not installed on the configured execution service.`,
        compileOutput: "",
        executionTime: null,
        memory: null,
        exitCode: null,
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const filename = resolveFilename(language, code);

    try {
      const res = await this.fetchImpl(`${this.baseUrl}/execute`, {
        method: "POST",
        headers: this._headers(),
        body: JSON.stringify({
          language: runtime.language,
          version: runtime.version,
          files: [{ name: filename, content: code }],
          stdin,
          compile_timeout: Math.min(timeoutMs, 10000),
          run_timeout: Math.min(timeoutMs, 10000),
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        let providerMsg = `Execution provider returned HTTP ${res.status}.`;
        try {
          const errJson = await res.json();
          if (errJson?.message) providerMsg = errJson.message;
        } catch {
          // ignore parse errors
        }
        return {
          success: false,
          status: "service_unavailable",
          stdout: "",
          stderr: providerMsg,
          compileOutput: "",
          executionTime: null,
          memory: null,
          exitCode: null,
        };
      }

      const data = await res.json();
      if (!data || !data.run) {
        return {
          success: false,
          status: "service_unavailable",
          stdout: "",
          stderr: "Unexpected response format from execution provider.",
          compileOutput: "",
          executionTime: null,
          memory: null,
          exitCode: null,
        };
      }

      const compileOutput = truncateOutput(
        data.compile?.stderr || data.compile?.output || "",
        this.maxOutputBytes
      );

      if (data.compile && data.compile.code !== 0) {
        return {
          success: false,
          status: "compilation_error",
          stdout: "",
          stderr: "",
          compileOutput: compileOutput || "Compilation failed.",
          executionTime: null,
          memory: null,
          exitCode: data.compile.code ?? 1,
        };
      }

      const stdout = truncateOutput(data.run.stdout || "", this.maxOutputBytes);
      const stderr = truncateOutput(data.run.stderr || "", this.maxOutputBytes);
      const exitCode = typeof data.run.code === "number" ? data.run.code : 0;
      const signal = data.run.signal || null;

      if (signal === "SIGKILL" || signal === "SIGXCPU") {
        return {
          success: false,
          status: "time_limit_exceeded",
          stdout,
          stderr: stderr || "Execution exceeded the time limit.",
          compileOutput,
          executionTime: null,
          memory: null,
          exitCode: exitCode || 124,
        };
      }

      if (exitCode !== 0) {
        return {
          success: false,
          status: "runtime_error",
          stdout,
          stderr: stderr || `Process exited with non-zero code ${exitCode}.`,
          compileOutput,
          executionTime: null,
          memory: null,
          exitCode,
        };
      }

      return {
        success: true,
        status: "accepted",
        stdout,
        stderr,
        compileOutput,
        executionTime: null,
        memory: null,
        exitCode: 0,
      };
    } catch (error) {
      if (error?.name === "AbortError") {
        return {
          success: false,
          status: "time_limit_exceeded",
          stdout: "",
          stderr: `Code execution timed out after ${Math.round(timeoutMs / 1000)}s.`,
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
        stderr: `Code execution service is unreachable: ${error?.message || "network error"}`,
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
