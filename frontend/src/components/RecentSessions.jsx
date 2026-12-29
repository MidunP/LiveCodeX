import {
  AlertCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ClockIcon,
  Code2Icon,
  FileTextIcon,
  RefreshCwIcon,
  TrophyIcon,
  UsersIcon,
} from "lucide-react";
import { Link } from "react-router";
import { formatDistanceToNow } from "date-fns";
import { formatDifficulty, formatDurationSeconds, getDifficultyBadgeClass } from "../lib/utils";

function RecentSessions({ sessions = [], isLoading, isError, onRetry, pagination, onPageChange }) {
  return (
    <div className="card bg-base-100 border-2 border-accent/20 hover:border-accent/30 mt-8">
      <div className="card-body">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-2 bg-gradient-to-br from-accent to-secondary rounded-xl">
            <ClockIcon className="w-5 h-5 text-white" />
          </div>
          <h2 className="text-2xl font-black">Your Past Sessions</h2>
          {pagination?.total !== undefined && (
            <span className="badge badge-outline">{pagination.total}</span>
          )}
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((n) => (
              <div key={n} className="skeleton h-40 w-full" />
            ))}
          </div>
        ) : isError ? (
          <div className="text-center py-12 space-y-3">
            <AlertCircleIcon className="size-8 text-error mx-auto" />
            <p className="text-sm opacity-70">Failed to load session history.</p>
            {onRetry && (
              <button type="button" onClick={onRetry} className="btn btn-sm btn-outline gap-1.5">
                <RefreshCwIcon className="size-3.5" />
                Retry
              </button>
            )}
          </div>
        ) : sessions.length > 0 ? (
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sessions.map((session) => (
                <Link
                  key={session._id}
                  to={`/session/${session._id}/summary`}
                  className="card relative bg-base-200 border border-base-300 hover:border-primary/40 transition-colors"
                >
                  <div className="card-body p-5">
                    <div className="flex items-start gap-3 mb-4">
                      <div className="w-12 h-12 rounded-xl flex items-center justify-center bg-gradient-to-br from-primary to-secondary shrink-0">
                        <Code2Icon className="w-6 h-6 text-white" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-bold text-base mb-1 truncate">{session.problem}</h3>
                        <span className={`${getDifficultyBadgeClass(session.difficulty)} badge-sm`}>
                          {formatDifficulty(session.difficulty)}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-2 text-sm opacity-80 mb-4">
                      <div className="flex items-center gap-2">
                        <ClockIcon className="w-4 h-4" />
                        <span>
                          {session.durationSeconds > 0
                            ? formatDurationSeconds(session.durationSeconds)
                            : formatDistanceToNow(new Date(session.createdAt), {
                                addSuffix: true,
                              })}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <UsersIcon className="w-4 h-4" />
                        <span>{session.participant ? "2 participants" : "1 participant"}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-base-300">
                      <span className="text-xs font-semibold opacity-80 uppercase">
                        {session.status}
                      </span>
                      <span className="text-xs text-primary font-medium inline-flex items-center gap-1">
                        <FileTextIcon className="size-3.5" />
                        Review Summary
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {pagination && pagination.totalPages > 1 && onPageChange && (
              <div className="mt-6 flex items-center justify-between text-sm">
                <span className="opacity-60">
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <div className="join">
                  <button
                    type="button"
                    disabled={pagination.page <= 1}
                    onClick={() => onPageChange(pagination.page - 1)}
                    className="join-item btn btn-sm"
                  >
                    <ChevronLeftIcon className="size-4" />
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => onPageChange(pagination.page + 1)}
                    className="join-item btn btn-sm"
                  >
                    Next
                    <ChevronRightIcon className="size-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="text-center py-16">
            <div className="w-20 h-20 mx-auto mb-4 bg-gradient-to-br from-accent/20 to-secondary/20 rounded-3xl flex items-center justify-center">
              <TrophyIcon className="w-10 h-10 text-accent/50" />
            </div>
            <p className="text-lg font-semibold opacity-70 mb-1">No sessions yet</p>
            <p className="text-sm opacity-50">Start your coding journey today!</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default RecentSessions;
