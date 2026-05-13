import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, type ApiError } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";

export type BillingItem = {
  id: string;
  clientId: string;
  name: string;
  description?: string | null;
  unitPrice: number;
  accountCode?: string | null;
  taxType?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type TaskBillingItem = {
  id: string;
  taskId: string;
  billingItemId: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  subtotal: number;
  tax: number;
  total: number;
  description?: string | null;
  accountCode?: string | null;
  taxType?: string | null;
  isBilled: boolean;
  createdAt: string;
  updatedAt: string;
  billingItem?: BillingItem;
};

export function useBillingItems() {
  return useQuery<BillingItem[], ApiError>({
    queryKey: ["billing-items"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<{ success: boolean; data: BillingItem[] }>>(
        "/api/tasks/billing-items"
      );
      const response = unwrapApiData(raw);
      return response.data;
    },
  });
}

export function useChangeBillingModeMutation() {
  const qc = useQueryClient();
  
  return useMutation<
    { success: boolean; message: string; data: { taskId: string; billingMode: string } },
    ApiError,
    { taskId: string; billingMode: "time" | "value" | "no_billing" }
  >({
    mutationFn: async ({ taskId, billingMode }) => {
      const raw = await apiPatch<
        ApiSuccessEnvelope<{ success: boolean; message: string; data: { taskId: string; billingMode: string } }>,
        { billingMode: string }
      >(`/api/tasks/${taskId}/billing-mode`, { billingMode });
      const data = unwrapApiData(raw);
      return data;
    },
    onSuccess: (_, variables) => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", variables.taskId] });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useAddTaskBillingItemMutation() {
  const qc = useQueryClient();
  
  return useMutation<
    { success: boolean; message: string; data: TaskBillingItem },
    ApiError,
    { taskId: string; billingItemId: string; quantity: number; discount?: number }
  >({
    mutationFn: async ({ taskId, billingItemId, quantity, discount }) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<{ success: boolean; message: string; data: TaskBillingItem }>,
        { billingItemId: string; quantity: number; discount?: number }
      >(`/api/tasks/${taskId}/billing-items`, {
        billingItemId,
        quantity,
        discount: discount || 0,
      });
      const data = unwrapApiData(raw);
      return data;
    },
    onSuccess: (_, variables) => {
      void qc.invalidateQueries({ queryKey: ["tasks", "detail", variables.taskId] });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: ["task-billing-items", variables.taskId] });
    },
  });
}

export function useTaskBillingItems(taskId: string | null, enabled = true) {
  return useQuery<TaskBillingItem[], ApiError>({
    queryKey: ["task-billing-items", taskId],
    queryFn: async () => {
      if (!taskId) return [];
      const raw = await apiGet<ApiSuccessEnvelope<{ success: boolean; data: TaskBillingItem[] }>>(
        `/api/tasks/${taskId}/billing-items`
      );
      const response = unwrapApiData(raw);
      return response.data;
    },
    enabled: enabled && !!taskId,
  });
}
