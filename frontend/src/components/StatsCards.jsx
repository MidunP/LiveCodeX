import { CheckCircle2Icon, TrophyIcon, UsersIcon } from "lucide-react";

function StatsCards({
  activeSessionsCount = 0,
  recentSessionsCount = 0,
  solvedCount = 0,
  totalProblems = 0,
  acceptanceRate = 0,
  solvedByDifficulty = { easy: 0, medium: 0, hard: 0 },
  isLoading = false,
}) {
  const skeleton = <div className="skeleton h-10 w-20 mb-1" />;
  const progressPercent = totalProblems > 0 ? Math.round((solvedCount / totalProblems) * 100) : 0;

  return (
    <div className="lg:col-span-1 grid grid-cols-1 gap-6">
      {/* Active Count */}
      <div className="card bg-base-100 border-2 border-primary/20 hover:border-primary/40 transition-colors">
        <div className="card-body">
          <div className="flex items-center justify-between mb-3">
            <div className="p-3 bg-primary/10 rounded-2xl">
              <UsersIcon className="w-7 h-7 text-primary" />
            </div>
            <div className="badge badge-primary">Live</div>
          </div>
          {isLoading ? (
            skeleton
          ) : (
            <div className="text-4xl font-black mb-1">{activeSessionsCount}</div>
          )}
          <div className="text-sm opacity-60">Active Sessions</div>
        </div>
      </div>

      {/* Completed Count */}
      <div className="card bg-base-100 border-2 border-secondary/20 hover:border-secondary/40 transition-colors">
        <div className="card-body">
          <div className="flex items-center justify-between mb-3">
            <div className="p-3 bg-secondary/10 rounded-2xl">
              <TrophyIcon className="w-7 h-7 text-secondary" />
            </div>
          </div>
          {isLoading ? (
            skeleton
          ) : (
            <div className="text-4xl font-black mb-1">{recentSessionsCount}</div>
          )}
          <div className="text-sm opacity-60">Total Sessions</div>
        </div>
      </div>

      {/* Practice Progress with Easy / Medium / Hard Breakdown */}
      <div className="card bg-base-100 border-2 border-accent/20 hover:border-accent/40 transition-colors">
        <div className="card-body space-y-2">
          <div className="flex items-center justify-between mb-1">
            <div className="p-3 bg-accent/10 rounded-2xl">
              <CheckCircle2Icon className="w-7 h-7 text-accent" />
            </div>
            <div className="badge badge-outline">{acceptanceRate}% accepted</div>
          </div>
          {isLoading ? (
            skeleton
          ) : (
            <>
              <div className="text-4xl font-black">
                {solvedCount}
                {totalProblems > 0 && (
                  <span className="text-xl font-bold opacity-50">/{totalProblems}</span>
                )}
              </div>
              <div className="text-sm opacity-60">Problems Solved</div>

              {totalProblems > 0 && (
                <div className="pt-2 space-y-2">
                  <progress
                    className="progress progress-primary w-full h-2"
                    value={progressPercent}
                    max="100"
                    aria-label={`${progressPercent}% of problems solved`}
                  />
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-success">Easy: {solvedByDifficulty?.easy ?? 0}</span>
                    <span className="text-warning">Med: {solvedByDifficulty?.medium ?? 0}</span>
                    <span className="text-error">Hard: {solvedByDifficulty?.hard ?? 0}</span>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default StatsCards;
