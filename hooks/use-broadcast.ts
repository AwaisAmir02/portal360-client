"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPost } from "@/lib/api-client";

export type BroadcastRecipientInput = {
  entityId?: string;
  email: string;
  name?: string;
};

export type BroadcastChannel = "EMAIL" | "MESSAGE";

export type BroadcastRow = {
  id: string;
  channel: BroadcastChannel;
  emailAccountId?: string | null;
  emailAccount?: {
    id: string;
    emailAddress: string;
    displayName?: string | null;
    provider?: "GMAIL" | "OUTLOOK" | "IMAP";
  } | null;
  subject: string;
  bodyHtml: string;
  bodyText?: string | null;
  status: "DRAFT" | "SCHEDULED" | "SENDING" | "SENT" | "FAILED" | "CANCELLED";
  scheduledAt?: string | null;
  sentAt?: string | null;
  createdAt: string;
  recipients: {
    id: string;
    email: string;
    name?: string | null;
    status: "PENDING" | "SENT" | "FAILED" | "BOUNCED" | "UNSUBSCRIBED";
  }[];
  createdBy?: { id: string; firstName?: string; lastName?: string; email: string } | null;
};

const broadcastQK = {
  all: () => ["broadcast"] as const,
  list: () => ["broadcast", "list"] as const,
  detail: (id: string) => ["broadcast", id] as const,
};

export function useBroadcastListQuery() {
  return useQuery({
    queryKey: broadcastQK.list(),
    queryFn: () =>
      apiGet<BroadcastRow[]>("/api/broadcast").then((r) =>
        Array.isArray(r) ? r : (r as { data?: BroadcastRow[] }).data ?? [],
      ),
    staleTime: 30_000,
  });
}

export function useBroadcastDetailQuery(id: string | null) {
  return useQuery({
    queryKey: broadcastQK.detail(id ?? ""),
    queryFn: () => apiGet<BroadcastRow>(`/api/broadcast/${id}`),
    enabled: !!id,
    staleTime: 30_000,
  });
}

export function useCreateBroadcastMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: {
      subject?: string;
      channel?: BroadcastChannel;
      accountId?: string;
      bodyHtml: string;
      bodyText?: string;
      scheduledAt?: string;
      recipients: BroadcastRecipientInput[];
    }) => apiPost<BroadcastRow>("/api/broadcast", dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: broadcastQK.list() }),
  });
}

export function useSendBroadcastMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiPost<BroadcastRow>(`/api/broadcast/${id}/send`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: broadcastQK.list() }),
  });
}

export function useCancelBroadcastMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiPost<BroadcastRow>(`/api/broadcast/${id}/cancel`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: broadcastQK.list() }),
  });
}

export function useDeleteBroadcastMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiDelete(`/api/broadcast/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: broadcastQK.list() }),
  });
}
