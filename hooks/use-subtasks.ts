import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiPost, apiPatch, apiDelete, type ApiError } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";

export type SubtaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type SubtaskAssignee = {
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    fullName: string;
  };
};

export type Subtask = {
  id: string;
  taskId: string;
  title: string;
  dueDate: string | null;
  priority: SubtaskPriority;
  isComplete: boolean;
  orderIndex: number;
  assignees: SubtaskAssignee[];
  createdAt: string;
  updatedAt: string;
};

export type CreateSubtaskRequest = {
  title: string;
  assignedToIds?: string[];
  dueDate?: string;
  priority?: SubtaskPriority;
  orderIndex?: number;
};

export type UpdateSubtaskRequest = {
  title?: string;
  assignedToIds?: string[];
  dueDate?: string;
  priority?: SubtaskPriority;
  orderIndex?: number;
  isComplete?: boolean;
};

export function useCreateSubtaskMutation() {
  const qc = useQueryClient();
  
  return useMutation<
    Subtask,
    ApiError,
    { taskId: string } & CreateSubtaskRequest
  >({
    mutationFn: async ({ taskId, ...data }) => {
      const raw = await apiPost<ApiSuccessEnvelope<Subtask>, CreateSubtaskRequest>(
        `/api/tasks/${taskId}/subtasks`,
        data
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_, variables) => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", variables.taskId] });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useUpdateSubtaskMutation() {
  const qc = useQueryClient();
  
  return useMutation<
    Subtask,
    ApiError,
    { taskId: string; subtaskId: string } & UpdateSubtaskRequest
  >({
    mutationFn: async ({ taskId, subtaskId, ...data }) => {
      const raw = await apiPatch<
        ApiSuccessEnvelope<Subtask>,
        UpdateSubtaskRequest
      >(
        `/api/tasks/${taskId}/subtasks/${subtaskId}`,
        data
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_, variables) => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", variables.taskId] });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useDeleteSubtaskMutation() {
  const qc = useQueryClient();
  
  return useMutation<
    { deleted: boolean; id: string },
    ApiError,
    { taskId: string; subtaskId: string }
  >({
    mutationFn: async ({ taskId, subtaskId }) => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ deleted: boolean; id: string }>>(
        `/api/tasks/${taskId}/subtasks/${subtaskId}`
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_, variables) => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", variables.taskId] });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}