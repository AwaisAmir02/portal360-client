import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from "@/lib/api-client";
import { unwrapApiData } from "@/lib/api-envelope";

export interface TaskStatus {
  id: string;
  clientId: string;
  name: string;
  color: string;
  isDefault: boolean;
  isSystem: boolean;
  awaitingClientApproval: boolean;
  awaitingInternalApproval: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}

const QUERY_KEY = ["task-statuses"];

export function useTaskStatusesQuery(enabled = true) {
  return useQuery<TaskStatus[]>({
    queryKey: QUERY_KEY,
    queryFn: () =>
      apiGet<unknown>("/api/task-statuses").then((r) =>
        unwrapApiData<TaskStatus[]>(r),
      ),
    enabled,
  });
}

export function useSeedTaskStatuses() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () =>
      apiPost<unknown, object>("/api/task-statuses/seed", {}).then((r) =>
        unwrapApiData<TaskStatus[]>(r),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEY }),
  });
}

export function useCreateTaskStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: {
      name: string;
      color?: string;
      awaitingClientApproval?: boolean;
      awaitingInternalApproval?: boolean;
    }) =>
      apiPost<unknown, typeof dto>("/api/task-statuses", dto).then((r) =>
        unwrapApiData<TaskStatus>(r),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEY }),
  });
}

export function useUpdateTaskStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...dto
    }: {
      id: string;
      name?: string;
      color?: string;
      awaitingClientApproval?: boolean;
      awaitingInternalApproval?: boolean;
    }) =>
      apiPut<unknown, typeof dto>(`/api/task-statuses/${id}`, dto).then((r) =>
        unwrapApiData<TaskStatus>(r),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEY }),
  });
}

export function useDeleteTaskStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      apiDelete<unknown>(`/api/task-statuses/${id}`).then((r) =>
        unwrapApiData<{ ok: boolean }>(r),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEY }),
  });
}

export function useReorderTaskStatuses() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) =>
      apiPatch<unknown, { ids: string[] }>("/api/task-statuses/reorder", {
        ids,
      }).then((r) => unwrapApiData<TaskStatus[]>(r)),
    onSuccess: () => qc.invalidateQueries({ queryKey: QUERY_KEY }),
  });
}
