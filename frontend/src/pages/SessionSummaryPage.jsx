import { useState } from "react";
import { Link, useParams } from "react-router";
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClockIcon,
  Code2Icon,
  CopyIcon,
  DownloadIcon,
  FileTextIcon,
  HistoryIcon,
  Loader2Icon,
  LockIcon,
  UsersIcon,
  XCircleIcon,
} from "lucide-react";
import Navbar from "../components/Navbar";
import { useSessionSummary } from "../hooks/useSessions";
import {
  downloadSourceCode,
  formatDifficulty,
  formatDurationSeconds,
  getDifficultyBadgeClass,
  getExecutionStatusMeta,
} from "../lib/utils";

function SessionSummaryPage() {
  const { id } = useParams();
  const { data, isLoading, isError, error } = useSessionSummary(id);
  const [selectedLang, setSelectedLang] = useState(null);
  const [codeTab, setCodeTab] = useState("snapshots"); // snapshots | history | submission
  const [selectedHistoryIdx, setSelectedHistoryIdx] = useState(0);
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [copiedCode, setCopiedCode] = useState(false);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-base-200 text-base-content">
        <Navbar />
        <div className="max-w-5xl mx-auto p-12 flex items-center justify-center gap-2.5 text-sm text-base-content/70">
          <Loader2Icon className="size-5 animate-spin text-primary" />
          Loading session summary...
        </div>
      </div>
    );
  }

  if (isError || !data?.session) {
    return (
      <div className="min-h-screen bg-base-200 text-base-content">
        <Navbar />
        <div className="max-w-lg mx-auto px-4 py-16">
          <div className="card bg-base-100 border-2 border-error/25 shadow-xl">
            <div className="card-body items-center text-center space-y-3">
              <AlertCircleIcon className="size-10 text-error" />
              <h1 className="text-lg font-bold">Unable to load session summary</h1>
              <p className="text-sm text-base-content/70">
                {error?.response?.data?.message || "You may not have access to this session."}
              </p>
              <Link to="/dashboard" className="btn btn-primary btn-sm gap-1.5 mt-2">
                <ArrowLeftIcon className="size-4" />
                Back to Dashboard
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const {
    session,
    codeSnapshots = {},
    codeHistory = [],
    sharedNotes = "",
    submissions = [],
    activeLanguage,
  } = data;

  const languages = Object.keys(codeSnapshots);
  const viewingLang =
    selectedLang || (languages.includes(activeLanguage) ? activeLanguage : languages[0]);
  const snapshotCode = viewingLang ? codeSnapshots[viewingLang] : "";
  const activeHistoryEntry = codeHistory[selectedHistoryIdx] || null;

  const displayedCode =
    codeTab === "submission" && selectedSubmission
      ? selectedSubmission.code
      : codeTab === "history" && activeHistoryEntry
        ? activeHistoryEntry.code
        : snapshotCode;

  const displayedLanguage =
    codeTab === "submission" && selectedSubmission
      ? selectedSubmission.language
      : codeTab === "history" && activeHistoryEntry
        ? activeHistoryEntry.language
        : viewingLang || "javascript";

  return (
    <div className="min-h-screen bg-base-200 text-base-content">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1.5">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-1.5 text-xs text-base-content/65 hover:text-primary transition-colors"
            >
              <ArrowLeftIcon className="size-3.5" />
              Back to Dashboard
            </Link>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-bold">{session.problem}</h1>
              <span className={getDifficultyBadgeClass(session.difficulty)}>
                {formatDifficulty(session.difficulty)}
              </span>
              <span className="badge badge-neutral badge-sm uppercase">{session.status}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-base-content/75">
            <span className="badge badge-lg bg-base-100 border-base-300 gap-1.5">
              <ClockIcon className="size-3.5 text-primary" />
              Duration:{" "}
              <strong className="font-mono">
                {formatDurationSeconds(session.durationSeconds)}
              </strong>
            </span>
            <span className="badge badge-lg bg-base-100 border-base-300 gap-1.5">
              <UsersIcon className="size-3.5 text-secondary" />
              {session.host?.name} {session.participant ? `• ${session.participant.name}` : ""}
            </span>
          </div>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Code Snapshot & Candidate Coding History Viewer */}
          <section className="lg:col-span-2 card bg-base-100 border border-base-300 shadow-lg overflow-hidden flex flex-col">
            <div className="px-4 py-3 bg-base-100 border-b border-base-300 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCodeTab("snapshots")}
                  className={`btn btn-xs gap-1.5 ${
                    codeTab === "snapshots" ? "btn-primary" : "btn-ghost"
                  }`}
                >
                  <Code2Icon className="size-3.5" />
                  Final Code
                </button>
                <button
                  type="button"
                  onClick={() => setCodeTab("history")}
                  className={`btn btn-xs gap-1.5 ${
                    codeTab === "history" ? "btn-secondary" : "btn-ghost"
                  }`}
                >
                  <HistoryIcon className="size-3.5" />
                  Coding History ({codeHistory.length})
                </button>
                {selectedSubmission && (
                  <button
                    type="button"
                    onClick={() => setCodeTab("submission")}
                    className={`btn btn-xs ${
                      codeTab === "submission" ? "btn-accent" : "btn-ghost"
                    }`}
                  >
                    Submission Code
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                {codeTab === "snapshots" &&
                  languages.map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setSelectedLang(lang)}
                      className={`btn btn-xs font-mono ${
                        viewingLang === lang ? "btn-primary btn-outline" : "btn-ghost"
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                {displayedCode && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(displayedCode);
                        setCopiedCode(true);
                        setTimeout(() => setCopiedCode(false), 1500);
                      }}
                      className="btn btn-xs btn-ghost border border-base-300 gap-1"
                    >
                      {copiedCode ? (
                        <>
                          <CheckIcon className="size-3.5 text-success" />
                          Copied
                        </>
                      ) : (
                        <>
                          <CopyIcon className="size-3.5" />
                          Copy
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadSourceCode(session.problem, displayedLanguage, displayedCode)
                      }
                      className="btn btn-xs btn-outline gap-1"
                    >
                      <DownloadIcon className="size-3.5" />
                      Download
                    </button>
                  </>
                )}
              </div>
            </div>

            {codeTab === "history" && codeHistory.length > 0 && (
              <div className="px-4 py-2 bg-base-200 border-b border-base-300 flex items-center gap-2 overflow-x-auto">
                {codeHistory.map((entry, idx) => (
                  <button
                    key={`${entry.savedAt}-${idx}`}
                    type="button"
                    onClick={() => setSelectedHistoryIdx(idx)}
                    className={`btn btn-xs font-mono whitespace-nowrap ${
                      selectedHistoryIdx === idx ? "btn-secondary" : "btn-ghost bg-base-100"
                    }`}
                  >
                    #{codeHistory.length - idx} • {entry.language} •{" "}
                    {new Date(entry.savedAt).toLocaleTimeString()}
                  </button>
                ))}
              </div>
            )}

            <div className="p-4 bg-base-300 overflow-x-auto flex-1">
              {displayedCode ? (
                <pre className="font-mono text-xs leading-6 text-base-content whitespace-pre">
                  {displayedCode}
                </pre>
              ) : (
                <p className="text-xs text-base-content/60 py-10 text-center">
                  No code snapshot was persisted for this view.
                </p>
              )}
            </div>
          </section>

          {/* Notes & Submissions Sidebar */}
          <div className="space-y-6">
            <section className="card bg-base-100 border border-base-300 shadow-sm">
              <div className="card-body p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-bold">
                  <FileTextIcon className="size-4 text-secondary" />
                  Shared Session Notes
                </div>
                <p className="text-xs text-base-content/85 whitespace-pre-wrap leading-relaxed">
                  {sharedNotes || "No shared notes were recorded."}
                </p>
              </div>
            </section>

            {session.role === "host" && (
              <section className="card bg-base-100 border-2 border-warning/30 shadow-sm">
                <div className="card-body p-4 space-y-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-warning">
                    <LockIcon className="size-4" />
                    Private Interviewer Notes
                  </div>
                  <p className="text-xs text-base-content/85 whitespace-pre-wrap leading-relaxed">
                    {session.interviewerNotes || "No private interviewer notes recorded."}
                  </p>
                  {session.interviewerRating && (
                    <div className="pt-2 border-t border-base-300 grid grid-cols-2 gap-2 text-[11px] text-base-content/70">
                      <div>Problem Solving: {session.interviewerRating.problemSolving || 0}/5</div>
                      <div>Code Quality: {session.interviewerRating.codeQuality || 0}/5</div>
                      <div>Communication: {session.interviewerRating.communication || 0}/5</div>
                      <div className="capitalize">
                        Decision:{" "}
                        {(session.interviewerRating.recommendation || "—").replace(/_/g, " ")}
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            <section className="card bg-base-100 border border-base-300 shadow-sm">
              <div className="card-body p-4 space-y-3">
                <h2 className="text-sm font-bold">Submissions ({submissions.length})</h2>
                {submissions.length > 0 ? (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {submissions.map((sub) => {
                      const meta = getExecutionStatusMeta(sub.status);
                      const isSelected =
                        selectedSubmission?._id === sub._id && codeTab === "submission";
                      return (
                        <button
                          key={sub._id}
                          type="button"
                          onClick={() => {
                            setSelectedSubmission(sub);
                            setCodeTab("submission");
                          }}
                          className={`w-full text-left p-2.5 rounded-lg border text-xs space-y-1 transition-colors ${
                            isSelected
                              ? "bg-primary/15 border-primary/50"
                              : "bg-base-200 border-base-300 hover:border-primary/40"
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${meta.className}`}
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
                              {sub.passedTests}/{sub.totalTests} tests
                            </span>
                            <span>{sub.userId?.name || "Participant"}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-base-content/60">
                    No submissions recorded in this session.
                  </p>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

export default SessionSummaryPage;
