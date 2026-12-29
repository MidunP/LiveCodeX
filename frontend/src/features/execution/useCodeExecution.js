import { useCallback, useEffect, useRef, useState } from "react";
import { executionApi } from "../../api/execution";
import { getApiErrorMessage } from "../../lib/axios";

/**
 * Frontend code execution hook supporting separated Run Code & Submit Solution,
 * execution IDs to prevent stale out-of-order responses, and AbortController cancellation.
 */
export function useCodeExecution() {
  const [status, setStatus] = useState("ready");
  const [result, setResult] = useState(null);
  const [lastMode, setLastMode] = useState(null); // "run" | "submit"

  const executionIdRef = useRef(0);
  /** @type {import("react").MutableRefObject<AbortController | null>} */
  const abortRef = useRef(null);

  const cancelExecution = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
    executionIdRef.current += 1;
    setStatus("ready");
  }, []);

  useEffect(() => {
    return () => {
      if (abortRef.current) {
        abortRef.current.abort();
      }
    };
  }, []);

  const resetOutput = useCallback(() => {
    cancelExecution();
    setResult(null);
    setLastMode(null);
  }, [cancelExecution]);

  /**
   * Run code against public examples or custom stdin.
   * @param {{ language: string, code: string, stdin?: string, problemId?: string, useCustomInput?: boolean }} payload
   */
  const runCode = useCallback(async (payload) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const currentId = ++executionIdRef.current;

    setLastMode("run");
    setStatus(payload.language === "java" || payload.language === "cpp" ? "compiling" : "running");

    try {
      const data = await executionApi.runCode(payload, controller.signal);
      if (currentId !== executionIdRef.current) return null;

      setResult(data);
      setStatus(data.status || (data.success ? "accepted" : "runtime_error"));
      return data;
    } catch (error) {
      if (currentId !== executionIdRef.current) return null;
      if (error?.name === "CanceledError" || error?.code === "ERR_CANCELED") {
        setStatus("ready");
        return null;
      }

      const fallback = {
        success: false,
        status: "service_unavailable",
        stdout: "",
        stderr: getApiErrorMessage(error, "Code execution service is currently unavailable."),
        compileOutput: "",
        executionTime: null,
        memory: null,
        exitCode: null,
        passedTests: 0,
        totalTests: 0,
        testResults: [],
      };
      setResult(fallback);
      setStatus("service_unavailable");
      return fallback;
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  }, []);

  /**
   * Submit solution against all public + server-side private test cases.
   * @param {{ language: string, code: string, problemId: string, sessionId?: string | null }} payload
   */
  const submitSolution = useCallback(async (payload) => {
    if (abortRef.current) {
      abortRef.current.abort();
    }
    const controller = new AbortController();
    abortRef.current = controller;
    const currentId = ++executionIdRef.current;

    setLastMode("submit");
    setStatus(payload.language === "java" || payload.language === "cpp" ? "compiling" : "running");

    try {
      const data = await executionApi.submitSolution(payload, controller.signal);
      if (currentId !== executionIdRef.current) return null;

      setResult(data);
      setStatus(data.status || (data.success ? "accepted" : "wrong_answer"));
      return data;
    } catch (error) {
      if (currentId !== executionIdRef.current) return null;
      if (error?.name === "CanceledError" || error?.code === "ERR_CANCELED") {
        setStatus("ready");
        return null;
      }

      const fallback = {
        success: false,
        status: "service_unavailable",
        stdout: "",
        stderr: getApiErrorMessage(error, "Failed to submit solution. Please try again."),
        compileOutput: "",
        executionTime: null,
        memory: null,
        exitCode: null,
        passedTests: 0,
        totalTests: 0,
        testResults: [],
      };
      setResult(fallback);
      setStatus("service_unavailable");
      return fallback;
    } finally {
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  }, []);

  const isRunning = status === "running" || status === "compiling";

  return {
    status,
    result,
    lastMode,
    isRunning,
    runCode,
    submitSolution,
    cancelExecution,
    resetOutput,
  };
}
