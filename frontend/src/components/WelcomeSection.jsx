import { useState } from "react";
import { useUser } from "@clerk/clerk-react";
import { ArrowRightIcon, KeyRoundIcon, Loader2Icon, SparklesIcon, ZapIcon } from "lucide-react";

function WelcomeSection({ onCreateSession, onJoinByCode, isJoiningByCode = false }) {
  const { user } = useUser();
  const [inviteCode, setInviteCode] = useState("");

  const handleJoinSubmit = (e) => {
    e.preventDefault();
    const cleaned = inviteCode.trim().toUpperCase();
    if (!cleaned || !onJoinByCode) return;
    onJoinByCode(cleaned);
  };

  return (
    <div className="relative overflow-hidden">
      <div className="relative max-w-7xl mx-auto px-6 py-16">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-8">
          <div>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-primary to-secondary flex items-center justify-center shrink-0">
                <SparklesIcon className="w-6 h-6 text-white" />
              </div>
              <h1 className="text-3xl sm:text-5xl font-black bg-gradient-to-r from-primary via-secondary to-accent bg-clip-text text-transparent">
                Welcome back, {user?.firstName || "there"}!
              </h1>
            </div>
            <p className="text-xl text-base-content/60 lg:ml-16">
              Ready to level up your coding skills?
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch gap-3">
            {onJoinByCode && (
              <form onSubmit={handleJoinSubmit} className="join">
                <label className="input input-bordered join-item flex items-center gap-2 w-44">
                  <KeyRoundIcon className="size-4 opacity-60" />
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                    placeholder="Invite code"
                    aria-label="Session invite code"
                    maxLength={16}
                    className="grow font-mono uppercase"
                  />
                </label>
                <button
                  type="submit"
                  disabled={!inviteCode.trim() || isJoiningByCode}
                  className="btn btn-outline join-item"
                >
                  {isJoiningByCode ? (
                    <Loader2Icon className="size-4 animate-spin" />
                  ) : (
                    <>
                      Join
                      <ArrowRightIcon className="size-4" />
                    </>
                  )}
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={onCreateSession}
              className="group px-8 py-4 bg-gradient-to-r from-primary to-secondary rounded-2xl transition-all duration-200 hover:opacity-90"
            >
              <div className="flex items-center justify-center gap-3 text-white font-bold text-lg">
                <ZapIcon className="w-6 h-6" />
                <span>Create Session</span>
                <ArrowRightIcon className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default WelcomeSection;
