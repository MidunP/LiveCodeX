/**
 * Legacy compatibility shim: routes all code execution through the authenticated backend
 * execution service (`POST /api/execution/run`) instead of calling Piston directly from the browser.
 */
import { executionApi } from "../api/execution";
import { getApiErrorMessage } from "./axios";

/**
 * @param {string} language
 * @param {string} code
 * @param {{ stdin?: string, problemId?: string, useCustomInput?: boolean, signal?: AbortSignal }} [options]
 */
export async function executeCode(language, code, options = {}) {
  if (!code || !code.trim()) {
    return {
      success: false,
      status: "runtime_error",
      stdout: "",
      stderr: "No code to run. Write some code first.",
      compileOutput: "",
      executionTime: null,
      memory: null,
      exitCode: 1,
      error: "No code to run. Write some code first.",
    };
  }

  try {
    const result = await executionApi.runCode(
      {
        language,
        code,
        stdin: options.stdin || "",
        problemId: options.problemId,
        useCustomInput: options.useCustomInput ?? !options.problemId,
      },
      options.signal
    );

    return {
      ...result,
      output: result.stdout,
      error: result.compileOutput || result.stderr || undefined,
    };
  } catch (error) {
    const message = getApiErrorMessage(error, "Code execution service is currently unavailable.");
    return {
      success: false,
      status: "service_unavailable",
      stdout: "",
      stderr: message,
      compileOutput: "",
      executionTime: null,
      memory: null,
      exitCode: null,
      error: message,
    };
  }
}
