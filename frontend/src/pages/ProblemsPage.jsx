import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  BookmarkIcon,
  CheckCircle2Icon,
  ChevronRightIcon,
  Code2Icon,
  SearchIcon,
  ShuffleIcon,
} from "lucide-react";
import Navbar from "../components/Navbar";
import { PROBLEMS } from "../data/problems";
import { useProblems, useSubmissionStats, useToggleBookmark } from "../hooks/useProblems";
import { formatDifficulty, getDifficultyBadgeClass } from "../lib/utils";

function ProblemsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [category, setCategory] = useState("");
  const [onlyBookmarked, setOnlyBookmarked] = useState(false);

  const { data: problemsData, isLoading } = useProblems();
  const { data: statsData } = useSubmissionStats();
  const toggleBookmarkMutation = useToggleBookmark();

  const allProblems = useMemo(
    () => problemsData?.problems || Object.values(PROBLEMS),
    [problemsData]
  );

  const solvedSet = useMemo(() => new Set(statsData?.stats?.solvedProblemIds || []), [statsData]);
  const bookmarkedSet = useMemo(
    () => new Set(statsData?.stats?.bookmarkedProblemIds || []),
    [statsData]
  );

  const categories = useMemo(() => {
    const set = new Set();
    for (const p of allProblems) {
      for (const c of p.categories || []) set.add(c);
    }
    return Array.from(set).sort();
  }, [allProblems]);

  const filteredProblems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allProblems.filter((p) => {
      if (difficulty && p.difficulty.toLowerCase() !== difficulty) return false;
      if (category && !(p.categories || []).includes(category)) return false;
      if (onlyBookmarked && !bookmarkedSet.has(p.id)) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !(p.category || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allProblems, difficulty, category, onlyBookmarked, bookmarkedSet, search]);

  const easyProblemsCount = useMemo(
    () => allProblems.filter((p) => p.difficulty?.toLowerCase() === "easy").length,
    [allProblems]
  );
  const mediumProblemsCount = useMemo(
    () => allProblems.filter((p) => p.difficulty?.toLowerCase() === "medium").length,
    [allProblems]
  );
  const hardProblemsCount = useMemo(
    () => allProblems.filter((p) => p.difficulty?.toLowerCase() === "hard").length,
    [allProblems]
  );

  const recentlySolved = statsData?.stats?.recentlySolved || [];

  return (
    <div className="min-h-screen bg-base-200 text-base-content">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 py-12 space-y-8">
        {/* HEADER */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold mb-2">Practice Problems</h1>
            <p className="text-base-content/70">
              Sharpen your coding skills with curated problems and automated public &amp; hidden
              test judging
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="badge badge-primary badge-outline badge-lg">
              Solved: {solvedSet.size}/{allProblems.length}
            </span>
            <span className="badge badge-warning badge-outline badge-lg">
              Bookmarks: {bookmarkedSet.size}
            </span>
            <button
              type="button"
              onClick={() => {
                const pool = filteredProblems.length > 0 ? filteredProblems : allProblems;
                const unsolved = pool.filter((p) => !solvedSet.has(p.id));
                const list = unsolved.length > 0 ? unsolved : pool;
                if (list.length === 0) return;
                const pick = list[Math.floor(Math.random() * list.length)];
                navigate(`/problem/${pick.id}`);
              }}
              className="btn btn-primary btn-sm gap-1.5 font-sans"
            >
              <ShuffleIcon className="size-3.5" />
              Pick Random
            </button>
          </div>
        </div>

        {/* RECENTLY SOLVED STRIP */}
        {recentlySolved.length > 0 && (
          <section className="card bg-base-100 border border-base-300 shadow-sm">
            <div className="card-body py-4 px-5 space-y-2.5">
              <h2 className="text-xs font-bold uppercase tracking-wider text-base-content/60">
                Recently Solved
              </h2>
              <div className="flex flex-wrap gap-2">
                {recentlySolved.slice(0, 5).map((item, idx) => {
                  const matched = allProblems.find((p) => p.id === item.problemId);
                  return (
                    <Link
                      key={`${item.problemId}-${idx}`}
                      to={`/problem/${item.problemId}`}
                      className="btn btn-xs bg-base-200 border-base-300 hover:border-primary/50 gap-1.5"
                    >
                      <CheckCircle2Icon className="size-3.5 text-success" />
                      <span>{matched?.title || item.problemId}</span>
                      <span className="opacity-60 font-mono">({item.language})</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* FILTERS */}
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          <label className="input input-bordered flex items-center gap-2 flex-1 bg-base-100">
            <SearchIcon className="size-4 opacity-60" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search problems by title or topic..."
              aria-label="Search practice problems"
              className="grow"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <div className="join" role="group" aria-label="Difficulty filter">
              {["", "easy", "medium", "hard"].map((level) => (
                <button
                  key={level || "all"}
                  type="button"
                  onClick={() => setDifficulty(level)}
                  className={`join-item btn btn-sm capitalize ${
                    difficulty === level ? "btn-primary" : "btn-ghost bg-base-100"
                  }`}
                >
                  {level || "All"}
                </button>
              ))}
            </div>

            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="select select-bordered select-sm bg-base-100"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setOnlyBookmarked((prev) => !prev)}
              className={`btn btn-sm gap-1.5 ${
                onlyBookmarked ? "btn-warning" : "btn-ghost bg-base-100 border border-base-300"
              }`}
            >
              <BookmarkIcon className={`size-3.5 ${onlyBookmarked ? "fill-current" : ""}`} />
              Bookmarked
            </button>
          </div>
        </div>

        {/* PROBLEMS LIST */}
        {isLoading ? (
          <div className="space-y-4">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="skeleton h-28 w-full rounded-2xl" />
            ))}
          </div>
        ) : filteredProblems.length > 0 ? (
          <div className="space-y-4">
            {filteredProblems.map((problem) => {
              const solved = solvedSet.has(problem.id);
              const bookmarked = bookmarkedSet.has(problem.id);

              return (
                <div
                  key={problem.id}
                  className="card bg-base-100 border border-base-300 hover:border-primary/40 hover:scale-[1.005] transition-all shadow-sm"
                >
                  <div className="card-body p-5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      {/* LEFT SIDE */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-2">
                          <div
                            className={`size-12 rounded-lg flex items-center justify-center shrink-0 ${
                              solved ? "bg-success/15" : "bg-primary/10"
                            }`}
                          >
                            {solved ? (
                              <CheckCircle2Icon
                                className="size-6 text-success"
                                aria-label="Solved"
                              />
                            ) : (
                              <Code2Icon className="size-6 text-primary" aria-hidden="true" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-1">
                              <Link
                                to={`/problem/${problem.id}`}
                                className="text-xl font-bold hover:text-primary transition-colors"
                              >
                                {problem.title}
                              </Link>
                              <span
                                className={`${getDifficultyBadgeClass(problem.difficulty)} badge-sm`}
                              >
                                {formatDifficulty(problem.difficulty)}
                              </span>
                            </div>
                            <p className="text-sm text-base-content/60">{problem.category}</p>
                          </div>
                        </div>
                        <p className="text-sm text-base-content/80 mb-1 line-clamp-2">
                          {problem.description?.text}
                        </p>
                      </div>

                      {/* RIGHT SIDE ACTIONS */}
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => toggleBookmarkMutation.mutate(problem.id)}
                          aria-label={
                            bookmarked
                              ? `Remove bookmark for ${problem.title}`
                              : `Bookmark ${problem.title}`
                          }
                          className={`btn btn-sm btn-square ${
                            bookmarked ? "btn-warning btn-outline" : "btn-ghost"
                          }`}
                        >
                          <BookmarkIcon className={`size-4 ${bookmarked ? "fill-current" : ""}`} />
                        </button>

                        <Link
                          to={`/problem/${problem.id}`}
                          className="btn btn-primary btn-sm gap-1.5"
                        >
                          Solve
                          <ChevronRightIcon className="size-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="card bg-base-100 border border-base-300 shadow-sm">
            <div className="card-body py-12 items-center text-center space-y-2">
              <Code2Icon className="size-10 text-base-content/30" />
              <p className="text-base font-semibold">No matching problems</p>
              <p className="text-sm text-base-content/60">
                Try clearing your search or category filter.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setDifficulty("");
                  setCategory("");
                  setOnlyBookmarked(false);
                }}
                className="btn btn-outline btn-sm mt-2"
              >
                Clear All Filters
              </button>
            </div>
          </div>
        )}

        {/* CLASSIC LIVECOEX STATS FOOTER */}
        <div className="card bg-base-100 shadow-lg border border-base-300">
          <div className="card-body p-4 sm:p-6">
            <div className="stats stats-vertical lg:stats-horizontal w-full">
              <div className="stat">
                <div className="stat-title">Total Problems</div>
                <div className="stat-value text-primary">{allProblems.length}</div>
              </div>
              <div className="stat">
                <div className="stat-title">Easy</div>
                <div className="stat-value text-success">{easyProblemsCount}</div>
              </div>
              <div className="stat">
                <div className="stat-title">Medium</div>
                <div className="stat-value text-warning">{mediumProblemsCount}</div>
              </div>
              <div className="stat">
                <div className="stat-title">Hard</div>
                <div className="stat-value text-error">{hardProblemsCount}</div>
              </div>
              <div className="stat">
                <div className="stat-title">Solved</div>
                <div className="stat-value text-secondary">{solvedSet.size}</div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default ProblemsPage;
