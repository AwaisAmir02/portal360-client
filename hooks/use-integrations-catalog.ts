"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { apiDelete, apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type IntegrationConnectionRow = {
  id: string;
  provider: "XERO" | "MYOB" | "QUICKBOOKS" | "GMAIL" | "OUTLOOK";
  status: string;
  externalOrgId?: string | null;
  externalOrgName?: string | null;
  tokenExpiresAt?: string | null;
  lastSyncAt?: string | null;
  lastSyncError?: string | null;
  createdAt: string;
  updatedAt: string;
};

/** Mirrors backend SyncedRecordListSummaryDto + optional xero contact detail. */
export type SyncedRecordSummary = {
  provider: string;
  resourceType: string;
  externalId: string;
  label: string;
  sublabel?: string;
  status?: string;
  amount?: number;
  currency?: string;
};

export type SyncedDataItemRow = {
  id: string;
  externalId: string;
  summary: SyncedRecordSummary;
  detail?: {
    kind?: string;
    xeroContact?: {
      name?: string;
      email?: string;
      phone?: string;
      contactStatus?: string;
      isCustomer?: boolean;
      isSupplier?: boolean;
    };
  };
};

export type SyncedDataPage = {
  items: SyncedDataItemRow[];
  total: number;
  page: number;
  pageSize: number;
};

async function fetchConnections() {
  const raw = await apiGet<ApiSuccessEnvelope<IntegrationConnectionRow[]>>(
    "/api/integrations",
  );
  return unwrapApiData(raw);
}

async function fetchSyncedDataPage(params: {
  provider: "XERO" | "MYOB" | "QUICKBOOKS";
  resourceType: string;
  page?: number;
  pageSize?: number;
}) {
  const sp = new URLSearchParams({
    provider: params.provider,
    resourceType: params.resourceType,
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 50),
  });
  const raw = await apiGet<ApiSuccessEnvelope<SyncedDataPage>>(
    `/api/integrations/synced-data?${sp.toString()}`,
  );
  return unwrapApiData(raw);
}

export function useIntegrationsQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.integrations,
    queryFn: fetchConnections,
    enabled: options?.enabled !== false,
  });
}

export function useXeroContactsSyncedQuery(enabled: boolean) {
  return useQuery({
    queryKey: qk.integrationsSynced("XERO", "Contacts", 1),
    queryFn: () =>
      fetchSyncedDataPage({
        provider: "XERO",
        resourceType: "Contacts",
        page: 1,
        pageSize: 50,
      }),
    enabled,
  });
}

export type AccountingProvider = "XERO" | "MYOB" | "QUICKBOOKS";
export type MailProvider = "GMAIL" | "OUTLOOK";
export type IntegrationProviderKey = AccountingProvider | MailProvider;

export function useDisconnectIntegrationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (provider: IntegrationProviderKey) => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ disconnected: boolean }>>(
        `/api/integrations/${provider}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.integrations });
      void qc.invalidateQueries({ queryKey: ["integrations", "synced"] });
    },
  });
}

export function useEnqueueSyncMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (provider: AccountingProvider) => {
      const raw = await apiPost<ApiSuccessEnvelope<unknown>, { jobType?: string }>(
        `/api/integrations/${provider}/sync`,
        { jobType: "full" },
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.integrations });
      void qc.invalidateQueries({ queryKey: ["integrations", "synced"] });
    },
  });
}

/** Returns OAuth URL from backend (caller redirects browser). */
export async function getOAuthAuthorizeUrl(
  provider: "xero" | "myob" | "quickbooks" | "gmail" | "outlook",
) {
  const path = `/api/integrations/${provider}/authorize`;
  const raw = await apiGet<ApiSuccessEnvelope<{ url: string; state: string }>>(
    path,
  );
  return unwrapApiData(raw);
}

export function useSendIntegrationEmailMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      provider: "GMAIL" | "OUTLOOK";
      to: string;
      subject: string;
      bodyText?: string;
      bodyHtml?: string;
    }) => {
      const raw = await apiPost<ApiSuccessEnvelope<{ sent: boolean }>, typeof body>(
        "/api/integrations/email/send",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.integrations });
      void qc.invalidateQueries({ queryKey: ["integrations", "email"] });
    },
  });
}

export type InboxMessageSummary = {
  id: string;
  threadId?: string;
  subject: string;
  from: string;
  snippet: string;
  receivedAt: string;
  isRead?: boolean;
};

export type InboxListResult = {
  provider: "GMAIL" | "OUTLOOK";
  messages: InboxMessageSummary[];
  nextCursor: string | null;
};

export type EmailMessageDetail = {
  provider: "GMAIL" | "OUTLOOK";
  id: string;
  subject: string;
  from: string;
  to: string[];
  receivedAt: string;
  isRead?: boolean;
  bodyText?: string;
  bodyHtml?: string;
};

/** Paginated inbox (Gmail page token or Outlook @odata.nextLink cursor). */
export function useEmailInboxInfiniteQuery(options: {
  provider: MailProvider;
  limit?: number;
  enabled?: boolean;
}) {
  const { provider, limit = 20, enabled = true } = options;
  return useInfiniteQuery({
    queryKey: qk.emailInbox(provider),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const sp = new URLSearchParams({ provider });
      if (pageParam) sp.set("cursor", pageParam);
      sp.set("limit", String(limit));
      const raw = await apiGet<ApiSuccessEnvelope<InboxListResult>>(
        `/api/integrations/email/inbox?${sp.toString()}`,
      );
      return unwrapApiData(raw);
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: enabled && Boolean(provider),
  });
}

export function useEmailMessageQuery(options: {
  provider: MailProvider;
  messageId: string | null;
  enabled?: boolean;
}) {
  const { provider, messageId, enabled = true } = options;
  return useQuery({
    queryKey: qk.emailMessage(provider, messageId ?? ""),
    queryFn: async () => {
      const sp = new URLSearchParams({ provider });
      const raw = await apiGet<ApiSuccessEnvelope<EmailMessageDetail>>(
        `/api/integrations/email/messages/${encodeURIComponent(messageId!)}?${sp.toString()}`,
      );
      return unwrapApiData(raw);
    },
    enabled: enabled && Boolean(messageId && provider),
  });
}
