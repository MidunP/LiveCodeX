import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { BookOpenIcon, LayoutDashboardIcon, SearchIcon, SparklesIcon } from "lucide-react";
import { UserButton } from "@clerk/clerk-react";
import CommandPalette from "./common/CommandPalette";

function Navbar() {
  const location = useLocation();
  const [showPalette, setShowPalette] = useState(false);

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(`${path}/`);

  // Global Ctrl/Cmd + K shortcut for Quick Command Palette
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setShowPalette((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const linkClass = (active) =>
    `px-4 py-2.5 rounded-lg transition-all duration-200 ${
      active
        ? "bg-primary text-primary-content"
        : "hover:bg-base-200 text-base-content/70 hover:text-base-content"
    }`;

  return (
    <>
      <nav className="bg-base-100/80 backdrop-blur-md border-b border-primary/20 sticky top-0 z-50 shadow-lg">
        <div className="max-w-7xl mx-auto p-4 flex items-center justify-between gap-2">
          {/* LOGO */}
          <Link
            to="/"
            className="group flex items-center gap-3 hover:scale-105 transition-transform duration-200 shrink-0"
          >
            <div className="size-10 rounded-xl bg-gradient-to-r from-primary via-secondary to-accent flex items-center justify-center shadow-lg">
              <SparklesIcon className="size-6 text-white" />
            </div>

            <div className="flex flex-col">
              <span className="font-black text-xl bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent font-mono tracking-wider">
                LiveCodeX
              </span>
              <span className="text-xs text-base-content/60 font-medium -mt-1">Code Together</span>
            </div>
          </Link>

          <div className="flex items-center gap-1.5" role="navigation" aria-label="Main navigation">
            <button
              type="button"
              onClick={() => setShowPalette(true)}
              aria-label="Open command palette (Ctrl+K)"
              title="Quick jump (Ctrl+K)"
              className="btn btn-ghost btn-sm border border-base-300 bg-base-200/70 gap-2 mr-1"
            >
              <SearchIcon className="size-3.5 text-primary" />
              <span className="hidden md:inline text-xs text-base-content/70">Quick Jump</span>
              <kbd className="kbd kbd-xs hidden md:inline-flex">Ctrl K</kbd>
            </button>

            <Link
              to="/problems"
              className={linkClass(isActive("/problems") || isActive("/problem"))}
            >
              <div className="flex items-center gap-x-2.5">
                <BookOpenIcon className="size-4" />
                <span className="font-medium hidden sm:inline">Problems</span>
              </div>
            </Link>

            <Link to="/dashboard" className={linkClass(isActive("/dashboard"))}>
              <div className="flex items-center gap-x-2.5">
                <LayoutDashboardIcon className="size-4" />
                <span className="font-medium hidden sm:inline">Dashboard</span>
              </div>
            </Link>

            <div className="ml-3 mt-1.5">
              <UserButton />
            </div>
          </div>
        </div>
      </nav>

      <CommandPalette isOpen={showPalette} onClose={() => setShowPalette(false)} />
    </>
  );
}
export default Navbar;
