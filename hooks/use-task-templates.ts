"use client";

import { useQuery } from "@tanstack/react-query";

import { apiGet } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type TaskTemplateRow = {
  id: string;
  name: string;
  title: string;
  description: string | null;
  checklistTemplateId: string | null;
  createdAt: string;
  updatedAt: string;
};

export function useTaskTemplatesQuery(enabled = true) {
  return useQuery({
    queryKey: qk.taskTemplates,
    enabled,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<TaskTemplateRow[]>>("/api/task-templates");
      return unwrapApiData(raw);
    },
  });
}
