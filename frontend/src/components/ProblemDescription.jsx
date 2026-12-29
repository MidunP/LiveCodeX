import { useState } from "react";
import { BookmarkIcon, CheckIcon, CopyIcon } from "lucide-react";
import { formatDifficulty, getDifficultyBadgeClass } from "../lib/utils";

function ProblemDescription({
  problem,
  currentProblemId,
  onProblemChange,
  allProblems = [],
  isBookmarked = false,
  onToggleBookmark,
  canSwitchProblem = true,
  hideHeader = false,
}) {
  const [copiedIdx, setCopiedIdx] = useState(null);

  if (!problem) {
    return (
      <div className="h-full p-6 text-sm text-base-content/60 bg-base-200">
        No problem selected for this workspace.
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto bg-base-200">
      {/* Header Section (shown in Practice mode; SessionPage renders its own session header) */}
      {!hideHeader && (
        <div className="p-6 bg-base-100 border-b border-base-300">
          <div className="flex items-start justify-between gap-3 mb-2">
            <h1 className="text-2xl sm:text-3xl font-bold text-base-content leading-tight">
              {problem.title}
            </h1>
            <div className="flex items-center gap-2 shrink-0">
              <span className={getDifficultyBadgeClass(problem.difficulty)}>
                {formatDifficulty(problem.difficulty)}
              </span>
              {onToggleBookmark && (
                <button
                  type="button"
                  onClick={onToggleBookmark}
                  aria-label={isBookmarked ? "Remove bookmark" : "Bookmark problem"}
                  className={`btn btn-sm btn-square ${
                    isBookmarked ? "btn-warning btn-outline" : "btn-ghost"
                  }`}
                >
                  <BookmarkIcon className={`size-4 ${isBookmarked ? "fill-current" : ""}`} />
                </button>
              )}
            </div>
          </div>
          <p className="text-sm text-base-content/65">{problem.category}</p>

          {canSwitchProblem && allProblems.length > 0 && onProblemChange && (
            <div className="mt-4">
              <label htmlFor="problem-switcher" className="sr-only">
                Switch coding problem
              </label>
              <select
                id="problem-switcher"
                className="select select-bordered select-sm w-full"
                value={currentProblemId}
                onChange={(e) => onProblemChange(e.target.value)}
              >
                {allProblems.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} - {formatDifficulty(p.difficulty)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
      )}

      <div className="p-5 space-y-5">
        {/* Problem Description Card */}
        <div className="bg-base-100 rounded-xl shadow-sm p-5 border border-base-300">
          <h2 className="text-lg font-bold text-base-content mb-3">Description</h2>
          <div className="space-y-3 text-sm sm:text-base leading-relaxed text-base-content/90">
            <p>{problem.description?.text}</p>
            {problem.description?.notes?.map((note, idx) => (
              <p key={idx} className="text-base-content/75">
                {note}
              </p>
            ))}
          </div>
        </div>

        {/* Examples Card */}
        {problem.examples?.length > 0 && (
          <div className="bg-base-100 rounded-xl shadow-sm p-5 border border-base-300">
            <h2 className="text-lg font-bold mb-4 text-base-content">Examples</h2>
            <div className="space-y-4">
              {problem.examples.map((example, idx) => (
                <div key={idx}>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="badge badge-sm badge-neutral">{idx + 1}</span>
                      <p className="font-semibold text-sm text-base-content">Example {idx + 1}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(example.input || "");
                        setCopiedIdx(idx);
                        setTimeout(() => setCopiedIdx((cur) => (cur === idx ? null : cur)), 1500);
                      }}
                      aria-label={`Copy example ${idx + 1} input`}
                      title="Copy example input"
                      className="btn btn-ghost btn-xs gap-1 text-base-content/65"
                    >
                      {copiedIdx === idx ? (
                        <>
                          <CheckIcon className="size-3 text-success" />
                          Copied
                        </>
                      ) : (
                        <>
                          <CopyIcon className="size-3" />
                          Copy Input
                        </>
                      )}
                    </button>
                  </div>
                  <div className="bg-base-200 rounded-lg p-4 font-mono text-xs sm:text-sm space-y-1.5 border border-base-300">
                    <div className="flex gap-2">
                      <span className="text-primary font-bold min-w-[70px]">Input:</span>
                      <span className="break-all">{example.input}</span>
                    </div>
                    <div className="flex gap-2">
                      <span className="text-secondary font-bold min-w-[70px]">Output:</span>
                      <span className="break-all">{example.output}</span>
                    </div>
                    {example.explanation && (
                      <div className="pt-2 border-t border-base-300 mt-2">
                        <span className="text-base-content/65 font-sans text-xs">
                          <span className="font-semibold text-base-content/85">Explanation:</span>{" "}
                          {example.explanation}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Constraints Card */}
        {problem.constraints?.length > 0 && (
          <div className="bg-base-100 rounded-xl shadow-sm p-5 border border-base-300">
            <h2 className="text-lg font-bold mb-3 text-base-content">Constraints</h2>
            <ul className="space-y-2 text-base-content/90">
              {problem.constraints.map((constraint, idx) => (
                <li key={idx} className="flex gap-2 items-start">
                  <span className="text-primary font-bold">•</span>
                  <code className="text-xs sm:text-sm font-mono bg-base-200 px-2 py-0.5 rounded border border-base-300">
                    {constraint}
                  </code>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export default ProblemDescription;
