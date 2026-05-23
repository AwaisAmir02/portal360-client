import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPut, apiDelete } from "@/lib/api-client";
import { unwrapApiData } from "@/lib/api-envelope";

export interface Tag {
  id: string;
  clientId: string;
  name: string;
  color: string;
  module: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
}

export function useTags(module?: string) {
  return useQuery<Tag[]>({
    queryKey: ["tags", module],
    queryFn: async () => {
      const url = module ? `/api/tags?module=${module}` : "/api/tags";
      const res = await apiGet<unknown>(url);
      return unwrapApiData<Tag[]>(res);
    },
  });
}

export function useCreateTag() {
  const queryClient = useQueryClient();

  return useMutation<
    Tag,
    Error,
    { name: string; color: string; module: string; description?: string }
  >({
    mutationFn: async (data) => {
      const res = await apiPost<unknown>("/api/tags", data);
      return unwrapApiData<Tag>(res);
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["tags"] });
    },
  });
}

export function useUpdateTag() {
  const queryClient = useQueryClient();

  return useMutation<
    Tag,
    Error,
    { id: string; name?: string; color?: string; description?: string }
  >({
    mutationFn: async ({ id, ...data }) => {
      const res = await apiPut<unknown>(`/api/tags/${id}`, data);
      return unwrapApiData<Tag>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tags"] });
    },
  });
}

export function useDeleteTag() {
  const queryClient = useQueryClient();

  return useMutation<{ deleted: boolean }, Error, string>({
    mutationFn: async (id) => {
      const res = await apiDelete<unknown>(`/api/tags/${id}`);
      return unwrapApiData<{ deleted: boolean }>(res);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tags"] });
    },
  });
}

export function useAssignTags() {
  const queryClient = useQueryClient();

  return useMutation<
    { success: boolean },
    Error,
    { recordId: string; tagIds: string[]; module: string }
  >({
    mutationFn: async (data) => {
      const res = await apiPost<unknown>("/api/tags/assign", data);
      return unwrapApiData<{ success: boolean }>(res);
    },
    onSuccess: (_, variables) => {
      // Invalidate target queries
      queryClient.invalidateQueries({ queryKey: ["tags"] });
      queryClient.invalidateQueries({ queryKey: [variables.module.toLowerCase(), variables.recordId] });
      // Invalidate module list views so UI updates tags
      queryClient.invalidateQueries({ queryKey: [variables.module.toLowerCase()] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
      queryClient.invalidateQueries({ queryKey: ["crm"] });
      queryClient.invalidateQueries({ queryKey: ["communication"] });
    },
  });
}
