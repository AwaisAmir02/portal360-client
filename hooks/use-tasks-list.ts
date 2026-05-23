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
  startDate?: string | null;
  endDate?: string | null;
  worksheetId: string;
  /** Primary assignee id when set */
  assignedTo?: string | null;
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
  customStatusId?: string | null;
  customStatus?: {
    id: string;
    name: string;
    color: string;
    awaitingClientApproval: boolean;
    awaitingInternalApproval: boolean;
  } | null;
  /** True if this is a recurring task template */
  isRecurring?: boolean;
  /** Recurring task configuration */
  recurrenceRule?: Record<string, unknown> | null;
  /** Link to recurring series (new model) */
  seriesId?: string | null;
  /** Original date slot for this instance (new model) */
  occurrenceDate?: string | null;
  isMaterialized?: boolean | null;
  tags?: Array<{
    tagId: string;
    tag?: {
      id: string;
      name: string;
      color: string;
    };
  }>;
};

export type TasksListFilters = {
  /** Server-side filter: tasks assigned to this user (staff "My tasks") */
  assignedToUserId?: string;
  status?: ApiTaskStatus;
  worksheetId?: string;
  q?: string;
  page?: number;
  pageSize?: number;
  startDate?: string | null;
  endDate?: string | null;
};

export type TasksListPage = {
  items: ApiTaskRow[];
  total: number;
  page: number;
  pageSize: number;
  hasMore: boolean;
};

export type TasksSummary = {
  total: number;
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
  openTasksByWorksheetId: Record<string, number>;
};

async function fetchTasksPage(filters?: TasksListFilters): Promise<TasksListPage> {
  const sp = new URLSearchParams();
  if (filters?.assignedToUserId?.trim()) {
    sp.set("assignedToUserId", filters.assignedToUserId.trim());
  }
  if (filters?.status) sp.set("status", filters.status);
  if (filters?.worksheetId?.trim()) sp.set("worksheetId", filters.worksheetId.trim());
  if (filters?.q?.trim()) sp.set("q", filters.q.trim());
  if (filters?.startDate) sp.set("startDate", filters.startDate);
  if (filters?.endDate) sp.set("endDate", filters.endDate);
  sp.set("page", String(filters?.page ?? 1));
  sp.set("pageSize", String(filters?.pageSize ?? 200));
  const qs = sp.toString();
  const raw = await apiGet<ApiSuccessEnvelope<TasksListPage>>(`/api/tasks?${qs}`);
  return unwrapApiData(raw);
}

async function fetchTasksSummary(): Promise<TasksSummary> {
  const raw = await apiGet<ApiSuccessEnvelope<TasksSummary>>("/api/tasks/summary");
  return unwrapApiData(raw);
}

/** Paginated task list — default 200 rows per page. */
export function useTasksListQuery(filters?: TasksListFilters) {
  const key = JSON.stringify(filters ?? {});
  return useQuery({
    queryKey: [...qk.tasks(), "list", key],
    queryFn: () => fetchTasksPage(filters),
    select: (data) => data,
  });
}

/** Flat task rows from the first page (convenience). */
export function useTasksListItemsQuery(filters?: TasksListFilters) {
  const q = useTasksListQuery(filters);
  return {
    ...q,
    data: q.data?.items ?? [],
    total: q.data?.total ?? 0,
    hasMore: q.data?.hasMore ?? false,
  };
}

export function useTasksSummaryQuery(enabled = true) {
  return useQuery({
    queryKey: [...qk.tasks(), "summary"],
    queryFn: fetchTasksSummary,
    enabled,
    staleTime: 30_000,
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
        assignedToIds: string[];
      }>;
    }) => {
      try {
        const raw = await apiPatch(`/api/tasks/${id}`, patch);
        return unwrapApiData(raw as ApiSuccessEnvelope<unknown>);
      } catch (e) {
        throw new Error(apiErrorMessage(e));
      }
    },
    onMutate: async ({ id, patch }) => {
      // Cancel any outgoing refetches for tasks so they don't overwrite our optimistic update
      await qc.cancelQueries({ queryKey: ["tasks"] });

      // Get all active task list queries and update them optimistically
      const queries = qc.getQueriesData({ queryKey: ["tasks", "list"] });
      const previousQueries: Array<[any, any]> = [];

      for (const [queryKey, oldData] of queries) {
        if (oldData) {
          previousQueries.push([queryKey, oldData]);
          qc.setQueryData(queryKey, (old: any) => {
            if (!old) return old;
            return {
              ...old,
              items: old.items?.map((item: any) => {
                if (item.id === id) {
                  // Resolve custom status if it's changing, otherwise just spread patch
                  return { ...item, ...patch };
                }
                return item;
              }) ?? [],
            };
          });
        }
      }

      // Also update detail cache if any
      const detailKey = ["tasks", "detail", id];
      const previousDetail = qc.getQueryData(detailKey);
      if (previousDetail) {
        qc.setQueryData(detailKey, (old: any) => {
          if (!old) return old;
          return { ...old, ...patch };
        });
      }

      return { previousQueries, previousDetail };
    },
    onError: (err, variables, context: any) => {
      // Rollback to previous state on error
      if (context?.previousQueries) {
        for (const [queryKey, oldData] of context.previousQueries) {
          qc.setQueryData(queryKey, oldData);
        }
      }
      if (context?.previousDetail && variables) {
        qc.setQueryData(["tasks", "detail", variables.id], context.previousDetail);
      }
    },
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
