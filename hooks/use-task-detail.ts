"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";
import type { Subtask } from "./use-subtasks";

/** Subset of GET /api/tasks/:id response used by the task modal */
export type TaskDetailComment = {
  id: string;
  content: string;
  createdAt: string;
  user: {
    id: string;
    email?: string | null;
    firstName?: string | null;
    lastName?: string | null;
    fullName?: string | null;
  };
};

export type TaskDetailTimeEntry = {
  id: string;
  userId: string;
  startTime: string;
  endTime?: string | null;
  durationSeconds: number;
};

export type ApiTaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "COMPLETED";
export type ApiTaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type TaskDetailAssignee = {
  userId: string;
  user?: {
    id: string;
    email?: string | null;
    firstName?: string | null;
    lastName?: string | null;
    fullName?: string | null;
  };
};

export type TaskDetailAttachment = {
  id: string;
  uploadedBy: string;
  fileUrl: string;
  fileName: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
  createdAt: string;
};

function normalizeTaskDetail(raw: unknown): TaskDetailApi {
  const t = raw as Record<string, unknown>;
  const assigneesIn = t.assignees as
    | Array<{
        userId?: string;
        user?: {
          id?: string;
          email?: string | null;
          firstName?: string | null;
          lastName?: string | null;
          fullName?: string | null;
        };
      }>
    | undefined;
  const assignees: TaskDetailAssignee[] = (assigneesIn ?? [])
    .map((a) => {
      const userId = (a.userId ?? a.user?.id ?? "") as string;
      const u = a.user;
      return {
        userId,
        user:
          u && (u.id || userId)
            ? {
                id: String(u.id ?? userId),
                email: u.email,
                firstName: u.firstName,
                lastName: u.lastName,
                fullName: u.fullName,
              }
            : undefined,
      };
    })
    .filter((a) => Boolean(a.userId));

  return {
    ...(t as object),
    id: String(t.id ?? ""),
    title: String(t.title ?? ""),
    description:
      typeof t.description === "string"
        ? t.description
        : t.description == null
          ? null
          : String(t.description),
    status: (t.status as TaskDetailApi["status"]) ?? "TODO",
    priority: (t.priority as TaskDetailApi["priority"]) ?? "MEDIUM",
    assignees,
    comments: (t.comments as TaskDetailApi["comments"]) ?? [],
    attachments: (t.attachments as TaskDetailApi["attachments"]) ?? [],
    timeEntries: (t.timeEntries as TaskDetailApi["timeEntries"]) ?? [],
    checklistItems: (t.checklistItems as TaskDetailApi["checklistItems"]) ?? [],
    subtasks: (t.subtasks as TaskDetailApi["subtasks"]) ?? [],
    checklistTemplate: t.checklistTemplate as TaskDetailApi["checklistTemplate"],
    subtaskTemplate: t.subtaskTemplate as TaskDetailApi["subtaskTemplate"],
  } as TaskDetailApi;
}

export type TaskDetailChecklistItem = {
  id: string;
  taskId: string;
  text: string;
  isCompleted: boolean;
  createdAt: string;
  updatedAt: string;
};

export type TaskDetailApi = {
  id: string;
  title: string;
  description?: string | null;
  status: ApiTaskStatus;
  priority: ApiTaskPriority;
  createdAt?: string | null;
  worksheet?: { id: string; name: string } | null;
  timerStartedAt?: string | null;
  timerStartedBy?: string | null;
  timeTrackedSeconds?: number;
  dueDate?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  assignedTo?: string | null;
  assignees?: TaskDetailAssignee[];
  comments: TaskDetailComment[];
  attachments: TaskDetailAttachment[];
  timeEntries: TaskDetailTimeEntry[];
  checklistItems?: TaskDetailChecklistItem[];
  subtasks?: Subtask[];
  checklistTemplate?: { id: string; name: string } | null;
  subtaskTemplate?: { id: string; name: string } | null;
  billingMode?: string | null;
  isBillingFinalized?: boolean;
  billingFinalizedAt?: string | null;
  isLodgement?: boolean;
  lodgementId?: string | null;
  isRecurring?: boolean;
  recurrenceRule?: unknown;
  seriesId?: string | null;
  occurrenceDate?: string | null;
  customStatusId?: string | null;
  customStatus?: {
    id: string;
    name: string;
    color: string;
    awaitingClientApproval: boolean;
    awaitingInternalApproval: boolean;
  } | null;
};

export function useTaskDetailQuery(taskId: string | null, enabled: boolean) {
  return useQuery({
    queryKey: ["tasks", "detail", taskId],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<unknown>>(
        `/api/tasks/${taskId}?includeSubtasks=true`,
      );
      return normalizeTaskDetail(unwrapApiData(raw));
    },
    enabled: Boolean(taskId) && enabled,
  });
}

export function useAddTaskCommentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      taskId,
      content,
    }: {
      taskId: string;
      content: string;
    }) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<unknown>,
        { content: string }
      >(`/api/tasks/${taskId}/comments`, { content });
      return unwrapApiData(raw);
    },
    onSuccess: (_, { taskId }) => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", taskId] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });
    },
  });
}

export function useUpdateTaskCommentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      taskId,
      commentId,
      content,
    }: {
      taskId: string;
      commentId: string;
      content: string;
    }) => {
      const raw = await apiPatch<
        ApiSuccessEnvelope<unknown>,
        { content: string }
      >(`/api/tasks/${taskId}/comments/${commentId}`, { content });
      return unwrapApiData(raw);
    },
    onSuccess: (_, { taskId }) => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", taskId] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });
    },
  });
}

export function useDeleteTaskCommentMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      taskId,
      commentId,
    }: {
      taskId: string;
      commentId: string;
    }) => {
      const raw = await apiDelete<ApiSuccessEnvelope<unknown>>(
        `/api/tasks/${taskId}/comments/${commentId}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_, { taskId }) => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", taskId] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });
    },
  });
}

export function useStartTaskTimerMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (taskId: string) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<unknown>,
        Record<string, never>
      >(`/api/tasks/${taskId}/start-timer`, {});
      return unwrapApiData(raw);
    },
    onSuccess: (_, taskId) => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", taskId] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });
    },
  });
}

export function useStopTaskTimerMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (taskId: string) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<unknown>,
        Record<string, never>
      >(`/api/tasks/${taskId}/stop-timer`, {});
      return unwrapApiData(raw);
    },
    onSuccess: (_, taskId) => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", taskId] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });
    },
  });
}
