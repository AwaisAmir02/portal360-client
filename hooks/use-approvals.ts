"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPatch } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";

export type ApprovalTask = {
  id: string;
  title: string;
  description?: string | null;
  status: string;
  priority: string;
  internalApproval: boolean | null;
  clientApproval: boolean | null;
  dueDate?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  createdAt: string;
  updatedAt: string;
  worksheet?: { id: string; name: string } | null;
  assignees?: Array<{
    userId: string;
    user?: {
      id: string;
      email?: string | null;
      firstName?: string | null;
      lastName?: string | null;
      fullName?: string | null;
      avatarUrl?: string | null;
    };
  }>;
};

type ApprovalsResponse = {
  success: boolean;
  count: number;
  data: ApprovalTask[];
};

export function useClientApprovalsQuery() {
  return useQuery({
    queryKey: ["approvals", "client"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<ApprovalsResponse>>(
        "/api/approvals/client"
      );
      const result = unwrapApiData(raw) as ApprovalsResponse;
      return result.data ?? [];
    },
  });
}

export function useInternalApprovalsQuery() {
  return useQuery({
    queryKey: ["approvals", "internal"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<ApprovalsResponse>>(
        "/api/approvals/internal"
      );
      const result = unwrapApiData(raw) as ApprovalsResponse;
      return result.data ?? [];
    },
  });
}

export type ApprovePayload = {
  taskId: string;
  isApproved: boolean;
  rejectionComment?: string;
};

export function useApproveTaskMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ taskId, isApproved, rejectionComment }: ApprovePayload) => {
      const raw = await apiPatch<ApiSuccessEnvelope<unknown>, object>(
        `/api/approvals/${taskId}/approve`,
        { isApproved, ...(rejectionComment ? { rejectionComment } : {}) }
      );
      return unwrapApiData(raw as ApiSuccessEnvelope<unknown>);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["approvals"] });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}