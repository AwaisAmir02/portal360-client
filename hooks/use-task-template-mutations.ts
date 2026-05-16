"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiDelete, apiPatch, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

import type { TaskTemplateRow } from "./use-task-templates";

export function useCreateTaskTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      name: string;
      title: string;
      description?: string;
      priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
      billingMode?: string;
      billingRate?: number;
      checklistTemplateId?: string;
      assigneeIds?: string[];
      subtasks?: { title: string; priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT"; orderIndex?: number }[];
    }) => {
      const raw = await apiPost<ApiSuccessEnvelope<TaskTemplateRow>, typeof body>(
        "/api/task-templates",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.taskTemplates });
    },
  });
}

export function useUpdateTaskTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<{
        name: string;
        title: string;
        description: string;
        priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
        billingMode: string;
        billingRate: number;
        checklistTemplateId: string;
        assigneeIds: string[];
        subtasks: { title: string; priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT"; orderIndex?: number }[];
      }>;
    }) => {
      const raw = await apiPatch<ApiSuccessEnvelope<TaskTemplateRow>, typeof patch>(
        `/api/task-templates/${encodeURIComponent(id)}`,
        patch,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.taskTemplates });
    },
  });
}

export function useDeleteTaskTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ ok: boolean }>>(
        `/api/task-templates/${encodeURIComponent(id)}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.taskTemplates });
    },
  });
}
