import { useCallback, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { userApi } from "../api/execution";

const STORAGE_KEY = "livecodex:editor-prefs:v1";

const DEFAULT_PREFS = {
  fontSize: 14,
  tabSize: 2,
  wordWrap: "on",
  minimap: false,
  defaultLanguage: "javascript",
};

function loadLocalPrefs() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

/**
 * Persist editor & layout preferences locally and synchronize them to the authenticated user profile.
 * @param {boolean} [syncRemote]
 */
export function useEditorPreferences(syncRemote = true) {
  const queryClient = useQueryClient();
  const [preferences, setPreferences] = useState(loadLocalPrefs);

  const { data: profileData } = useQuery({
    queryKey: ["userProfile"],
    queryFn: userApi.getMe,
    enabled: syncRemote,
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (profileData?.user?.preferences) {
      const merged = { ...DEFAULT_PREFS, ...profileData.user.preferences };
      setPreferences(merged);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      } catch {
        // ignore storage quota errors
      }
    }
  }, [profileData]);

  const mutation = useMutation({
    mutationFn: userApi.updatePreferences,
    onSuccess: (data) => {
      if (data?.preferences) {
        queryClient.setQueryData(["userProfile"], (/** @type {any} */ prev) =>
          prev?.user ? { ...prev, user: { ...prev.user, preferences: data.preferences } } : prev
        );
      }
    },
  });

  const updatePreferences = useCallback(
    (patch) => {
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (syncRemote) {
        mutation.mutate(patch);
      }
    },
    [syncRemote, mutation]
  );

  return {
    preferences,
    updatePreferences,
    isSaving: mutation.isPending,
  };
}
