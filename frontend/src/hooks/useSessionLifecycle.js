import { useCallback, useEffect, useRef } from "react";
import { useJoinSession, useSessionById } from "./useSessions";

/**
 * Manage session query, participant role derivation, completion state,
 * private invite-code gating, and guarded idempotent auto-join for invited candidates.
 *
 * @param {string | undefined} sessionId
 * @param {string | undefined} clerkUserId
 * @param {string} [urlInviteCode]
 */
export function useSessionLifecycle(sessionId, clerkUserId, urlInviteCode = "") {
  const {
    data: sessionData,
    isLoading: loadingSession,
    isError: sessionError,
    error: sessionFetchError,
    refetch: refetchSession,
  } = useSessionById(sessionId);

  const joinSessionMutation = useJoinSession();

  const session = sessionData?.session || null;
  const isHost = Boolean(session?.host?.clerkId && session.host.clerkId === clerkUserId);
  const isParticipant = Boolean(
    session?.participant?.clerkId && session.participant.clerkId === clerkUserId
  );
  const isMember = isHost || isParticipant;
  const isCompleted = session?.status === "completed" || session?.status === "expired";

  const trimmedInviteCode = String(urlInviteCode || "").trim();
  const needsInviteCode = Boolean(
    session &&
    session.isPrivate &&
    !isMember &&
    !isCompleted &&
    session.status !== "failed" &&
    !session.participant &&
    !trimmedInviteCode
  );

  // Guard auto-join per sessionId+code so StrictMode or re-renders never fire duplicate join requests
  const joinedKeyRef = useRef(null);
  useEffect(() => {
    if (!sessionId || !session || !clerkUserId || loadingSession) return;
    if (isMember || isCompleted || session.status === "failed") return;
    if (session.participant) return; // session already full
    if (session.isPrivate && !trimmedInviteCode) return; // wait for explicit invite code entry

    const attemptKey = `${sessionId}:${trimmedInviteCode}`;
    if (joinedKeyRef.current === attemptKey) return;
    joinedKeyRef.current = attemptKey;

    joinSessionMutation.mutate(
      trimmedInviteCode ? { id: sessionId, inviteCode: trimmedInviteCode } : sessionId,
      {
        onSuccess: () => refetchSession(),
      }
    );
  }, [
    sessionId,
    session,
    clerkUserId,
    loadingSession,
    isMember,
    isCompleted,
    trimmedInviteCode,
    joinSessionMutation,
    refetchSession,
  ]);

  const joinWithInviteCode = useCallback(
    (code) => {
      if (!sessionId || !code?.trim()) return;
      joinSessionMutation.mutate(
        { id: sessionId, inviteCode: code.trim().toUpperCase() },
        {
          onSuccess: () => refetchSession(),
        }
      );
    },
    [sessionId, joinSessionMutation, refetchSession]
  );

  return {
    session,
    loadingSession,
    sessionError,
    sessionFetchError,
    refetchSession,
    isHost,
    isParticipant,
    isMember,
    isCompleted,
    needsInviteCode,
    joinWithInviteCode,
    isJoining: joinSessionMutation.isPending,
    joinError: joinSessionMutation.error,
  };
}
