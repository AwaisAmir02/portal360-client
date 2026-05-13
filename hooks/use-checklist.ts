import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiPost, apiPatch, apiDelete, type ApiError } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";

export type ChecklistItem = {
  id: string;
  taskId: string;
  text: string;
  isCompleted: boolean;
  createdAt: string;
  updatedAt: string;
};

export function useAddChecklistItemMutation() {
  const qc = useQueryClient();
  
  return useMutation<
    ChecklistItem,
    ApiError,
    { taskId: string; text: string }
  >({
    mutationFn: async ({ taskId, text }) => {
      const raw = await apiPost<ApiSuccessEnvelope<ChecklistItem>, { text: string }>(
        `/api/tasks/${taskId}/checklist`,
        { text }
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_, variables) => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", variables.taskId] });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useUpdateChecklistItemMutation() {
  const qc = useQueryClient();
  
  return useMutation<
    ChecklistItem,
    ApiError,
    { taskId: string; itemId: string; text?: string; isCompleted?: boolean }
  >({
    mutationFn: async ({ taskId, itemId, text, isCompleted }) => {
      const raw = await apiPatch<
        ApiSuccessEnvelope<ChecklistItem>,
        { text?: string; isCompleted?: boolean }
      >(
        `/api/tasks/${taskId}/checklist/${itemId}`,
        { text, isCompleted }
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_, variables) => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", variables.taskId] });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useDeleteChecklistItemMutation() {
  const qc = useQueryClient();
  
  return useMutation<
    { deleted: boolean; id: string },
    ApiError,
    { taskId: string; itemId: string }
  >({
    mutationFn: async ({ taskId, itemId }) => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ deleted: boolean; id: string }>>(
        `/api/tasks/${taskId}/checklist/${itemId}`
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_, variables) => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", variables.taskId] });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}
