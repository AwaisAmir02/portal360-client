"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPatch, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";

// ─── Legacy types (kept for backwards compat with ApprovalsView) ──────────────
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
      profileImage?: string | null;
    };
  }>;
};

// ─── New approval request types ───────────────────────────────────────────────
export interface ApproverVote {
  id: string;
  userId: string;
  state: "PENDING" | "APPROVED" | "REJECTED";
  comment?: string | null;
  votedAt?: string | null;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    profileImage?: string | null;
  };
}

export interface ApprovalRequest {
  id: string;
  taskId: string;
  kind: "INTERNAL" | "CLIENT";
  state: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  rule: "ANY" | "ALL" | "QUORUM_2" | "QUORUM_3";
  comments?: string | null;
  createdAt: string;
  resolvedAt?: string | null;
  triggerStatus: { id: string; name: string; color: string };
  approvers: ApproverVote[];
  task: {
    id: string;
    title: string;
    worksheet: { id: string; name: string };
  };
}

// ─── Queries ──────────────────────────────────────────────────────────────────
export function useClientApprovalsQuery(enabled = true) {
  return useQuery<ApprovalRequest[]>({
    queryKey: ["approvals", "client"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<ApprovalRequest[]>>("/api/approvals/client");
      return unwrapApiData(raw) as ApprovalRequest[];
    },
    enabled,
  });
}

export function useInternalApprovalsQuery(enabled = true) {
  return useQuery<ApprovalRequest[]>({
    queryKey: ["approvals", "internal"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<ApprovalRequest[]>>("/api/approvals/internal");
      return unwrapApiData(raw) as ApprovalRequest[];
    },
    enabled,
  });
}

// ─── Mutations ────────────────────────────────────────────────────────────────
export type ApprovePayload = {
  taskId: string;
  isApproved: boolean;
  rejectionComment?: string;
};

/** Legacy mutation kept for backward compat */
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

export function useVoteApprovalMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      requestId,
      approved,
      comment,
    }: {
      requestId: string;
      approved: boolean;
      comment?: string;
    }) =>
      apiPost<ApiSuccessEnvelope<{ ok: boolean }>, { approved: boolean; comment?: string }>(
        `/api/approvals/${requestId}/vote`,
        { approved, comment },
      ).then((r) => unwrapApiData(r) as { ok: boolean }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["approvals"] });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useCancelApprovalMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, reason }: { requestId: string; reason: string }) =>
      apiPost<ApiSuccessEnvelope<{ ok: boolean }>, { reason: string }>(
        `/api/approvals/${requestId}/cancel`,
        { reason },
      ).then((r) => unwrapApiData(r) as { ok: boolean }),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["approvals"] }),
  });
}

export function useRemindApprovalMutation() {
  return useMutation({
    mutationFn: (requestId: string) =>
      apiPost<ApiSuccessEnvelope<unknown>, object>(`/api/approvals/${requestId}/remind`, {}).then(
        (r) => unwrapApiData(r),
      ),
  });
}

export function useTransitionTaskStatusMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      taskId,
      customStatusId,
      comment,
    }: {
      taskId: string;
      customStatusId: string;
      comment?: string;
    }) =>
      apiPatch<ApiSuccessEnvelope<unknown>, { customStatusId: string; comment?: string }>(
        `/api/approvals/tasks/${taskId}/status`,
        { customStatusId, comment },
      ).then((r) => unwrapApiData(r)),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: ["approvals"] });
    },
  });
}
