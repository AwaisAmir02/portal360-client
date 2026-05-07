"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiPost } from "@/lib/api-client";
import { qk } from "@/lib/query-keys";

export interface FinalizeBillingResponse {
  success: boolean;
  message: string;
  action: string;
  data: {
    taskId: string;
    taskName: string;
    totalHours: string;
    totalAmount: string;
    isTimeBased: boolean;
    finalizedAt: string;
  };
}

export function useFinalizeBillingMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (taskId: string) => {
      const response = await apiPost<FinalizeBillingResponse>("/api/V2/billing/time", {
        action: "end",
        taskId,
      });
      return response;
    },
    onSuccess: (data, taskId) => {
      // Invalidate task detail to refresh billing summary
      queryClient.invalidateQueries({ queryKey: qk.taskDetail(taskId) });
      // Invalidate tasks list
      queryClient.invalidateQueries({ queryKey: qk.tasks() });
    },
  });
}
