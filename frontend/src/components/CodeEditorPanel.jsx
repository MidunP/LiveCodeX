import { useEffect, useState } from "react";
import Editor from "@monaco-editor/react";
import {
  CheckCircle2Icon,
  DownloadIcon,
  Loader2Icon,
  LockIcon,
  Maximize2Icon,
  Minimize2Icon,
  PlayIcon,
  RotateCcwIcon,
  Settings2Icon,
  SparklesIcon,
  SquareIcon,
} from "lucide-react";
import { LANGUAGE_CONFIG } from "../data/problems";

function CodeEditorPanel({
  selectedLanguage = "javascript",
  code,
  collaborative = false,
  isReadOnly = false,
  isRunning = false,
  isSubmitting = false,
  preferences = { fontSize: 14, tabSize: 2, wordWrap: "on", minimap: false },
  onUpdatePreferences,
  onLanguageChange,
  onCodeChange,
  onEditorMount,
  onRunCode,
  onSubmitSolution,
  onCancelExecution,
  onRequestReset,
  onFormatCode,
  onDownloadCode,
  isFullscreen = false,
  onToggleFullscreen,
  remoteParticipants = [],
}) {
  const [showSettings, setShowSettings] = useState(false);
  const langMeta = LANGUAGE_CONFIG[selectedLanguage] || LANGUAGE_CONFIG.javascript;

  useEffect(() => {
    if (!showSettings) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setShowSettings(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showSettings]);

  return (
    <div className="h-full bg-base-300 flex flex-col min-h-0">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 bg-base-100 border-b border-base-300">
        <div className="flex items-center gap-2.5 min-w-0">
          <img src={langMeta.icon} alt="" className="size-5 object-contain shrink-0" />
          <label htmlFor="language-select" className="sr-only">
            Programming language
          </label>
          <select
            id="language-select"
            aria-label="Programming language"
            disabled={isReadOnly}
            value={selectedLanguage}
            onChange={(e) => onLanguageChange(e.target.value)}
            className="select select-bordered select-sm w-auto min-w-[120px] font-medium"
          >
            {Object.values(LANGUAGE_CONFIG).map((lang) => (
              <option key={lang.id} value={lang.id}>
                {lang.name}
              </option>
            ))}
          </select>

          {isReadOnly && (
            <span className="badge badge-neutral badge-sm gap-1">
              <LockIcon className="size-3" />
              Read-only
            </span>
          )}

          {remoteParticipants.length > 0 && (
            <div className="hidden md:flex items-center gap-1.5 pl-2 border-l border-base-300">
              {remoteParticipants.map((p) => (
                <span
                  key={p.clientId}
                  title={`${p.name}${p.isSelf ? " (You)" : ""}`}
                  className="badge badge-sm bg-base-200 border-base-300 gap-1.5 py-2.5"
                >
                  <span
                    className="size-2 rounded-full shrink-0"
                    style={{ backgroundColor: p.color }}
                  />
                  <span className="max-w-[90px] truncate text-[11px]">
                    {p.name}
                    {p.isSelf ? " (You)" : ""}
                  </span>
                </span>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 relative">
          {onFormatCode && !isReadOnly && (
            <button
              type="button"
              onClick={onFormatCode}
              title="Format code"
              aria-label="Format code"
              className="btn btn-ghost btn-sm px-2 gap-1"
            >
              <SparklesIcon className="size-3.5" />
              <span className="hidden xl:inline text-xs">Format</span>
            </button>
          )}

          {onDownloadCode && (
            <button
              type="button"
              onClick={onDownloadCode}
              title="Download source code"
              aria-label="Download source code"
              className="btn btn-ghost btn-sm btn-square"
            >
              <DownloadIcon className="size-3.5" />
            </button>
          )}

          {onRequestReset && !isReadOnly && (
            <button
              type="button"
              onClick={onRequestReset}
              title="Reset to starter code"
              aria-label="Reset code"
              className="btn btn-ghost btn-sm btn-square"
            >
              <RotateCcwIcon className="size-3.5" />
            </button>
          )}

          {onUpdatePreferences && (
            <button
              type="button"
              onClick={() => setShowSettings((prev) => !prev)}
              title="Editor settings"
              aria-label="Editor settings"
              aria-expanded={showSettings}
              className={`btn btn-sm btn-square ${showSettings ? "btn-active" : "btn-ghost"}`}
            >
              <Settings2Icon className="size-3.5" />
            </button>
          )}

          {onToggleFullscreen && (
            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? "Exit fullscreen editor" : "Fullscreen editor"}
              aria-label={isFullscreen ? "Exit fullscreen editor" : "Fullscreen editor"}
              className="btn btn-ghost btn-sm btn-square"
            >
              {isFullscreen ? (
                <Minimize2Icon className="size-3.5" />
              ) : (
                <Maximize2Icon className="size-3.5" />
              )}
            </button>
          )}

          <div className="divider divider-horizontal mx-0.5 my-1" />

          {isRunning && onCancelExecution ? (
            <button
              type="button"
              onClick={onCancelExecution}
              className="btn btn-error btn-sm gap-1.5"
            >
              <SquareIcon className="size-3 fill-current" />
              Stop
            </button>
          ) : (
            <button
              type="button"
              onClick={onRunCode}
              disabled={isRunning}
              title="Run Code (Ctrl/Cmd + Enter)"
              className="btn btn-outline btn-sm gap-1.5"
            >
              {isRunning && !isSubmitting ? (
                <Loader2Icon className="size-3.5 animate-spin" />
              ) : (
                <PlayIcon className="size-3.5 text-primary" />
              )}
              Run
            </button>
          )}

          {onSubmitSolution && (
            <button
              type="button"
              onClick={onSubmitSolution}
              disabled={isRunning}
              title="Submit Solution (Ctrl/Cmd + Shift + Enter)"
              className="btn btn-primary btn-sm gap-1.5"
            >
              {isRunning && isSubmitting ? (
                <Loader2Icon className="size-3.5 animate-spin" />
              ) : (
                <CheckCircle2Icon className="size-3.5" />
              )}
              Submit
            </button>
          )}

          {/* Editor Settings Popover */}
          {showSettings && onUpdatePreferences && (
            <div
              role="dialog"
              aria-label="Editor preferences"
              className="absolute right-0 top-11 z-30 w-64 card bg-base-100 border-2 border-primary/25 shadow-2xl p-4 space-y-3 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="text-base-content/75 font-medium">Font Size</span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Decrease font size"
                    onClick={() =>
                      onUpdatePreferences({
                        fontSize: Math.max(11, (preferences.fontSize || 14) - 1),
                      })
                    }
                    className="btn btn-xs btn-square bg-base-200 border-base-300"
                  >
                    -
                  </button>
                  <span className="w-9 text-center font-mono font-semibold">
                    {preferences.fontSize || 14}px
                  </span>
                  <button
                    type="button"
                    aria-label="Increase font size"
                    onClick={() =>
                      onUpdatePreferences({
                        fontSize: Math.min(24, (preferences.fontSize || 14) + 1),
                      })
                    }
                    className="btn btn-xs btn-square bg-base-200 border-base-300"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-base-content/75 font-medium">Tab Size</span>
                <div className="join">
                  {[2, 4].map((size) => (
                    <button
                      key={size}
                      type="button"
                      onClick={() => onUpdatePreferences({ tabSize: size })}
                      className={`join-item btn btn-xs font-mono ${
                        preferences.tabSize === size ? "btn-primary" : "btn-ghost"
                      }`}
                    >
                      {size}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-base-content/75 font-medium">Word Wrap</span>
                <input
                  type="checkbox"
                  checked={preferences.wordWrap === "on"}
                  onChange={(e) =>
                    onUpdatePreferences({ wordWrap: e.target.checked ? "on" : "off" })
                  }
                  className="toggle toggle-primary toggle-xs"
                />
              </label>

              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-base-content/75 font-medium">Minimap</span>
                <input
                  type="checkbox"
                  checked={Boolean(preferences.minimap)}
                  onChange={(e) => onUpdatePreferences({ minimap: e.target.checked })}
                  className="toggle toggle-primary toggle-xs"
                />
              </label>

              <div className="flex items-center justify-between gap-2 pt-1 border-t border-base-300">
                <label
                  htmlFor="default-language-pref"
                  className="text-base-content/75 font-medium whitespace-nowrap"
                >
                  Default Lang
                </label>
                <select
                  id="default-language-pref"
                  aria-label="Default language preference"
                  value={preferences.defaultLanguage || "javascript"}
                  onChange={(e) => onUpdatePreferences({ defaultLanguage: e.target.value })}
                  className="select select-bordered select-xs w-28"
                >
                  {Object.values(LANGUAGE_CONFIG).map((lang) => (
                    <option key={lang.id} value={lang.id}>
                      {lang.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Monaco Editor Surface */}
      <div className="flex-1 min-h-0">
        <Editor
          height="100%"
          language={langMeta.monacoLang}
          value={collaborative ? undefined : code}
          onChange={collaborative ? undefined : (val) => onCodeChange?.(val || "")}
          onMount={onEditorMount}
          theme="vs-dark"
          loading={
            <div className="h-full flex items-center justify-center bg-base-300 text-sm text-base-content/70 gap-2">
              <Loader2Icon className="size-4 animate-spin text-primary" />
              Loading Monaco Editor...
            </div>
          }
          options={{
            fontSize: preferences.fontSize || 14,
            tabSize: preferences.tabSize || 2,
            wordWrap: preferences.wordWrap || "on",
            readOnly: isReadOnly,
            lineNumbers: "on",
            scrollBeyondLastLine: false,
            automaticLayout: true,
            minimap: { enabled: Boolean(preferences.minimap) },
            padding: { top: 12, bottom: 12 },
            renderLineHighlight: "line",
            smoothScrolling: true,
            cursorBlinking: "smooth",
            fontFamily: "JetBrains Mono, Fira Code, Cascadia Code, Consolas, monospace",
          }}
        />
      </div>
    </div>
  );
}

export default CodeEditorPanel;
