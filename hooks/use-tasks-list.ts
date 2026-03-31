"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiErrorMessage, apiGet, apiPatch } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type ApiTaskStatus = "TODO" | "IN_PROGRESS" | "REVIEW" | "COMPLETED";
export type ApiTaskPriority = "LOW" | "MEDIUM" | "HIGH" | "URGENT";

export type ApiTaskRow = {
  id: string;
  title: string;
  description?: string | null;
  status: ApiTaskStatus;
  priority: ApiTaskPriority;
  dueDate?: string | null;
  worksheetId: string;
  worksheet?: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
  assignees?: {
    user: {
      id: string;
      email?: string | null;
      fullName?: string | null;
      firstName?: string | null;
      lastName?: string | null;
    };
  }[];
  internalApproval?: boolean | null;
  clientApproval?: boolean | null;
};

async function fetchTasks() {
  const raw = await apiGet<ApiSuccessEnvelope<ApiTaskRow[]>>("/api/tasks");
  return unwrapApiData(raw);
}

export function useTasksListQuery() {
  return useQuery({
    queryKey: qk.tasks(),
    queryFn: fetchTasks,
  });
}

export function useUpdateTaskMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<{
        status: ApiTaskStatus;
        priority: ApiTaskPriority;
        title: string;
        dueDate: string;
        startDate: string;
        endDate: string;
      }>;
    }) => {
      try {
        const raw = await apiPatch(`/api/tasks/${id}`, patch);
        return unwrapApiData(raw as ApiSuccessEnvelope<unknown>);
      } catch (e) {
        throw new Error(apiErrorMessage(e));
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
