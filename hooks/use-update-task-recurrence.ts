"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiPatch, apiErrorMessage } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

type UpdateRecurrencePayload = {
  taskId: string;
  isRecurring: boolean;
  recurrenceRule?: {
    rrule?: string;
    timezone?: string;
    frequency: "daily" | "weekly" | "monthly" | "yearly";
    interval: number;
    startDate: string;
    createNewTask?: boolean;
    updateStatusTo?: string;
    endCondition: "no_end" | "after_occurrences" | "by_date";
    remaining?: number;
    endDate?: string;
  } | null;
  isLodgement?: boolean;
  lodgementId?: string;
  recurrenceUpdateMode?: "single" | "future";
};

async function updateTaskRecurrence(payload: UpdateRecurrencePayload) {
  const { taskId, ...updateData } = payload;
  const raw = await apiPatch<ApiSuccessEnvelope<unknown>>(
    `/api/tasks/${taskId}`,
    updateData
  );
  return unwrapApiData(raw);
}

export function useUpdateTaskRecurrenceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: UpdateRecurrencePayload) => updateTaskRecurrence(payload),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (error) => {
      console.error("Failed to update task recurrence:", apiErrorMessage(error));
    },
  });
}
