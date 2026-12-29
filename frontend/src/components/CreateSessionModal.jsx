import { useEffect } from "react";
import { Code2Icon, LoaderIcon, PlusIcon, ShuffleIcon } from "lucide-react";
import { LANGUAGE_CONFIG, PROBLEMS } from "../data/problems";
import { formatDifficulty } from "../lib/utils";

function CreateSessionModal({
  isOpen,
  onClose,
  roomConfig,
  setRoomConfig,
  onCreateRoom,
  isCreating,
  availableProblems,
}) {
  const problems = availableProblems?.length ? availableProblems : Object.values(PROBLEMS);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !isCreating) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, isCreating, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="modal modal-open"
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-session-title"
    >
      <div className="modal-box max-w-2xl">
        <h3 id="create-session-title" className="font-bold text-2xl mb-6">
          Create New Session
        </h3>

        <div className="space-y-6">
          {/* PROBLEM SELECTION */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="session-problem-select" className="label py-0">
                <span className="label-text font-semibold">
                  Select Problem <span className="text-error">*</span>
                </span>
              </label>
              <button
                type="button"
                onClick={() => {
                  const candidates = problems.filter((p) => p.id !== roomConfig.problemId);
                  const pool = candidates.length > 0 ? candidates : problems;
                  const random = pool[Math.floor(Math.random() * pool.length)];
                  if (!random) return;
                  setRoomConfig((prev) => ({
                    ...prev,
                    problemId: random.id,
                    problem: random.title,
                    difficulty: random.difficulty.toLowerCase(),
                  }));
                }}
                className="btn btn-ghost btn-xs gap-1.5 text-primary"
              >
                <ShuffleIcon className="size-3.5" />
                Pick Random
              </button>
            </div>

            <select
              id="session-problem-select"
              className="select w-full"
              value={roomConfig.problemId || ""}
              onChange={(e) => {
                const selected = problems.find((p) => p.id === e.target.value);
                if (!selected) return;
                setRoomConfig((prev) => ({
                  ...prev,
                  problemId: selected.id,
                  problem: selected.title,
                  difficulty: selected.difficulty.toLowerCase(),
                }));
              }}
            >
              <option value="" disabled>
                Choose a coding problem...
              </option>
              {problems.map((problem) => (
                <option key={problem.id} value={problem.id}>
                  {problem.title} ({formatDifficulty(problem.difficulty)})
                </option>
              ))}
            </select>
          </div>

          {/* LANGUAGE */}
          <div className="space-y-2">
            <label htmlFor="session-language-select" className="label">
              <span className="label-text font-semibold">Starting Language</span>
            </label>
            <select
              id="session-language-select"
              className="select w-full"
              value={roomConfig.language || "javascript"}
              onChange={(e) => setRoomConfig((prev) => ({ ...prev, language: e.target.value }))}
            >
              {Object.values(LANGUAGE_CONFIG).map((lang) => (
                <option key={lang.id} value={lang.id}>
                  {lang.name}
                </option>
              ))}
            </select>
          </div>

          {/* PRIVATE TOGGLE */}
          <label className="label cursor-pointer justify-start gap-3 rounded-lg bg-base-200 p-3">
            <input
              type="checkbox"
              className="toggle toggle-primary"
              checked={Boolean(roomConfig.isPrivate)}
              onChange={(e) => setRoomConfig((prev) => ({ ...prev, isPrivate: e.target.checked }))}
            />
            <span>
              <span className="label-text font-semibold block">Private invite-only session</span>
              <span className="label-text-alt opacity-70">
                Hidden from Live Sessions. Candidates join via the invite link or code.
              </span>
            </span>
          </label>

          {/* ROOM SUMMARY */}
          {roomConfig.problem && (
            <div className="alert alert-success">
              <Code2Icon className="size-5" />
              <div>
                <p className="font-semibold">Room Summary:</p>
                <p>
                  Problem: <span className="font-medium">{roomConfig.problem}</span>
                </p>
                <p>
                  Max Participants: <span className="font-medium">2 (1-on-1 session)</span>
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="modal-action">
          <button type="button" className="btn btn-ghost" onClick={onClose} disabled={isCreating}>
            Cancel
          </button>

          <button
            type="button"
            className="btn btn-primary gap-2"
            onClick={onCreateRoom}
            disabled={isCreating || !roomConfig.problemId}
          >
            {isCreating ? (
              <LoaderIcon className="size-5 animate-spin" />
            ) : (
              <PlusIcon className="size-5" />
            )}
            {isCreating ? "Creating..." : "Create"}
          </button>
        </div>
      </div>
      <div className="modal-backdrop" onClick={isCreating ? undefined : onClose}></div>
    </div>
  );
}
export default CreateSessionModal;
