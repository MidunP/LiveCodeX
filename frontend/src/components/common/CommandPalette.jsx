import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";
import {
  BookOpenIcon,
  Code2Icon,
  CornerDownLeftIcon,
  LayoutDashboardIcon,
  SearchIcon,
  ShuffleIcon,
  XIcon,
} from "lucide-react";
import { PROBLEMS } from "../../data/problems";
import { useProblems, useSubmissionStats } from "../../hooks/useProblems";
import { formatDifficulty, getDifficultyBadgeClass } from "../../lib/utils";

function CommandPalette({ isOpen, onClose }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef(null);

  const { data: problemsData } = useProblems();
  const { data: statsData } = useSubmissionStats();

  const allProblems = useMemo(
    () => problemsData?.problems || Object.values(PROBLEMS),
    [problemsData]
  );

  const solvedSet = useMemo(() => new Set(statsData?.stats?.solvedProblemIds || []), [statsData]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();

    const navActions = [
      {
        id: "nav-dashboard",
        group: "Navigation",
        label: "Go to Dashboard",
        subtitle: "Active sessions, invite code join, and recent history",
        icon: LayoutDashboardIcon,
        onSelect: () => navigate("/dashboard"),
      },
      {
        id: "nav-problems",
        group: "Navigation",
        label: "Browse Practice Problems",
        subtitle: "Filter by difficulty, topic, and bookmarks",
        icon: BookOpenIcon,
        onSelect: () => navigate("/problems"),
      },
      {
        id: "nav-random-problem",
        group: "Quick Actions",
        label: "Practice Random Problem",
        subtitle: "Jump directly into an unsolved coding challenge",
        icon: ShuffleIcon,
        onSelect: () => {
          const unsolved = allProblems.filter((p) => !solvedSet.has(p.id));
          const pool = unsolved.length > 0 ? unsolved : allProblems;
          if (pool.length === 0) return;
          const pick = pool[Math.floor(Math.random() * pool.length)];
          navigate(`/problem/${pick.id}`);
        },
      },
    ];

    const problemActions = allProblems.map((p) => ({
      id: `problem-${p.id}`,
      group: "Problems",
      label: p.title,
      subtitle: p.category,
      difficulty: p.difficulty,
      solved: solvedSet.has(p.id),
      icon: Code2Icon,
      onSelect: () => navigate(`/problem/${p.id}`),
    }));

    const combined = [...navActions, ...problemActions];
    if (!q) return combined;

    return combined.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle || "").toLowerCase().includes(q) ||
        (item.difficulty || "").toLowerCase().includes(q)
    );
  }, [query, allProblems, solvedSet, navigate]);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (items.length > 0 ? (prev + 1) % items.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) => (items.length > 0 ? (prev - 1 + items.length) % items.length : 0));
      } else if (e.key === "Enter" && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].onSelect();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, items, activeIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      className="modal modal-open items-start pt-16 sm:pt-24"
    >
      <div className="modal-box max-w-xl p-0 border-2 border-primary/25 shadow-2xl overflow-hidden">
        {/* Search Header */}
        <div className="flex items-center gap-2.5 px-4 py-3 bg-base-200 border-b border-base-300">
          <SearchIcon className="size-4 text-primary shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a problem, dashboard, or action..."
            aria-label="Search commands and problems"
            className="w-full bg-transparent text-sm text-base-content placeholder:text-base-content/50 focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="btn btn-ghost btn-xs btn-circle"
          >
            <XIcon className="size-4" />
          </button>
        </div>

        {/* Results */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-1 bg-base-100" role="listbox">
          {items.length > 0 ? (
            items.map((item, idx) => {
              const ItemIcon = item.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => {
                    item.onSelect();
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                    isSelected
                      ? "bg-primary/15 text-base-content border border-primary/30"
                      : "hover:bg-base-200 text-base-content/85 border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="size-8 rounded-lg bg-base-200 border border-base-300 flex items-center justify-center shrink-0">
                      <ItemIcon className="size-4 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{item.label}</p>
                      {item.subtitle && (
                        <p className="text-xs text-base-content/60 truncate">{item.subtitle}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {item.solved && <span className="badge badge-success badge-xs">Solved</span>}
                    {item.difficulty && (
                      <span className={`${getDifficultyBadgeClass(item.difficulty)} badge-xs`}>
                        {formatDifficulty(item.difficulty)}
                      </span>
                    )}
                    {isSelected && <CornerDownLeftIcon className="size-3.5 text-primary" />}
                  </div>
                </button>
              );
            })
          ) : (
            <div className="py-10 text-center text-sm text-base-content/60">
              No matching commands or problems.
            </div>
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-4 py-2 bg-base-200 border-t border-base-300 flex items-center justify-between text-[11px] text-base-content/60">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="kbd kbd-xs">↑</kbd> <kbd className="kbd kbd-xs">↓</kbd> navigate
            </span>
            <span>
              <kbd className="kbd kbd-xs">Enter</kbd> open
            </span>
          </div>
          <span>
            <kbd className="kbd kbd-xs">Esc</kbd> close
          </span>
        </div>
      </div>

      <div className="modal-backdrop bg-black/60 backdrop-blur-xs" onClick={onClose} />
    </div>
  );
}

export default CommandPalette;
