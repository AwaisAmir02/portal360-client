"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiDelete, apiPatch, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

import type { ChecklistTemplateRow } from "./use-checklist-templates";

export function useCreateChecklistTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { name: string; items: string[] }) => {
      const raw = await apiPost<ApiSuccessEnvelope<ChecklistTemplateRow>, typeof body>(
        "/api/checklist-templates",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.checklistTemplates });
    },
  });
}

export function useUpdateChecklistTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<{ name: string; items: string[] }>;
    }) => {
      const raw = await apiPatch<ApiSuccessEnvelope<ChecklistTemplateRow>, typeof patch>(
        `/api/checklist-templates/${encodeURIComponent(id)}`,
        patch,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.checklistTemplates });
    },
  });
}

export function useDeleteChecklistTemplateMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ ok: boolean }>>(
        `/api/checklist-templates/${encodeURIComponent(id)}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.checklistTemplates });
    },
  });
}
