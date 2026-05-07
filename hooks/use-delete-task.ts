"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiErrorMessage } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";

async function deleteTask(taskId: string) {
  const raw = await apiDelete<ApiSuccessEnvelope<unknown>>(`/api/tasks/${taskId}`);
  return unwrapApiData(raw);
}

export function useDeleteTaskMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => deleteTask(taskId),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => {
      console.error("Failed to delete task:", apiErrorMessage(error));
    },
  });
}
