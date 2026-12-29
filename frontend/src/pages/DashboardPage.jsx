import { useState } from "react";
import { useNavigate } from "react-router";
import { useUser } from "@clerk/clerk-react";
import {
  useActiveSessions,
  useCreateSession,
  useJoinSessionByCode,
  useMyRecentSessions,
} from "../hooks/useSessions";
import { useProblems, useSubmissionStats } from "../hooks/useProblems";

import Navbar from "../components/Navbar";
import WelcomeSection from "../components/WelcomeSection";
import StatsCards from "../components/StatsCards";
import ActiveSessions from "../components/ActiveSessions";
import RecentSessions from "../components/RecentSessions";
import CreateSessionModal from "../components/CreateSessionModal";

function DashboardPage() {
  const navigate = useNavigate();
  const { user } = useUser();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [roomConfig, setRoomConfig] = useState({
    problemId: "",
    problem: "",
    difficulty: "",
    language: "javascript",
    isPrivate: false,
  });

  const [search, setSearch] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [recentPage, setRecentPage] = useState(1);

  const createSessionMutation = useCreateSession();
  const joinByCodeMutation = useJoinSessionByCode();

  const { data: problemsData } = useProblems();
  const { data: statsData, isLoading: loadingStats } = useSubmissionStats();

  const {
    data: activeSessionsData,
    isLoading: loadingActiveSessions,
    isError: activeError,
    refetch: refetchActive,
  } = useActiveSessions({ search, difficulty, limit: 20 });

  const {
    data: recentSessionsData,
    isLoading: loadingRecentSessions,
    isError: recentError,
    refetch: refetchRecent,
  } = useMyRecentSessions({ search, difficulty, page: recentPage, limit: 9 });

  const handleCreateRoom = () => {
    if (!roomConfig.problemId) return;

    createSessionMutation.mutate(
      {
        problemId: roomConfig.problemId,
        problem: roomConfig.problem,
        difficulty: roomConfig.difficulty.toLowerCase(),
        language: roomConfig.language,
        isPrivate: roomConfig.isPrivate,
      },
      {
        onSuccess: (data) => {
          setShowCreateModal(false);
          setRoomConfig({
            problemId: "",
            problem: "",
            difficulty: "",
            language: "javascript",
            isPrivate: false,
          });
          navigate(`/session/${data.session._id}`);
        },
      }
    );
  };

  const handleJoinByCode = (code) => {
    joinByCodeMutation.mutate(code, {
      onSuccess: (data) => {
        if (data?.session?._id) {
          navigate(`/session/${data.session._id}`);
        }
      },
    });
  };

  const activeSessions = activeSessionsData?.sessions || [];
  const recentSessions = recentSessionsData?.sessions || [];
  const recentPagination = recentSessionsData?.pagination;
  const stats = statsData?.stats;

  const isUserInSession = (session) => {
    if (!user?.id) return false;
    return session.host?.clerkId === user.id || session.participant?.clerkId === user.id;
  };

  return (
    <div className="min-h-screen bg-base-300 text-base-content">
      <Navbar />
      <WelcomeSection
        onCreateSession={() => setShowCreateModal(true)}
        onJoinByCode={handleJoinByCode}
        isJoiningByCode={joinByCodeMutation.isPending}
      />

      {/* Signature LiveCodeX 1/3 + 2/3 Grid Layout */}
      <main className="container mx-auto px-6 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <StatsCards
            activeSessionsCount={activeSessionsData?.pagination?.total ?? activeSessions.length}
            recentSessionsCount={recentPagination?.total ?? recentSessions.length}
            solvedCount={stats?.solvedCount ?? 0}
            totalProblems={stats?.totalProblems ?? 0}
            acceptanceRate={stats?.acceptanceRate ?? 0}
            solvedByDifficulty={stats?.solvedByDifficulty}
            isLoading={loadingStats && loadingActiveSessions}
          />

          <ActiveSessions
            sessions={activeSessions}
            isLoading={loadingActiveSessions}
            isError={activeError}
            onRetry={refetchActive}
            isUserInSession={isUserInSession}
            onCreateSession={() => setShowCreateModal(true)}
            search={search}
            onSearchChange={(val) => {
              setSearch(val);
              setRecentPage(1);
            }}
            difficulty={difficulty}
            onDifficultyChange={(level) => {
              setDifficulty(level);
              setRecentPage(1);
            }}
          />
        </div>

        <RecentSessions
          sessions={recentSessions}
          isLoading={loadingRecentSessions}
          isError={recentError}
          onRetry={refetchRecent}
          pagination={recentPagination}
          onPageChange={setRecentPage}
        />
      </main>

      <CreateSessionModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        roomConfig={roomConfig}
        setRoomConfig={setRoomConfig}
        onCreateRoom={handleCreateRoom}
        isCreating={createSessionMutation.isPending}
        availableProblems={problemsData?.problems}
      />
    </div>
  );
}

export default DashboardPage;
