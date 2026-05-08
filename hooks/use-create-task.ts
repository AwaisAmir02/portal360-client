"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type CreateTaskBody = {
  title: string;
  worksheetId: string;
  description?: string;
  dueDate?: string;
  isRecurring?: boolean;
  recurrenceRule?: Record<string, unknown>;
  /** Team user ids — mirrors backend `assignedToIds` */
  assignedToIds?: string[];
  /** Pre-fill checklist from Settings → Tasks template */
  checklistTemplateId?: string;
  /** Merge description + checklist from Settings task template */
  taskTemplateId?: string;
};

export function useCreateTaskMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateTaskBody) => {
      const raw = await apiPost<ApiSuccessEnvelope<unknown>>("/api/tasks", body);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });
      void qc.invalidateQueries({ queryKey: qk.worksheetsList });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: qk.tenantUsage });
    },
  });
}
