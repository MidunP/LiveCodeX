import { useState } from "react";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  CpuIcon,
  Loader2Icon,
  TerminalIcon,
  XCircleIcon,
} from "lucide-react";
import { getExecutionStatusMeta } from "../lib/utils";

function OutputPanel({
  status = "ready",
  result = null,
  lastMode = null,
  customInput = "",
  onCustomInputChange,
  useCustomInput = false,
  onToggleCustomInput,
}) {
  const [activeTab, setActiveTab] = useState("results"); // results | input | console
  const statusMeta = getExecutionStatusMeta(status);
  const isRunning = status === "running" || status === "compiling";

  return (
    <div className="h-full bg-base-100 flex flex-col min-h-0">
      {/* Header Tabs & Status */}
      <div className="flex items-center justify-between gap-2 px-4 py-2 bg-base-200 border-b border-base-300">
        <div role="tablist" aria-label="Execution console tabs" className="flex items-center gap-1">
          {[
            { id: "results", label: lastMode === "submit" ? "Submission" : "Test Results" },
            { id: "console", label: "Console" },
            { id: "input", label: "Custom Input" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`btn btn-xs ${
                activeTab === tab.id
                  ? "btn-primary"
                  : "btn-ghost text-base-content/70 hover:text-base-content"
              }`}
            >
              {tab.label}
              {tab.id === "input" && useCustomInput && (
                <span className="ml-1 inline-block size-1.5 rounded-full bg-current" />
              )}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          {result?.executionTime !== null && result?.executionTime !== undefined && (
            <span className="hidden sm:inline-flex items-center gap-1 text-base-content/60 font-mono">
              <ClockIcon className="size-3" />
              {result.executionTime} ms
            </span>
          )}
          {result?.memory !== null && result?.memory !== undefined && (
            <span className="hidden sm:inline-flex items-center gap-1 text-base-content/60 font-mono">
              <CpuIcon className="size-3" />
              {Math.round(result.memory / 1024)} MB
            </span>
          )}
          <span
            data-testid="execution-status-badge"
            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusMeta.className}`}
          >
            {isRunning && <Loader2Icon className="size-3 animate-spin" />}
            {statusMeta.label}
          </span>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto p-4 text-xs bg-base-100">
        {activeTab === "input" ? (
          <div className="space-y-3 h-full flex flex-col">
            <label className="inline-flex items-center gap-2 text-base-content cursor-pointer">
              <input
                type="checkbox"
                checked={useCustomInput}
                onChange={(e) => onToggleCustomInput?.(e.target.checked)}
                className="checkbox checkbox-primary checkbox-xs"
              />
              <span>Use custom stdin instead of problem examples when running code</span>
            </label>
            <textarea
              value={customInput}
              onChange={(e) => onCustomInputChange?.(e.target.value)}
              placeholder="Enter standard input (stdin) for custom code runs..."
              aria-label="Custom standard input"
              className="textarea textarea-bordered flex-1 min-h-[80px] w-full font-mono text-xs bg-base-200 resize-none"
            />
          </div>
        ) : isRunning ? (
          <div className="h-full flex items-center justify-center gap-2 text-base-content/70">
            <Loader2Icon className="size-4 animate-spin text-primary" />
            <span>
              {status === "compiling" ? "Compiling source code..." : "Executing in sandbox..."}
            </span>
          </div>
        ) : !result ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-base-content/60 gap-2">
            <TerminalIcon className="size-5 text-base-content/40" />
            <p>
              Click <span className="font-semibold text-base-content">Run</span> (Ctrl+Enter) or{" "}
              <span className="font-semibold text-primary">Submit</span> (Ctrl+Shift+Enter) to see
              output here.
            </p>
          </div>
        ) : activeTab === "console" ? (
          <div className="space-y-3 font-mono">
            {result.compileOutput && (
              <div className="rounded-lg bg-warning/10 border border-warning/30 p-3">
                <p className="text-[11px] font-sans font-semibold text-warning mb-1">
                  Compilation Output
                </p>
                <pre className="whitespace-pre-wrap text-warning">{result.compileOutput}</pre>
              </div>
            )}
            {result.stderr && (
              <div className="rounded-lg bg-error/10 border border-error/30 p-3">
                <p className="text-[11px] font-sans font-semibold text-error mb-1">Stderr</p>
                <pre className="whitespace-pre-wrap text-error">{result.stderr}</pre>
              </div>
            )}
            <div>
              <p className="text-[11px] font-sans font-semibold text-base-content/60 mb-1">
                Stdout
              </p>
              {result.stdout ? (
                <pre className="rounded-lg bg-base-200 border border-base-300 p-3 whitespace-pre-wrap text-success">
                  {result.stdout}
                </pre>
              ) : (
                <p className="text-base-content/50 italic">No standard output produced.</p>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {/* Summary banner */}
            {result.totalTests > 0 && (
              <div
                className={`flex items-center justify-between px-3.5 py-2.5 rounded-lg border ${
                  result.status === "accepted"
                    ? "bg-success/10 border-success/30 text-success"
                    : "bg-error/10 border-error/30 text-error"
                }`}
              >
                <div className="flex items-center gap-2 font-semibold">
                  {result.status === "accepted" ? (
                    <CheckCircle2Icon className="size-4 shrink-0" />
                  ) : (
                    <XCircleIcon className="size-4 shrink-0" />
                  )}
                  <span>
                    {result.passedTests} / {result.totalTests} test cases passed
                  </span>
                </div>
                {lastMode === "submit" && (
                  <span className="text-[11px] opacity-80">Includes hidden test cases</span>
                )}
              </div>
            )}

            {/* Compilation / runtime / provider errors */}
            {result.compileOutput && (
              <div className="rounded-lg bg-warning/10 border border-warning/30 p-3">
                <div className="flex items-center gap-1.5 text-warning font-semibold mb-1">
                  <AlertCircleIcon className="size-3.5" />
                  Compilation Error
                </div>
                <pre className="font-mono whitespace-pre-wrap text-warning">
                  {result.compileOutput}
                </pre>
              </div>
            )}

            {result.stderr && (
              <div className="rounded-lg bg-error/10 border border-error/30 p-3">
                <div className="flex items-center gap-1.5 text-error font-semibold mb-1">
                  <AlertCircleIcon className="size-3.5" />
                  {result.status === "service_unavailable"
                    ? "Execution Unavailable"
                    : "Error Output"}
                </div>
                <pre className="font-mono whitespace-pre-wrap text-error">{result.stderr}</pre>
              </div>
            )}

            {/* Individual Test Case Cards */}
            {Array.isArray(result.testResults) && result.testResults.length > 0 ? (
              <div className="grid gap-2">
                {result.testResults.map((tc) => (
                  <div
                    key={tc.index}
                    className={`rounded-lg border p-3 ${
                      tc.passed ? "bg-base-200 border-base-300" : "bg-error/5 border-error/30"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-semibold text-base-content inline-flex items-center gap-1.5">
                        {tc.passed ? (
                          <CheckCircle2Icon className="size-3.5 text-success" />
                        ) : (
                          <XCircleIcon className="size-3.5 text-error" />
                        )}
                        Case {tc.index + 1}
                        {!tc.isPublic && (
                          <span className="badge badge-xs badge-neutral">Hidden</span>
                        )}
                      </span>
                      {tc.executionTime !== null && tc.executionTime !== undefined && (
                        <span className="font-mono text-[11px] text-base-content/60">
                          {tc.executionTime} ms
                        </span>
                      )}
                    </div>
                    {tc.isPublic ? (
                      <div className="space-y-1 font-mono text-[11px]">
                        <div className="text-base-content/60">
                          Input: <span className="text-base-content">{tc.input}</span>
                        </div>
                        <div className="text-base-content/60">
                          Expected: <span className="text-success">{tc.expected}</span>
                        </div>
                        {tc.actual && (
                          <div className="text-base-content/60">
                            Actual:{" "}
                            <span className={tc.passed ? "text-success" : "text-error"}>
                              {tc.actual}
                            </span>
                          </div>
                        )}
                        {tc.error && <div className="text-error">Error: {tc.error}</div>}
                      </div>
                    ) : (
                      <p className="text-[11px] text-base-content/65">
                        {tc.passed
                          ? "Hidden test case passed."
                          : tc.error || "Hidden test case failed."}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              /* Raw stdout output for custom input / scratchpad runs */
              result.stdout && (
                <div className="rounded-lg bg-base-200 border border-base-300 p-3">
                  <p className="text-[11px] font-semibold text-base-content/60 mb-1">Output</p>
                  <pre className="font-mono whitespace-pre-wrap text-success">{result.stdout}</pre>
                </div>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default OutputPanel;
