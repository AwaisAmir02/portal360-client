"use client";
import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type TaskTemplateAssignee = {
  userId: string;
  user: { id: string; firstName: string | null; lastName: string | null; email: string };
};

export type TaskTemplateSubtask = {
  id: string;
  title: string;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  orderIndex: number;
};

export type TaskTemplateRow = {
  id: string;
  name: string;
  title: string;
  description?: string | null;
  priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  billingMode?: string | null;
  billingRate?: string | null;
  checklistTemplateId?: string | null;
  assignees: TaskTemplateAssignee[];
  subtasks: TaskTemplateSubtask[];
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