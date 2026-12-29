import { useState } from "react";
import { Link } from "react-router";
import { SignInButton } from "@clerk/clerk-react";
import {
  ArrowRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  Code2Icon,
  GitBranchIcon,
  LockIcon,
  SparklesIcon,
  TerminalIcon,
  UsersIcon,
  VideoIcon,
  ZapIcon,
} from "lucide-react";

const PREVIEW_SNIPPETS = {
  javascript: {
    label: "JavaScript",
    filename: "two-sum.js",
    lines: [
      "function twoSum(nums, target) {",
      "  const seen = new Map();",
      "  for (let i = 0; i < nums.length; i++) {",
      "    const complement = target - nums[i];",
      "    if (seen.has(complement)) {",
      "      return [seen.get(complement), i];",
      "    }",
      "    seen.set(nums[i], i);",
      "  }",
      "  return [];",
      "}",
    ],
  },
  python: {
    label: "Python",
    filename: "two_sum.py",
    lines: [
      "def twoSum(nums, target):",
      "    seen = {}",
      "    for i, num in enumerate(nums):",
      "        complement = target - num",
      "        if complement in seen:",
      "            return [seen[complement], i]",
      "        seen[num] = i",
      "    return []",
    ],
  },
  java: {
    label: "Java",
    filename: "Solution.java",
    lines: [
      "class Solution {",
      "  public static int[] twoSum(int[] nums, int target) {",
      "    Map<Integer, Integer> seen = new HashMap<>();",
      "    for (int i = 0; i < nums.length; i++) {",
      "      int diff = target - nums[i];",
      "      if (seen.containsKey(diff)) return new int[]{seen.get(diff), i};",
      "      seen.put(nums[i], i);",
      "    }",
      "    return new int[0];",
      "  }",
      "}",
    ],
  },
};

function HomePage() {
  const [previewLang, setPreviewLang] = useState("javascript");
  const [showSampleRun, setShowSampleRun] = useState(true);
  const activeSnippet = PREVIEW_SNIPPETS[previewLang];

  return (
    <div className="min-h-screen bg-gradient-to-br from-base-100 via-base-200 to-base-300">
      {/* NAVBAR */}
      <nav className="bg-base-100/80 backdrop-blur-md border-b border-primary/20 sticky top-0 z-50 shadow-lg">
        <div className="max-w-7xl mx-auto p-4 flex items-center justify-between">
          <Link
            to="/"
            className="flex items-center gap-3 hover:scale-105 transition-transform duration-200"
          >
            <div className="size-10 rounded-xl bg-gradient-to-br from-primary via-secondary to-accent flex items-center justify-center shadow-lg">
              <SparklesIcon className="size-6 text-white" />
            </div>
            <div className="flex flex-col">
              <span className="font-black text-xl bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent font-mono tracking-wider">
                LiveCodeX
              </span>
              <span className="text-xs text-base-content/60 font-medium -mt-1">Code Together</span>
            </div>
          </Link>

          <SignInButton mode="modal">
            <button
              type="button"
              className="group px-6 py-3 bg-gradient-to-r from-primary to-secondary rounded-xl text-white font-semibold text-sm shadow-lg hover:shadow-xl transition-all duration-200 hover:scale-105 flex items-center gap-2"
            >
              <span>Get Started</span>
              <ArrowRightIcon className="size-4 group-hover:translate-x-0.5 transition-transform" />
            </button>
          </SignInButton>
        </div>
      </nav>

      {/* HERO SECTION */}
      <section className="max-w-7xl mx-auto px-4 py-20">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-8">
            <div className="badge badge-primary badge-lg">
              <ZapIcon className="size-4" />
              Real-time Collaboration
            </div>

            <h1 className="text-5xl lg:text-7xl font-black leading-tight">
              <span className="bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
                Code Together,
              </span>
              <br />
              <span className="text-base-content">Learn Together</span>
            </h1>

            <p className="text-xl text-base-content/70 leading-relaxed max-w-xl">
              The ultimate platform for collaborative coding interviews and pair programming.
              Connect face-to-face, code in real-time, and ace your technical interviews.
            </p>

            <div className="flex flex-wrap gap-3">
              {["Live Video Chat", "Code Editor", "Multi-Language"].map((label) => (
                <div key={label} className="badge badge-lg badge-outline">
                  <CheckIcon className="size-4 text-success" />
                  {label}
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-4">
              <SignInButton mode="modal">
                <button type="button" className="btn btn-primary btn-lg">
                  Start Coding Now
                  <ArrowRightIcon className="size-5" />
                </button>
              </SignInButton>

              <a href="#preview" className="btn btn-outline btn-lg">
                <TerminalIcon className="size-5" />
                Explore Workspace
              </a>
            </div>

            {/* Honest capability facts — no invented user metrics */}
            <div className="stats stats-vertical lg:stats-horizontal bg-base-100 shadow-lg">
              <div className="stat">
                <div className="stat-value text-primary">3</div>
                <div className="stat-title">Runtimes</div>
              </div>
              <div className="stat">
                <div className="stat-value text-secondary">CRDT</div>
                <div className="stat-title">Yjs Sync</div>
              </div>
              <div className="stat">
                <div className="stat-value text-accent">1:1</div>
                <div className="stat-title">HD Video</div>
              </div>
            </div>
          </div>

          <img
            src="/hero.png"
            alt="LiveCodeX collaborative interview workspace"
            className="w-full h-auto rounded-3xl shadow-2xl border-4 border-base-100 hover:scale-105 transition-transform duration-500"
          />
        </div>
      </section>

      {/* INTERACTIVE PREVIEW */}
      <section id="preview" className="max-w-5xl mx-auto px-4 pb-20">
        <div className="card bg-base-100 border border-primary/20 shadow-xl overflow-hidden">
          <div className="px-4 py-3 bg-base-200 border-b border-base-300 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="size-2.5 rounded-full bg-error/70" />
              <span className="size-2.5 rounded-full bg-warning/70" />
              <span className="size-2.5 rounded-full bg-success/70" />
              <span className="ml-2 font-mono text-xs text-base-content/60">
                {activeSnippet.filename}
              </span>
            </div>

            <div className="join">
              {Object.entries(PREVIEW_SNIPPETS).map(([key, item]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPreviewLang(key)}
                  className={`join-item btn btn-xs ${previewLang === key ? "btn-primary" : "btn-ghost"}`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="px-4 py-2 bg-base-200/60 border-b border-base-300 flex items-center justify-between text-[11px]">
            <div className="flex items-center gap-2">
              <span className="badge badge-success badge-sm gap-1">Synced (Yjs CRDT)</span>
              <span className="badge badge-info badge-sm badge-outline">Interviewer</span>
              <span className="badge badge-warning badge-sm badge-outline">Candidate</span>
            </div>
            <button
              type="button"
              onClick={() => setShowSampleRun((prev) => !prev)}
              className="btn btn-ghost btn-xs"
            >
              {showSampleRun ? "Hide Output" : "Preview Output"}
            </button>
          </div>

          <div className="p-4 font-mono text-xs leading-6 overflow-x-auto bg-base-200">
            {activeSnippet.lines.map((line, idx) => (
              <div key={idx} className="flex items-center gap-4">
                <span className="w-5 text-right text-base-content/30 select-none">{idx + 1}</span>
                <span className="whitespace-pre">
                  {line}
                  {idx === 4 && (
                    <span className="badge badge-warning badge-xs ml-2 font-sans">Candidate</span>
                  )}
                </span>
              </div>
            ))}
          </div>

          {showSampleRun && (
            <div className="px-4 py-3 bg-base-100 border-t border-base-300 text-xs space-y-1.5">
              <span className="inline-flex items-center gap-1.5 font-medium text-success">
                <CheckCircle2Icon className="size-3.5" />
                Sample Verdict: Accepted (Public + Hidden Cases)
              </span>
              <p className="font-mono text-[11px] text-base-content/60">
                nums = [2, 7, 11, 15], target = 9 → [0, 1] ✓
              </p>
            </div>
          )}
        </div>
      </section>

      {/* FEATURES SECTION */}
      <section className="max-w-7xl mx-auto px-4 pb-20">
        <div className="text-center mb-16">
          <h2 className="text-4xl font-bold mb-4">
            Everything You Need to <span className="text-primary font-mono">Succeed</span>
          </h2>
          <p className="text-lg text-base-content/70 max-w-2xl mx-auto">
            Powerful features designed to make your coding interviews seamless and productive
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8">
          {[
            {
              icon: VideoIcon,
              title: "HD Video Call",
              desc: "Crystal clear video and audio for seamless communication during interviews",
            },
            {
              icon: Code2Icon,
              title: "Live Code Editor",
              desc: "Collaborate in real-time with live cursors, syntax highlighting and multiple language support",
            },
            {
              icon: UsersIcon,
              title: "Easy Collaboration",
              desc: "Share your screen, discuss solutions, and learn from each other in real-time",
            },
            {
              icon: GitBranchIcon,
              title: "Automated Judging",
              desc: "Run examples or submit against hidden server-side test cases with clear verdicts",
            },
            {
              icon: LockIcon,
              title: "Private Interviewer Notes",
              desc: "Host-only evaluation notes and rubric scores that candidates can never see",
            },
            {
              icon: TerminalIcon,
              title: "Practice Mode",
              desc: "Bookmark problems, filter by difficulty, and track your solved progress",
            },
          ].map((feature) => {
            const FeatureIcon = feature.icon;
            return (
              <div key={feature.title} className="card bg-base-100 shadow-xl">
                <div className="card-body items-center text-center">
                  <div className="size-16 bg-primary/10 rounded-2xl flex items-center justify-center mb-4">
                    <FeatureIcon className="size-8 text-primary" />
                  </div>
                  <h3 className="card-title">{feature.title}</h3>
                  <p className="text-base-content/70">{feature.desc}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* WORKFLOW */}
      <section className="max-w-7xl mx-auto px-4 pb-20">
        <div className="grid md:grid-cols-3 gap-6">
          {[
            [
              "01",
              "Provision a room",
              "Pick a problem, choose public or private, then share the invite link or code.",
            ],
            [
              "02",
              "Code & talk live",
              "Edit together with live cursors, HD video and chat in one workspace.",
            ],
            [
              "03",
              "Judge & review",
              "Submit against hidden tests, take private notes, and review the summary.",
            ],
          ].map(([step, title, desc]) => (
            <div key={step} className="card bg-base-100 border border-primary/20">
              <div className="card-body">
                <span className="font-mono text-sm text-primary">{step}</span>
                <h3 className="card-title">{title}</h3>
                <p className="text-base-content/70">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <footer className="footer footer-center p-6 bg-base-100 border-t border-base-300 text-base-content/70">
        <aside className="flex items-center gap-2 font-mono">
          <Code2Icon className="size-4 text-primary" />
          LiveCodeX — Real-time collaborative technical interviews
        </aside>
      </footer>
    </div>
  );
}
export default HomePage;
