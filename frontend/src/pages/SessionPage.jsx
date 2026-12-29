import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { useAuth, useUser } from "@clerk/clerk-react";
import { Panel, PanelGroup, PanelResizeHandle } from "react-resizable-panels";
import { StreamCall, StreamVideo } from "@stream-io/video-react-sdk";
import toast from "react-hot-toast";
import confetti from "canvas-confetti";
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  ClockIcon,
  Code2Icon,
  CopyIcon,
  FileTextIcon,
  HistoryIcon,
  KeyboardIcon,
  Loader2Icon,
  LockIcon,
  LogOutIcon,
  PanelRightCloseIcon,
  PanelRightOpenIcon,
  PanelTopCloseIcon,
  PanelTopOpenIcon,
  PauseIcon,
  PenToolIcon,
  PhoneOffIcon,
  PlayIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  SaveIcon,
  UsersIcon,
  VideoIcon,
  WifiIcon,
  WifiOffIcon,
  XCircleIcon,
} from "lucide-react";

import { PROBLEMS } from "../data/problems";
import {
  useEndSession,
  useInterviewerNotes,
  useSaveInterviewerNotes,
  useSwitchSessionProblem,
} from "../hooks/useSessions";
import { useSessionLifecycle } from "../hooks/useSessionLifecycle";
import { useInterviewTimer } from "../hooks/useInterviewTimer";
import { useProblems, useSubmissionHistory } from "../hooks/useProblems";
import { useEditorPreferences } from "../hooks/useEditorPreferences";
import { useCollaborativeEditor } from "../features/collaboration/useCollaborativeEditor";
import { useCodeExecution } from "../features/execution/useCodeExecution";
import useStreamClient from "../hooks/useStreamClient";

import Navbar from "../components/Navbar";
import CodeEditorPanel from "../components/CodeEditorPanel";
import OutputPanel from "../components/OutputPanel";
import ProblemDescription from "../components/ProblemDescription";
import VideoCallUI from "../components/VideoCallUI";
import WhiteboardPanel from "../components/WhiteboardPanel";
import ConfirmModal from "../components/common/ConfirmModal";
import {
  downloadSourceCode,
  formatDifficulty,
  formatDurationSeconds,
  getDifficultyBadgeClass,
  getExecutionStatusMeta,
} from "../lib/utils";

function SessionPage() {
  const navigate = useNavigate();
  const { id: sessionId } = useParams();
  const [searchParams] = useSearchParams();
  const urlInviteCode = searchParams.get("code") || "";
  const { user } = useUser();
  const { getToken } = useAuth();

  const [leftTab, setLeftTab] = useState("problem"); // problem | shared-notes | private-notes | submissions
  const [mobilePane, setMobilePane] = useState("editor"); // problem | editor | video
  const [expandedSubmissionId, setExpandedSubmissionId] = useState(null);
  const [inviteCodeInput, setInviteCodeInput] = useState("");
  const [showProblemPanel, setShowProblemPanel] = useState(() => {
    try {
      return localStorage.getItem("livecodex:layout:problem") !== "false";
    } catch {
      return true;
    }
  });
  const [showVideoPanel, setShowVideoPanel] = useState(() => {
    try {
      return localStorage.getItem("livecodex:layout:video") !== "false";
    } catch {
      return true;
    }
  });
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem("livecodex:layout:problem", String(showProblemPanel));
      localStorage.setItem("livecodex:layout:video", String(showVideoPanel));
    } catch {
      // ignore storage errors
    }
  }, [showProblemPanel, showVideoPanel]);

  const [customInput, setCustomInput] = useState("");
  const [useCustomInput, setUseCustomInput] = useState(false);
  const [showEndModal, setShowEndModal] = useState(false);
  const [showResetModal, setShowResetModal] = useState(false);
  const [showClearBoardModal, setShowClearBoardModal] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  // Private interviewer notes state (host-only)
  const [privateNotes, setPrivateNotes] = useState("");
  const [rating, setRating] = useState({
    problemSolving: 0,
    codeQuality: 0,
    communication: 0,
    recommendation: "",
  });

  const { preferences, updatePreferences } = useEditorPreferences(true);
  const {
    session,
    loadingSession,
    sessionError,
    sessionFetchError,
    refetchSession,
    isHost,
    isParticipant,
    isMember,
    isCompleted,
    needsInviteCode,
    joinWithInviteCode,
    isJoining,
  } = useSessionLifecycle(sessionId, user?.id, urlInviteCode);

  const { data: problemsData } = useProblems();
  const endSessionMutation = useEndSession();
  const switchProblemMutation = useSwitchSessionProblem();
  const saveNotesMutation = useSaveInterviewerNotes();

  const timer = useInterviewTimer({
    startedAt: session?.startedAt,
    durationSeconds: session?.durationSeconds,
    isCompleted,
  });

  // Host-only private notes query
  const { data: notesData } = useInterviewerNotes(sessionId, isHost);
  useEffect(() => {
    if (notesData) {
      setPrivateNotes(notesData.notes || "");
      if (notesData.rating) {
        setRating({
          problemSolving: notesData.rating.problemSolving || 0,
          codeQuality: notesData.rating.codeQuality || 0,
          communication: notesData.rating.communication || 0,
          recommendation: notesData.rating.recommendation || "",
        });
      }
    }
  }, [notesData]);

  // Session submissions history
  const { data: submissionsData, refetch: refetchSubmissions } = useSubmissionHistory(
    { sessionId, limit: 30 },
    Boolean(sessionId && isMember && leftTab === "submissions")
  );

  // Resolve current problem metadata
  const allProblems = useMemo(
    () => problemsData?.problems || Object.values(PROBLEMS),
    [problemsData]
  );

  const problemData = useMemo(() => {
    if (!session) return null;
    if (session.problemId) {
      const byId = allProblems.find((p) => p.id === session.problemId);
      if (byId) return byId;
    }
    return (
      allProblems.find(
        (p) => p.title.toLowerCase() === String(session.problem || "").toLowerCase()
      ) || null
    );
  }, [session, allProblems]);

  // Real-Time Collaborative Yjs Monaco Editor
  const collabUser = useMemo(() => {
    if (!user?.id) return null;
    return {
      id: user.id,
      name: user.fullName || user.firstName || user.username || "Developer",
      role: isHost ? "host" : "participant",
    };
  }, [user?.id, user?.fullName, user?.firstName, user?.username, isHost]);

  const collab = useCollaborativeEditor({
    sessionId,
    enabled: Boolean(sessionId && isMember && !loadingSession),
    readOnly: isCompleted,
    getToken,
    user: collabUser,
    initialLanguage: session?.language || "javascript",
    onSessionEnded: () => {
      toast("Session has been ended by the host. Editor is now read-only.");
      refetchSession();
    },
    onProblemChanged: () => {
      toast.success("Interviewer switched the coding problem.");
      refetchSession();
    },
    onParticipantJoined: (payload) => {
      toast.success(`${payload?.participant?.name || "A participant"} joined the session`);
      refetchSession();
    },
    onSubmissionCreated: (payload) => {
      if (payload?.submittedBy?.clerkId !== user?.id) {
        const verdictLabel = getExecutionStatusMeta(payload?.status).label;
        toast(
          `${payload?.submittedBy?.name || "Participant"} submitted (${payload?.language}): ${verdictLabel} (${payload?.passedTests}/${payload?.totalTests})`
        );
      }
      refetchSubmissions();
    },
    onError: (err) => {
      if (err?.code === "SESSION_READ_ONLY") {
        toast.error(err.message);
      }
    },
    onSaved: () => {
      toast.success("Workspace snapshot saved", { id: "collab-saved" });
    },
  });

  // Stream Video + Chat (stable primitive lifecycle)
  const {
    streamClient,
    call,
    chatClient,
    channel,
    isInitializingCall,
    errorMessage: streamError,
    mediaPermissions,
    unreadCount,
    setChatOpenFlag,
    reconnect: reconnectStream,
  } = useStreamClient(session, loadingSession, isHost, isParticipant);

  // Code Execution & Judging
  const {
    status: execStatus,
    result: execResult,
    lastMode,
    isRunning,
    runCode,
    submitSolution,
    cancelExecution,
  } = useCodeExecution();

  const handleRunCode = useCallback(async () => {
    const code = collab.getCode();
    const res = await runCode({
      language: collab.selectedLanguage,
      code,
      problemId: problemData?.id,
      stdin: customInput,
      useCustomInput: useCustomInput || !problemData?.id,
    });
    if (!res) return;
    if (res.status === "service_unavailable") {
      toast.error(res.stderr || "Code execution service is unavailable");
    }
  }, [collab, runCode, problemData?.id, customInput, useCustomInput]);

  const handleSubmitSolution = useCallback(async () => {
    if (!problemData?.id) {
      toast.error("Select a standard problem to submit against test cases.");
      return;
    }
    const code = collab.getCode();
    const res = await submitSolution({
      language: collab.selectedLanguage,
      code,
      problemId: problemData.id,
      sessionId,
    });
    if (!res) return;
    refetchSubmissions();

    if (res.status === "accepted" && res.success) {
      confetti({ particleCount: 70, spread: 120, origin: { y: 0.6 } });
      toast.success(`Accepted! ${res.passedTests}/${res.totalTests} test cases passed.`);
    } else if (res.status === "service_unavailable") {
      toast.error(res.stderr || "Execution service is unavailable.");
    } else {
      toast.error(
        `${getExecutionStatusMeta(res.status).label} (${res.passedTests}/${res.totalTests} passed)`
      );
    }
  }, [problemData?.id, collab, submitSolution, sessionId, refetchSubmissions]);

  // Global keyboard shortcuts (Ctrl/Cmd+Enter Run, Ctrl/Cmd+Shift+Enter Submit, Ctrl/Cmd+S Save, Escape close popover)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && showShortcuts) {
        setShowShortcuts(false);
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      if (e.key === "Enter" && e.shiftKey) {
        e.preventDefault();
        if (!isRunning) handleSubmitSolution();
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (!isRunning) handleRunCode();
      } else if (e.key.toLowerCase() === "s") {
        e.preventDefault();
        collab.saveNow();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleRunCode, handleSubmitSolution, isRunning, collab, showShortcuts]);

  const handleCopyInvite = () => {
    const query =
      session?.isPrivate && session?.inviteCode
        ? `?code=${encodeURIComponent(session.inviteCode)}`
        : "";
    const url = `${window.location.origin}/session/${sessionId}${query}`;
    navigator.clipboard?.writeText(url);
    toast.success(
      session?.inviteCode
        ? `Invite link copied (Code: ${session.inviteCode})`
        : "Invite link copied"
    );
  };

  const handleSavePrivateNotes = () => {
    saveNotesMutation.mutate(
      { id: sessionId, notes: privateNotes, rating },
      { onSuccess: () => toast.success("Private interviewer notes saved") }
    );
  };

  const handleConfirmEndSession = () => {
    endSessionMutation.mutate(sessionId, {
      onSuccess: () => {
        setShowEndModal(false);
        navigate(`/session/${sessionId}/summary`);
      },
    });
  };

  const handleConfirmResetCode = () => {
    const starter = problemData?.starterCode?.[collab.selectedLanguage] || "";
    collab.resetCode(starter);
    setShowResetModal(false);
    toast.success("Shared editor reset to starter code");
  };

  // Loading & Error States
  if (loadingSession) {
    return (
      <div className="h-screen bg-base-200 text-base-content flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center gap-2.5 text-sm">
          <Loader2Icon className="size-5 animate-spin text-primary" />
          Loading interview workspace...
        </div>
      </div>
    );
  }

  if (sessionError || !session) {
    const errStatus = sessionFetchError?.response?.status;
    return (
      <div className="h-screen bg-base-200 text-base-content flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="card bg-base-100 border-2 border-error/25 shadow-xl max-w-md w-full">
            <div className="card-body items-center text-center space-y-3">
              <AlertCircleIcon className="size-10 text-error" />
              <h1 className="text-lg font-bold">
                {errStatus === 404
                  ? "Session not found"
                  : errStatus === 403
                    ? "Access denied"
                    : "Unable to open session"}
              </h1>
              <p className="text-sm text-base-content/70">
                {sessionFetchError?.response?.data?.message ||
                  "This interview session may have expired or been removed."}
              </p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => refetchSession()}
                  className="btn btn-outline btn-sm"
                >
                  Retry
                </button>
                <Link to="/dashboard" className="btn btn-primary btn-sm">
                  Return to Dashboard
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Private invite-only session gate when non-member opens link without ?code=
  if (needsInviteCode) {
    return (
      <div className="h-screen bg-base-200 text-base-content flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="card bg-base-100 border-2 border-primary/25 shadow-xl max-w-md w-full">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                joinWithInviteCode(inviteCodeInput);
              }}
              className="card-body space-y-4"
            >
              <div className="flex items-center gap-3">
                <div className="size-11 rounded-xl bg-primary/15 border border-primary/30 flex items-center justify-center shrink-0">
                  <LockIcon className="size-5 text-primary" />
                </div>
                <div>
                  <h1 className="text-lg font-bold">Private Interview Session</h1>
                  <p className="text-xs text-base-content/65">
                    Enter the invite code shared by {session.host?.name || "the interviewer"} to
                    join.
                  </p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="private-invite-code-input" className="text-xs font-semibold">
                  Invite Code
                </label>
                <input
                  id="private-invite-code-input"
                  type="text"
                  required
                  value={inviteCodeInput}
                  onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                  placeholder="e.g. ABCD1234"
                  className="input input-bordered w-full font-mono uppercase tracking-wider"
                  autoFocus
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <Link to="/dashboard" className="btn btn-ghost btn-sm">
                  Cancel
                </Link>
                <button
                  type="submit"
                  disabled={!inviteCodeInput.trim() || isJoining}
                  className="btn btn-primary btn-sm gap-1.5"
                >
                  {isJoining && <Loader2Icon className="size-3.5 animate-spin" />}
                  Join Private Session
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    );
  }

  // Session full for third party
  if (!isMember && session.participant) {
    return (
      <div className="h-screen bg-base-200 text-base-content flex flex-col">
        <Navbar />
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="card bg-base-100 border-2 border-warning/30 shadow-xl max-w-md w-full">
            <div className="card-body items-center text-center space-y-3">
              <LockIcon className="size-10 text-warning" />
              <h1 className="text-lg font-bold">Session is full</h1>
              <p className="text-sm text-base-content/70">
                This 1-on-1 interview session already has two participants (host and candidate).
              </p>
              <Link to="/dashboard" className="btn btn-primary btn-sm mt-1">
                Back to Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const syncBadge = (() => {
    switch (collab.connectionStatus) {
      case "connected":
        return { label: "Live Sync", dot: "bg-success", text: "text-success" };
      case "readonly":
        return { label: "Read-only", dot: "bg-base-content/50", text: "text-base-content/70" };
      case "reconnecting":
        return { label: "Reconnecting", dot: "bg-warning animate-pulse", text: "text-warning" };
      case "connecting":
        return { label: "Connecting", dot: "bg-info animate-pulse", text: "text-info" };
      case "error":
        return { label: "Sync Error", dot: "bg-error", text: "text-error" };
      default:
        return { label: "Offline", dot: "bg-base-content/40", text: "text-base-content/60" };
    }
  })();

  // Original-style Problem & Notes Top-Left Carded Panel
  const problemAndNotesPanel = (
    <div className="h-full flex flex-col bg-base-200 min-h-0">
      {/* Signature Problem Header with Host Info, Difficulty & Host End Session */}
      <div className="p-4 sm:p-5 bg-base-100 border-b border-base-300 space-y-3 shrink-0">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold text-base-content truncate">
              {problemData?.title || session.problem || "Coding Session"}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-base-content/65">
              {problemData?.category && <span>{problemData.category}</span>}
              <span className="inline-flex items-center gap-1">
                <UsersIcon className="size-3.5 text-primary" />
                Host:{" "}
                <strong className="text-base-content/90">
                  {session.host?.name || "Host"}
                </strong> • {session.participant ? 2 : 1}/2 participants
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className={getDifficultyBadgeClass(session.difficulty)}>
              {formatDifficulty(session.difficulty)}
            </span>

            {isHost && !isCompleted && (
              <button
                type="button"
                onClick={() => setShowEndModal(true)}
                disabled={endSessionMutation.isPending}
                className="btn btn-error btn-sm gap-1.5"
              >
                {endSessionMutation.isPending ? (
                  <Loader2Icon className="size-3.5 animate-spin" />
                ) : (
                  <LogOutIcon className="size-3.5" />
                )}
                End Session
              </button>
            )}

            {isCompleted && <span className="badge badge-ghost badge-lg">Completed</span>}
          </div>
        </div>

        {/* Workspace Tab Switcher + Host Problem Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div
            role="tablist"
            aria-label="Session workspace tabs"
            className="flex items-center gap-1 overflow-x-auto"
          >
            <button
              type="button"
              role="tab"
              aria-selected={leftTab === "problem"}
              onClick={() => setLeftTab("problem")}
              className={`btn btn-xs ${
                leftTab === "problem" ? "btn-primary" : "btn-ghost text-base-content/70"
              }`}
            >
              Problem
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={leftTab === "shared-notes"}
              onClick={() => setLeftTab("shared-notes")}
              className={`btn btn-xs gap-1 ${
                leftTab === "shared-notes" ? "btn-primary" : "btn-ghost text-base-content/70"
              }`}
            >
              <FileTextIcon className="size-3" />
              Shared Notes
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={leftTab === "whiteboard"}
              onClick={() => setLeftTab("whiteboard")}
              className={`btn btn-xs gap-1 ${
                leftTab === "whiteboard" ? "btn-primary" : "btn-ghost text-base-content/70"
              }`}
            >
              <PenToolIcon className="size-3" />
              Whiteboard
            </button>
            {isHost && (
              <button
                type="button"
                role="tab"
                aria-selected={leftTab === "private-notes"}
                onClick={() => setLeftTab("private-notes")}
                className={`btn btn-xs gap-1 ${
                  leftTab === "private-notes" ? "btn-warning" : "btn-ghost text-base-content/70"
                }`}
              >
                <LockIcon className="size-3" />
                Private Notes
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={leftTab === "submissions"}
              onClick={() => setLeftTab("submissions")}
              className={`btn btn-xs gap-1 ${
                leftTab === "submissions" ? "btn-primary" : "btn-ghost text-base-content/70"
              }`}
            >
              <HistoryIcon className="size-3" />
              History
            </button>
          </div>

          {leftTab === "problem" && isHost && !isCompleted && allProblems.length > 0 && (
            <div className="min-w-[160px] max-w-[220px] flex-1 sm:flex-none">
              <label htmlFor="session-problem-switcher" className="sr-only">
                Switch coding problem
              </label>
              <select
                id="session-problem-switcher"
                value={problemData?.id || ""}
                onChange={(e) => {
                  if (!e.target.value) return;
                  switchProblemMutation.mutate({ id: sessionId, problemId: e.target.value });
                }}
                className="select select-bordered select-xs w-full"
              >
                {allProblems.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({formatDifficulty(p.difficulty)})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Tab Body */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {leftTab === "problem" && (
          <ProblemDescription
            hideHeader
            problem={
              problemData || {
                title: session.problem,
                difficulty: session.difficulty,
                category: "Custom Interview Problem",
                description: {
                  text: "Collaborate in the shared editor below to solve this problem.",
                  notes: [],
                },
                examples: [],
                constraints: [],
              }
            }
          />
        )}

        {leftTab === "shared-notes" && (
          <div className="h-full flex flex-col p-4 space-y-2">
            <div className="flex items-center justify-between text-xs text-base-content/65">
              <span>Shared scratchpad — synced live with all participants</span>
              <span className="font-mono text-[11px]">{collab.sharedNotes.length} chars</span>
            </div>
            <textarea
              value={collab.sharedNotes}
              disabled={collab.isReadOnly}
              onChange={(e) => collab.updateSharedNotes(e.target.value)}
              placeholder="Write algorithm complexity notes, edge cases, or interview prompts here..."
              aria-label="Shared session notes"
              className="textarea textarea-bordered flex-1 w-full bg-base-100 text-sm resize-none"
            />
          </div>
        )}

        {leftTab === "whiteboard" && (
          <WhiteboardPanel
            strokes={collab.whiteboardStrokes}
            isReadOnly={collab.isReadOnly}
            onAddStroke={collab.addWhiteboardStroke}
            onUndoStroke={collab.undoWhiteboardStroke}
            onRequestClear={() => setShowClearBoardModal(true)}
          />
        )}

        {leftTab === "private-notes" && isHost && (
          <div className="h-full overflow-y-auto p-4 space-y-4">
            <div className="alert alert-warning text-xs py-2.5 px-3">
              <LockIcon className="size-3.5 shrink-0" />
              <span>Only visible to you (interviewer). Never sent to the candidate.</span>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="private-notes-input"
                className="text-xs font-semibold text-base-content"
              >
                Evaluation Notes
              </label>
              <textarea
                id="private-notes-input"
                rows={6}
                value={privateNotes}
                onChange={(e) => setPrivateNotes(e.target.value)}
                placeholder="Candidate strengths, hints given, follow-up observations..."
                className="textarea textarea-bordered w-full bg-base-100 text-sm resize-y"
              />
            </div>

            <div className="card bg-base-100 border border-base-300 p-4 space-y-3 text-xs">
              <p className="font-bold text-base-content">Rubric Scores (1–5)</p>
              {[
                { key: "problemSolving", label: "Problem Solving" },
                { key: "codeQuality", label: "Code Quality" },
                { key: "communication", label: "Communication" },
              ].map((item) => (
                <div key={item.key} className="flex items-center justify-between">
                  <span className="text-base-content/75">{item.label}</span>
                  <div className="join">
                    {[1, 2, 3, 4, 5].map((score) => (
                      <button
                        key={score}
                        type="button"
                        onClick={() => setRating((prev) => ({ ...prev, [item.key]: score }))}
                        className={`join-item btn btn-xs font-mono ${
                          rating[item.key] === score ? "btn-warning" : "btn-ghost"
                        }`}
                      >
                        {score}
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              <div className="pt-1 space-y-1">
                <label htmlFor="hire-rec-select" className="text-base-content/75 block font-medium">
                  Recommendation
                </label>
                <select
                  id="hire-rec-select"
                  value={rating.recommendation}
                  onChange={(e) =>
                    setRating((prev) => ({ ...prev, recommendation: e.target.value }))
                  }
                  className="select select-bordered select-sm w-full"
                >
                  <option value="">Not decided</option>
                  <option value="strong_hire">Strong Hire</option>
                  <option value="hire">Hire</option>
                  <option value="lean_hire">Lean Hire</option>
                  <option value="no_hire">No Hire</option>
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSavePrivateNotes}
              disabled={saveNotesMutation.isPending}
              className="btn btn-warning btn-sm w-full gap-1.5"
            >
              <SaveIcon className="size-3.5" />
              {saveNotesMutation.isPending ? "Saving..." : "Save Private Evaluation"}
            </button>
          </div>
        )}

        {leftTab === "submissions" && (
          <div className="h-full overflow-y-auto p-4 space-y-2.5">
            {(submissionsData?.submissions || []).length > 0 ? (
              submissionsData.submissions.map((sub) => {
                const meta = getExecutionStatusMeta(sub.status);
                const isExpanded = expandedSubmissionId === sub._id;
                return (
                  <div
                    key={sub._id}
                    className="rounded-xl bg-base-100 border border-base-300 overflow-hidden text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => setExpandedSubmissionId(isExpanded ? null : sub._id)}
                      className="w-full text-left p-3 space-y-1.5 hover:bg-base-200/60 transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${meta.className}`}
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
                          {sub.userId?.name || "Participant"} • {sub.passedTests}/{sub.totalTests}{" "}
                          passed
                        </span>
                        <span>{new Date(sub.createdAt).toLocaleTimeString()}</span>
                      </div>
                    </button>

                    {isExpanded && sub.code && (
                      <div className="border-t border-base-300 bg-base-300/70 p-3 space-y-2">
                        <pre className="font-mono text-[11px] leading-5 overflow-x-auto max-h-48 whitespace-pre text-base-content">
                          {sub.code}
                        </pre>
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <p className="py-12 text-center text-xs text-base-content/60">
                No submissions in this session yet.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );

  // Nested 70% Code Editor / 30% Output Console (bottom-left on desktop)
  const editorAndOutputContent = (
    <PanelGroup direction="vertical" autoSaveId="livecodex-session-editor-v">
      <Panel defaultSize={70} minSize={30}>
        <CodeEditorPanel
          collaborative
          selectedLanguage={collab.selectedLanguage}
          isReadOnly={collab.isReadOnly}
          isRunning={isRunning}
          isSubmitting={lastMode === "submit"}
          preferences={preferences}
          onUpdatePreferences={updatePreferences}
          onLanguageChange={collab.setLanguage}
          onEditorMount={collab.handleEditorMount}
          onRunCode={handleRunCode}
          onSubmitSolution={problemData ? handleSubmitSolution : undefined}
          onCancelExecution={cancelExecution}
          onRequestReset={() => setShowResetModal(true)}
          onFormatCode={collab.formatEditorCode}
          onDownloadCode={() =>
            downloadSourceCode(session.problem, collab.selectedLanguage, collab.getCode())
          }
          isFullscreen={isFullscreen}
          onToggleFullscreen={() => setIsFullscreen((prev) => !prev)}
          remoteParticipants={collab.remoteParticipants}
        />
      </Panel>

      <PanelResizeHandle className="h-2 bg-base-300 hover:bg-primary transition-colors cursor-row-resize" />

      <Panel defaultSize={30} minSize={18}>
        <OutputPanel
          status={execStatus}
          result={execResult}
          lastMode={lastMode}
          customInput={customInput}
          onCustomInputChange={setCustomInput}
          useCustomInput={useCustomInput}
          onToggleCustomInput={setUseCustomInput}
        />
      </Panel>
    </PanelGroup>
  );

  // Right 50% Video & Chat Panel
  const videoPanelContent = (
    <div className="h-full bg-base-200 p-4 flex flex-col min-h-0 overflow-hidden">
      {isCompleted ? (
        <div className="h-full card bg-base-100 border border-base-300 shadow-sm flex items-center justify-center p-6 text-center">
          <div className="max-w-sm space-y-3">
            <div className="size-16 rounded-full bg-base-200 flex items-center justify-center mx-auto">
              <PhoneOffIcon className="size-8 text-base-content/60" />
            </div>
            <h2 className="text-lg font-bold">Session Completed</h2>
            <p className="text-sm text-base-content/65">
              The video call has ended. Review code snapshots, coding history, notes, and
              submissions in the summary.
            </p>
            <Link to={`/session/${sessionId}/summary`} className="btn btn-primary btn-sm mt-2">
              View Session Summary
            </Link>
          </div>
        </div>
      ) : isInitializingCall ? (
        <div className="h-full flex items-center justify-center">
          <div className="text-center space-y-3">
            <Loader2Icon className="size-10 mx-auto animate-spin text-primary" />
            <p className="text-base font-medium text-base-content/75">
              Connecting to video call...
            </p>
          </div>
        </div>
      ) : !streamClient || !call ? (
        <div className="h-full flex items-center justify-center">
          <div className="card bg-base-100 shadow-xl max-w-md border border-base-300">
            <div className="card-body items-center text-center space-y-2">
              <div className="size-20 bg-error/10 rounded-full flex items-center justify-center mb-2">
                <PhoneOffIcon className="size-10 text-error" />
              </div>
              <h2 className="card-title text-xl">Video Connection Unavailable</h2>
              <p className="text-sm text-base-content/70">
                {streamError ||
                  "Unable to connect to the video call right now. The collaborative editor remains fully active."}
              </p>
              <button
                type="button"
                onClick={reconnectStream}
                className="btn btn-primary btn-sm gap-2 mt-2"
              >
                <RefreshCwIcon className="size-4" />
                Reconnect Call
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="h-full min-h-0">
          <StreamVideo client={streamClient}>
            <StreamCall call={call}>
              <VideoCallUI
                chatClient={chatClient}
                channel={channel}
                mediaPermissions={mediaPermissions}
                unreadCount={unreadCount}
                onChatOpenChange={setChatOpenFlag}
                onReconnect={reconnectStream}
              />
            </StreamCall>
          </StreamVideo>
        </div>
      )}
    </div>
  );

  return (
    <div className="h-screen bg-base-100 text-base-content flex flex-col overflow-hidden">
      <Navbar />

      {/* Slim Session Utility Bar: Sync Status, Timer, Invite, Panel Toggles */}
      <div className="px-4 py-1.5 bg-base-200 border-b border-base-300 flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="badge badge-sm bg-base-100 border-base-300 gap-1.5 py-2.5">
            <span className={`size-2 rounded-full ${syncBadge.dot}`} />
            <span className={`font-medium ${syncBadge.text}`}>{syncBadge.label}</span>
          </span>

          {collab.connectionStatus === "error" || collab.connectionStatus === "reconnecting" ? (
            <button
              type="button"
              onClick={collab.reconnect}
              aria-label="Reconnect collaborative editor"
              className="btn btn-ghost btn-xs text-warning gap-1"
            >
              <WifiOffIcon className="size-3.5" />
              Reconnect Sync
            </button>
          ) : (
            <WifiIcon className="size-3.5 text-success hidden sm:block" aria-hidden="true" />
          )}

          {isCompleted && (
            <span className="hidden md:inline-flex items-center gap-1.5 text-xs text-warning">
              <LockIcon className="size-3.5" />
              Session ended — editor is read-only.
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Interview Timer (Stopwatch & Countdown Presets) */}
          <div
            className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border font-mono text-xs ${
              timer.isTimeUp
                ? "bg-error/15 border-error/40 text-error"
                : timer.isLowWarning
                  ? "bg-warning/15 border-warning/40 text-warning"
                  : "bg-base-100 border-base-300 text-base-content"
            }`}
          >
            <ClockIcon className="size-3.5 opacity-70" />
            <span className="w-12 text-center font-semibold" aria-label="Interview timer">
              {formatDurationSeconds(timer.seconds)}
            </span>
            {!isCompleted && (
              <>
                <button
                  type="button"
                  onClick={timer.toggleRunning}
                  aria-label={timer.running ? "Pause timer" : "Resume timer"}
                  className="btn btn-ghost btn-xs btn-square size-5 min-h-0"
                >
                  {timer.running ? (
                    <PauseIcon className="size-3" />
                  ) : (
                    <PlayIcon className="size-3" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={timer.reset}
                  aria-label="Reset timer"
                  className="btn btn-ghost btn-xs btn-square size-5 min-h-0"
                >
                  <RotateCcwIcon className="size-3" />
                </button>
                <select
                  aria-label="Timer mode"
                  value={timer.mode === "stopwatch" ? "stopwatch" : "countdown"}
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v === "stopwatch") timer.switchToStopwatch();
                    else timer.startCountdown(Number(v));
                  }}
                  className="bg-transparent text-[11px] opacity-75 hover:opacity-100 focus:outline-none ml-0.5 cursor-pointer"
                >
                  <option value="stopwatch" className="bg-base-100 text-base-content">
                    Up
                  </option>
                  <option value="30" className="bg-base-100 text-base-content">
                    30m
                  </option>
                  <option value="45" className="bg-base-100 text-base-content">
                    45m
                  </option>
                  <option value="60" className="bg-base-100 text-base-content">
                    60m
                  </option>
                </select>
              </>
            )}
          </div>

          {/* Copy Invite Link / Code */}
          {!isCompleted && (
            <button
              type="button"
              onClick={handleCopyInvite}
              title={session.inviteCode ? `Invite Code: ${session.inviteCode}` : "Copy invite link"}
              className="btn btn-ghost btn-xs gap-1.5 border border-base-300 bg-base-100"
            >
              <CopyIcon className="size-3.5 text-primary" />
              <span className="hidden sm:inline">
                {session.inviteCode ? `Invite (${session.inviteCode})` : "Invite"}
              </span>
            </button>
          )}

          {/* Keyboard Shortcuts Reference Popover */}
          <div className="relative hidden sm:block">
            <button
              type="button"
              onClick={() => setShowShortcuts((v) => !v)}
              aria-label="Keyboard shortcuts"
              aria-expanded={showShortcuts}
              title="Keyboard shortcuts"
              className={`btn btn-xs btn-square border border-base-300 ${
                showShortcuts ? "btn-primary" : "btn-ghost bg-base-100"
              }`}
            >
              <KeyboardIcon className="size-3.5" />
            </button>
            {showShortcuts && (
              <div
                role="dialog"
                aria-label="Keyboard shortcuts"
                className="absolute right-0 top-8 z-40 w-64 card bg-base-100 border-2 border-primary/25 shadow-2xl p-3.5 text-xs space-y-2"
              >
                <p className="font-bold text-base-content">Keyboard Shortcuts</p>
                <div className="space-y-1.5 text-base-content/80">
                  <div className="flex items-center justify-between">
                    <span>Run Code</span>
                    <kbd className="kbd kbd-xs">Ctrl+Enter</kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Submit Solution</span>
                    <kbd className="kbd kbd-xs">Ctrl+Shift+Enter</kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Save Snapshot</span>
                    <kbd className="kbd kbd-xs">Ctrl+S</kbd>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Close Dialog</span>
                    <kbd className="kbd kbd-xs">Esc</kbd>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Desktop Panel Collapse Controls */}
          <div className="hidden lg:flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowProblemPanel((v) => !v)}
              aria-label={showProblemPanel ? "Collapse problem panel" : "Expand problem panel"}
              title={showProblemPanel ? "Hide problem panel" : "Show problem panel"}
              className="btn btn-ghost btn-xs btn-square border border-base-300 bg-base-100"
            >
              {showProblemPanel ? (
                <PanelTopCloseIcon className="size-3.5" />
              ) : (
                <PanelTopOpenIcon className="size-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => setShowVideoPanel((v) => !v)}
              aria-label={showVideoPanel ? "Collapse video panel" : "Expand video panel"}
              title={showVideoPanel ? "Hide video & chat panel" : "Show video & chat panel"}
              className="btn btn-ghost btn-xs btn-square border border-base-300 bg-base-100"
            >
              {showVideoPanel ? (
                <PanelRightCloseIcon className="size-3.5" />
              ) : (
                <PanelRightOpenIcon className="size-3.5" />
              )}
            </button>
          </div>

          {isCompleted ? (
            <Link to={`/session/${sessionId}/summary`} className="btn btn-primary btn-xs">
              Summary
            </Link>
          ) : !isHost ? (
            <Link to="/dashboard" className="btn btn-ghost btn-xs gap-1 border border-base-300">
              <LogOutIcon className="size-3" />
              Leave
            </Link>
          ) : null}
        </div>
      </div>

      {/* Mobile / Tablet Pane Switcher (< lg) */}
      {!isFullscreen && (
        <div className="lg:hidden flex items-center bg-base-100 border-b border-base-300 px-2 py-1.5 gap-1 shrink-0">
          {[
            { id: "problem", label: "Problem & Notes", icon: FileTextIcon },
            { id: "editor", label: "Code & Output", icon: Code2Icon },
            { id: "video", label: "Video & Chat", icon: VideoIcon },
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

      {/* Main 50/50 Interview Workspace */}
      <div className="flex-1 min-h-0">
        {isFullscreen ? (
          <CodeEditorPanel
            collaborative
            selectedLanguage={collab.selectedLanguage}
            isReadOnly={collab.isReadOnly}
            isRunning={isRunning}
            isSubmitting={lastMode === "submit"}
            preferences={preferences}
            onUpdatePreferences={updatePreferences}
            onLanguageChange={collab.setLanguage}
            onEditorMount={collab.handleEditorMount}
            onRunCode={handleRunCode}
            onSubmitSolution={problemData ? handleSubmitSolution : undefined}
            onCancelExecution={cancelExecution}
            onRequestReset={() => setShowResetModal(true)}
            onFormatCode={collab.formatEditorCode}
            onDownloadCode={() =>
              downloadSourceCode(session.problem, collab.selectedLanguage, collab.getCode())
            }
            isFullscreen
            onToggleFullscreen={() => setIsFullscreen(false)}
            remoteParticipants={collab.remoteParticipants}
          />
        ) : (
          <>
            {/* Desktop Signature 50/50 Horizontal Split (>= lg) */}
            <div className="hidden lg:block h-full">
              <PanelGroup direction="horizontal" autoSaveId="livecodex-session-5050-h">
                {/* LEFT 50% — Problem & Notes (top 45%) + Code Editor & Output (bottom 55%) */}
                <Panel defaultSize={showVideoPanel ? 50 : 100} minSize={30}>
                  {showProblemPanel ? (
                    <PanelGroup direction="vertical" autoSaveId="livecodex-session-left-v">
                      <Panel defaultSize={45} minSize={20}>
                        {problemAndNotesPanel}
                      </Panel>

                      <PanelResizeHandle className="h-2 bg-base-300 hover:bg-primary transition-colors cursor-row-resize" />

                      <Panel defaultSize={55} minSize={25}>
                        {editorAndOutputContent}
                      </Panel>
                    </PanelGroup>
                  ) : (
                    editorAndOutputContent
                  )}
                </Panel>

                {showVideoPanel && (
                  <>
                    <PanelResizeHandle className="w-2 bg-base-300 hover:bg-primary transition-colors cursor-col-resize" />

                    {/* RIGHT 50% — HD Video Call & Slide-Out Session Chat */}
                    <Panel defaultSize={50} minSize={30}>
                      {videoPanelContent}
                    </Panel>
                  </>
                )}
              </PanelGroup>
            </div>

            {/* Mobile / Tablet Active Pane (< lg) */}
            <div className="lg:hidden h-full">
              {mobilePane === "problem" && problemAndNotesPanel}
              {mobilePane === "editor" && editorAndOutputContent}
              {mobilePane === "video" && videoPanelContent}
            </div>
          </>
        )}
      </div>

      {/* End Session Confirmation Modal */}
      <ConfirmModal
        isOpen={showEndModal}
        title="End this interview session?"
        description="Ending the session will terminate the video call, lock the collaborative editor to read-only for all participants, and save the final summary."
        confirmLabel="End Session"
        variant="danger"
        isPending={endSessionMutation.isPending}
        onCancel={() => setShowEndModal(false)}
        onConfirm={handleConfirmEndSession}
      />

      {/* Explicit Confirmation Before Clearing Shared Whiteboard */}
      <ConfirmModal
        isOpen={showClearBoardModal}
        title="Clear shared whiteboard for everyone?"
        description="This will erase all diagrams and strokes on the collaborative whiteboard for all participants."
        confirmLabel="Clear Whiteboard"
        variant="danger"
        onCancel={() => setShowClearBoardModal(false)}
        onConfirm={() => {
          collab.clearWhiteboard();
          setShowClearBoardModal(false);
          toast.success("Whiteboard cleared");
        }}
      />

      {/* Explicit Confirmation Before Resetting Shared Code */}
      <ConfirmModal
        isOpen={showResetModal}
        title="Reset shared code for everyone?"
        description={`This will replace the collaborative ${collab.selectedLanguage} buffer with the starter template for all connected participants.`}
        confirmLabel="Reset Shared Code"
        variant="danger"
        onCancel={() => setShowResetModal(false)}
        onConfirm={handleConfirmResetCode}
      />
    </div>
  );
}

export default SessionPage;
