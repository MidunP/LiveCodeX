import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import toast from "react-hot-toast";
import confetti from "canvas-confetti";
import {
  CheckCircle2Icon,
  ClockIcon,
  Code2Icon,
  FileTextIcon,
  HistoryIcon,
  RotateCcwIcon,
  XCircleIcon,
} from "lucide-react";

import Navbar from "../components/Navbar";
import ProblemDescription from "../components/ProblemDescription";
import CodeEditorPanel from "../components/CodeEditorPanel";
import OutputPanel from "../components/OutputPanel";
import ConfirmModal from "../components/common/ConfirmModal";
import { PROBLEMS } from "../data/problems";
import { useCodeExecution } from "../features/execution/useCodeExecution";
import { useEditorPreferences } from "../hooks/useEditorPreferences";
import {
  useProblemById,
  useProblems,
  useSubmissionHistory,
  useSubmissionStats,
  useToggleBookmark,
} from "../hooks/useProblems";
import { downloadSourceCode, getExecutionStatusMeta } from "../lib/utils";

function ProblemPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const problemId = id || "two-sum";

  const { preferences, updatePreferences } = useEditorPreferences(true);
  const [selectedLanguage, setSelectedLanguage] = useState(
    preferences.defaultLanguage || "javascript"
  );
  const userSwitchedLangRef = useRef(false);
  const [leftTab, setLeftTab] = useState("description"); // description | submissions
  const [mobilePane, setMobilePane] = useState("description"); // description | editor
  const [expandedSubmissionId, setExpandedSubmissionId] = useState(null);
  const [customInput, setCustomInput] = useState("");
  const [useCustomInput, setUseCustomInput] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const editorRef = useRef(null);

  // Sync persisted default language once profile loads, unless user manually picked another language
  useEffect(() => {
    if (!userSwitchedLangRef.current && preferences.defaultLanguage) {
      setSelectedLanguage(preferences.defaultLanguage);
    }
  }, [preferences.defaultLanguage]);

  const { data: problemsData } = useProblems();
  const { data: problemDetailData } = useProblemById(problemId);
  const { data: statsData } = useSubmissionStats();
  const { data: submissionsData, refetch: refetchSubmissions } = useSubmissionHistory(
    { problemId, limit: 20 },
    leftTab === "submissions"
  );
  const toggleBookmarkMutation = useToggleBookmark();

  const allProblems = useMemo(
    () => problemsData?.problems || Object.values(PROBLEMS),
    [problemsData]
  );

  const currentProblem = useMemo(
    () => problemDetailData?.problem || PROBLEMS[problemId] || PROBLEMS["two-sum"],
    [problemDetailData, problemId]
  );

  // Per-problem + per-language draft map so switching languages never loses practice work
  const [codeByLang, setCodeByLang] = useState({});
  const draftKey = `${currentProblem.id}:${selectedLanguage}`;
  const currentCode = codeByLang[draftKey] ?? currentProblem.starterCode?.[selectedLanguage] ?? "";

  const {
    status,
    result,
    lastMode,
    isRunning,
    runCode,
    submitSolution,
    cancelExecution,
    resetOutput,
  } = useCodeExecution();

  useEffect(() => {
    resetOutput();
  }, [problemId, resetOutput]);

  const setCurrentCode = useCallback(
    (nextVal) => {
      setCodeByLang((prev) => ({ ...prev, [draftKey]: nextVal }));
    },
    [draftKey]
  );

  const handleLanguageChange = useCallback((lang) => {
    userSwitchedLangRef.current = true;
    setSelectedLanguage(lang);
  }, []);

  const handleRun = useCallback(async () => {
    const res = await runCode({
      language: selectedLanguage,
      code: currentCode,
      problemId: currentProblem.id,
      stdin: customInput,
      useCustomInput,
    });

    if (!res) return;
    if (res.status === "service_unavailable") {
      toast.error(res.stderr || "Execution service is unavailable");
    } else if (res.success) {
      toast.success("Sample run passed");
    } else if (res.status === "wrong_answer") {
      toast.error(`${res.passedTests}/${res.totalTests} example cases passed`);
    }
  }, [runCode, selectedLanguage, currentCode, currentProblem.id, customInput, useCustomInput]);

  const handleSubmit = useCallback(async () => {
    const res = await submitSolution({
      language: selectedLanguage,
      code: currentCode,
      problemId: currentProblem.id,
    });

    if (!res) return;
    refetchSubmissions();

    if (res.status === "accepted" && res.success) {
      confetti({ particleCount: 70, spread: 120, origin: { y: 0.6 } });
      toast.success(`Accepted! Passed ${res.passedTests}/${res.totalTests} test cases.`);
    } else if (res.status === "service_unavailable") {
      toast.error(res.stderr || "Submission failed: execution service unavailable.");
    } else {
      toast.error(
        `Submission verdict: ${getExecutionStatusMeta(res.status).label} (${res.passedTests}/${res.totalTests})`
      );
    }
  }, [submitSolution, selectedLanguage, currentCode, currentProblem.id, refetchSubmissions]);

  // Global keyboard shortcuts (Ctrl/Cmd+Enter run, Ctrl/Cmd+Shift+Enter submit, Ctrl/Cmd+S save draft)
  useEffect(() => {
    const onKeyDown = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      if (e.key === "Enter" && e.shiftKey) {
        e.preventDefault();
        if (!isRunning) handleSubmit();
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (!isRunning) handleRun();
      } else if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        toast.success("Draft saved locally");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleRun, handleSubmit, isRunning]);

  const isBookmarked = (statsData?.stats?.bookmarkedProblemIds || []).includes(currentProblem.id);

  const leftPanelContent = (
    <div className="h-full flex flex-col bg-base-200 border-r border-base-300">
      <div className="flex items-center gap-1.5 px-4 py-2 bg-base-100 border-b border-base-300">
        <button
          type="button"
          onClick={() => setLeftTab("description")}
          className={`btn btn-xs ${
            leftTab === "description" ? "btn-primary" : "btn-ghost text-base-content/70"
          }`}
        >
          Description
        </button>
        <button
          type="button"
          onClick={() => setLeftTab("submissions")}
          className={`btn btn-xs gap-1.5 ${
            leftTab === "submissions" ? "btn-primary" : "btn-ghost text-base-content/70"
          }`}
        >
          <HistoryIcon className="size-3.5" />
          Submissions
        </button>
      </div>

      <div className="flex-1 min-h-0">
        {leftTab === "description" ? (
          <ProblemDescription
            problem={currentProblem}
            currentProblemId={currentProblem.id}
            onProblemChange={(nextId) => navigate(`/problem/${nextId}`)}
            allProblems={allProblems}
            isBookmarked={isBookmarked}
            onToggleBookmark={() => toggleBookmarkMutation.mutate(currentProblem.id)}
          />
        ) : (
          <div className="h-full overflow-y-auto p-4 space-y-2.5">
            {(submissionsData?.submissions || []).length > 0 ? (
              submissionsData.submissions.map((sub) => {
                const meta = getExecutionStatusMeta(sub.status);
                const isExpanded = expandedSubmissionId === sub._id;
                return (
                  <div
                    key={sub._id}
                    className="rounded-xl bg-base-100 border border-base-300 overflow-hidden text-xs shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedSubmissionId(isExpanded ? null : sub._id)}
                      className="w-full text-left p-3.5 space-y-1.5 hover:bg-base-200/60 transition-colors"
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${meta.className}`}
                        >
                          {sub.status === "accepted" ? (
                            <CheckCircle2Icon className="size-3" />
                          ) : (
                            <XCircleIcon className="size-3" />
                          )}
                          {meta.label}
                        </span>
                        <span className="font-mono text-base-content/65">{sub.language}</span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-base-content/65">
                        <span>
                          {sub.passedTests}/{sub.totalTests} passed
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <ClockIcon className="size-3" />
                          {new Date(sub.createdAt).toLocaleString()}
                        </span>
                      </div>
                    </button>

                    {isExpanded && sub.code && (
                      <div className="border-t border-base-300 bg-base-300/70 p-3 space-y-2">
                        <pre className="font-mono text-[11px] leading-5 overflow-x-auto max-h-52 whitespace-pre text-base-content">
                          {sub.code}
                        </pre>
                        <button
                          type="button"
                          onClick={() => {
                            userSwitchedLangRef.current = true;
                            setSelectedLanguage(sub.language);
                            setCodeByLang((prev) => ({
                              ...prev,
                              [`${currentProblem.id}:${sub.language}`]: sub.code,
                            }));
                            setMobilePane("editor");
                            toast.success("Loaded submission into editor");
                          }}
                          className="btn btn-xs btn-outline gap-1.5"
                        >
                          <RotateCcwIcon className="size-3" />
                          Load into Editor
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="py-12 text-center text-xs text-base-content/60">
                No submissions yet for this problem.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );

  const editorAndOutputContent = (
    <PanelGroup direction="vertical" autoSaveId="livecodex-practice-v">
      <Panel defaultSize={70} minSize={30}>
        <CodeEditorPanel
          selectedLanguage={selectedLanguage}
          code={currentCode}
          isRunning={isRunning}
          isSubmitting={lastMode === "submit"}
          preferences={preferences}
          onUpdatePreferences={updatePreferences}
          onLanguageChange={handleLanguageChange}
          onCodeChange={setCurrentCode}
          onEditorMount={(editor) => {
            editorRef.current = editor;
          }}
          onRunCode={handleRun}
          onSubmitSolution={handleSubmit}
          onCancelExecution={cancelExecution}
          onRequestReset={() => setShowResetModal(true)}
          onFormatCode={() => editorRef.current?.getAction?.("editor.action.formatDocument")?.run()}
          onDownloadCode={() =>
            downloadSourceCode(currentProblem.id, selectedLanguage, currentCode)
          }
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => setIsFullscreen((prev) => !prev)}
        />
      </Panel>

      <PanelResizeHandle className="h-2 bg-base-300 hover:bg-primary transition-colors cursor-row-resize" />

      <Panel defaultSize={30} minSize={18}>
        <OutputPanel
          status={status}
          result={result}
          lastMode={lastMode}
          customInput={customInput}
          onCustomInputChange={setCustomInput}
          useCustomInput={useCustomInput}
          onToggleCustomInput={setUseCustomInput}
        />
      </Panel>
    </PanelGroup>
  );

  return (
    <div className="h-screen bg-base-100 text-base-content flex flex-col overflow-hidden">
      <Navbar />

      {/* Mobile / Tablet Pane Switcher (< lg) */}
      {!isFullscreen && (
        <div className="lg:hidden flex items-center bg-base-100 border-b border-base-300 px-2 py-1.5 gap-1 shrink-0">
          {[
            { id: "description", label: "Problem & Submissions", icon: FileTextIcon },
            { id: "editor", label: "Code & Output", icon: Code2Icon },
          ].map((pane) => {
            const Icon = pane.icon;
            return (
              <button
                key={pane.id}
                type="button"
                onClick={() => setMobilePane(pane.id)}
                className={`btn btn-xs flex-1 gap-1.5 ${
                  mobilePane === pane.id ? "btn-primary" : "btn-ghost"
                }`}
              >
                <Icon className="size-3.5" />
                {pane.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="flex-1 min-h-0">
        {isFullscreen ? (
          <CodeEditorPanel
            selectedLanguage={selectedLanguage}
            code={currentCode}
            isRunning={isRunning}
            isSubmitting={lastMode === "submit"}
            preferences={preferences}
            onUpdatePreferences={updatePreferences}
            onLanguageChange={handleLanguageChange}
            onCodeChange={setCurrentCode}
            onEditorMount={(editor) => {
              editorRef.current = editor;
            }}
            onRunCode={handleRun}
            onSubmitSolution={handleSubmit}
            onCancelExecution={cancelExecution}
            onRequestReset={() => setShowResetModal(true)}
            onFormatCode={() =>
              editorRef.current?.getAction?.("editor.action.formatDocument")?.run()
            }
            onDownloadCode={() =>
              downloadSourceCode(currentProblem.id, selectedLanguage, currentCode)
            }
            isFullscreen
            onToggleFullscreen={() => setIsFullscreen(false)}
          />
        ) : (
          <>
            {/* Desktop 40/60 Split (>= lg) */}
            <div className="hidden lg:block h-full">
              <PanelGroup direction="horizontal" autoSaveId="livecodex-practice-h">
                <Panel defaultSize={40} minSize={28}>
                  {leftPanelContent}
                </Panel>

                <PanelResizeHandle className="w-2 bg-base-300 hover:bg-primary transition-colors cursor-col-resize" />

                <Panel defaultSize={60} minSize={30}>
                  {editorAndOutputContent}
                </Panel>
              </PanelGroup>
            </div>

            {/* Mobile / Tablet Single Pane (< lg) */}
            <div className="lg:hidden h-full">
              {mobilePane === "description" ? leftPanelContent : editorAndOutputContent}
            </div>
          </>
        )}
      </div>

      <ConfirmModal
        isOpen={showResetModal}
        title="Reset code to starter template?"
        description="Your current code in this language will be replaced with the default starter template."
        confirmLabel="Reset Code"
        variant="danger"
        onCancel={() => setShowResetModal(false)}
        onConfirm={() => {
          setCurrentCode(currentProblem.starterCode?.[selectedLanguage] || "");
          setShowResetModal(false);
          toast.success("Code reset to starter template");
        }}
      />
    </div>
  );
}

export default ProblemPage;
