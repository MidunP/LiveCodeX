import {
  AlertCircleIcon,
  ArrowRightIcon,
  Code2Icon,
  CopyIcon,
  CrownIcon,
  LockIcon,
  RefreshCwIcon,
  SearchIcon,
  SparklesIcon,
  UsersIcon,
  ZapIcon,
} from "lucide-react";
import { Link } from "react-router";
import toast from "react-hot-toast";
import { formatDifficulty, getDifficultyBadgeClass } from "../lib/utils";

function ActiveSessions({
  sessions = [],
  isLoading,
  isError,
  onRetry,
  isUserInSession,
  onCreateSession,
  search,
  onSearchChange,
  difficulty,
  onDifficultyChange,
}) {
  const handleCopyInvite = (session) => {
    const query =
      session.isPrivate && session.inviteCode
        ? `?code=${encodeURIComponent(session.inviteCode)}`
        : "";
    const url = `${window.location.origin}/session/${session._id}${query}`;
    navigator.clipboard?.writeText(url);
    toast.success(
      session.inviteCode ? `Invite link copied (Code: ${session.inviteCode})` : "Invite link copied"
    );
  };

  return (
    <div className="lg:col-span-2 card bg-base-100 border-2 border-primary/20 hover:border-primary/30 h-full">
      <div className="card-body">
        {/* HEADER */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gradient-to-br from-primary to-secondary rounded-xl">
              <ZapIcon className="size-5 text-white" />
            </div>
            <h2 className="text-2xl font-black">Live Sessions</h2>
          </div>

          <div className="flex items-center gap-2">
            <div className="size-2 bg-success rounded-full" />
            <span className="text-sm font-medium text-success">{sessions.length} active</span>
          </div>
        </div>

        {/* SEARCH & FILTERS */}
        {onSearchChange && (
          <div className="flex flex-col sm:flex-row gap-3 mb-4">
            <label className="input input-bordered input-sm flex items-center gap-2 flex-1">
              <SearchIcon className="size-4 opacity-60" />
              <input
                type="search"
                value={search}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search by problem name..."
                aria-label="Search sessions"
                className="grow"
              />
            </label>
            <div className="join" role="group" aria-label="Difficulty filter">
              {["", "easy", "medium", "hard"].map((level) => (
                <button
                  key={level || "all"}
                  type="button"
                  onClick={() => onDifficultyChange(level)}
                  className={`join-item btn btn-sm capitalize ${
                    difficulty === level ? "btn-primary" : "btn-ghost"
                  }`}
                >
                  {level || "All"}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* SESSIONS LIST */}
        <div className="space-y-3 max-h-[400px] overflow-y-auto pr-2">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="skeleton h-24 w-full" />
              ))}
            </div>
          ) : isError ? (
            <div className="text-center py-12 space-y-3">
              <AlertCircleIcon className="size-8 text-error mx-auto" />
              <p className="text-sm opacity-70">Failed to load active sessions.</p>
              {onRetry && (
                <button type="button" onClick={onRetry} className="btn btn-sm btn-outline gap-1.5">
                  <RefreshCwIcon className="size-3.5" />
                  Retry
                </button>
              )}
            </div>
          ) : sessions.length > 0 ? (
            sessions.map((session) => {
              const member = isUserInSession(session);
              const isFull = Boolean(session.participant) && !member;

              return (
                <div
                  key={session._id}
                  className="card bg-base-200 border-2 border-base-300 hover:border-primary/50"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5">
                    {/* LEFT SIDE */}
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                      <div className="relative size-14 rounded-xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shrink-0">
                        <Code2Icon className="size-7 text-white" />
                        <div className="absolute -top-1 -right-1 size-4 bg-success rounded-full border-2 border-base-100" />
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          <h3 className="font-bold text-lg truncate">{session.problem}</h3>
                          <span
                            className={`${getDifficultyBadgeClass(session.difficulty)} badge-sm`}
                          >
                            {formatDifficulty(session.difficulty)}
                          </span>
                          {session.isPrivate && (
                            <span className="badge badge-sm badge-neutral gap-1">
                              <LockIcon className="size-2.5" />
                              Private
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-sm opacity-80">
                          <div className="flex items-center gap-1.5">
                            <CrownIcon className="size-4" />
                            <span className="font-medium">{session.host?.name || "Host"}</span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <UsersIcon className="size-4" />
                            <span className="text-xs">{session.participant ? "2/2" : "1/2"}</span>
                          </div>
                          {isFull ? (
                            <span className="badge badge-error badge-sm">FULL</span>
                          ) : (
                            <span className="badge badge-success badge-sm">OPEN</span>
                          )}
                          {session.inviteCode && member && (
                            <span className="font-mono text-xs text-primary">
                              Code: {session.inviteCode}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ACTIONS */}
                    <div className="flex items-center gap-2 shrink-0">
                      {member && (
                        <button
                          type="button"
                          onClick={() => handleCopyInvite(session)}
                          title="Copy invite link"
                          aria-label={`Copy invite link for ${session.problem}`}
                          className="btn btn-ghost btn-sm gap-1.5"
                        >
                          <CopyIcon className="size-4" />
                          <span className="hidden md:inline">Invite</span>
                        </button>
                      )}

                      {isFull ? (
                        <button type="button" className="btn btn-disabled btn-sm">
                          Full
                        </button>
                      ) : (
                        <Link
                          to={`/session/${session._id}`}
                          className="btn btn-primary btn-sm gap-2"
                        >
                          {member ? "Resume" : "Join"}
                          <ArrowRightIcon className="size-4" />
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-16">
              <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-primary/20 to-secondary/20 rounded-3xl flex items-center justify-center">
                <SparklesIcon className="w-10 h-10 text-primary/50" />
              </div>
              <p className="text-lg font-semibold opacity-70 mb-1">No active sessions</p>
              <p className="text-sm opacity-50 mb-4">Be the first to create one!</p>
              {onCreateSession && (
                <button type="button" onClick={onCreateSession} className="btn btn-primary btn-sm">
                  Create First Session
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
export default ActiveSessions;
