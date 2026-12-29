import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { problemsApi, userApi } from "../api/execution";
import { getApiErrorMessage } from "../lib/axios";

export function useProblems(params = {}) {
  return useQuery({
    queryKey: ["problems", params],
    queryFn: () => problemsApi.listProblems(params),
    staleTime: 60_000,
  });
}

export function useProblemById(id) {
  return useQuery({
    queryKey: ["problem", id],
    queryFn: () => problemsApi.getProblemById(id),
    enabled: Boolean(id),
    staleTime: 60_000,
  });
}

export function useSubmissionHistory(params = {}, enabled = true) {
  return useQuery({
    queryKey: ["submissions", params],
    queryFn: () => problemsApi.getSubmissions(params),
    enabled,
    staleTime: 10_000,
  });
}

export function useSubmissionStats(enabled = true) {
  return useQuery({
    queryKey: ["submissionStats"],
    queryFn: problemsApi.getSubmissionStats,
    enabled,
    staleTime: 15_000,
  });
}

export function useToggleBookmark() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: userApi.toggleBookmark,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["submissionStats"] });
      queryClient.invalidateQueries({ queryKey: ["userProfile"] });
      toast.success(data.bookmarked ? "Problem bookmarked" : "Bookmark removed");
    },
    onError: (err) => toast.error(getApiErrorMessage(err, "Failed to update bookmark")),
  });
}
