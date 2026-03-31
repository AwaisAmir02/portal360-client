"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiDelete, apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type IntegrationConnectionRow = {
  id: string;
  provider: "XERO" | "MYOB" | "QUICKBOOKS";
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

export function useIntegrationsQuery() {
  return useQuery({
    queryKey: qk.integrations,
    queryFn: fetchConnections,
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

export function useDisconnectIntegrationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (provider: "XERO" | "MYOB" | "QUICKBOOKS") => {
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
    mutationFn: async (provider: "XERO" | "MYOB" | "QUICKBOOKS") => {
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
  provider: "xero" | "myob" | "quickbooks",
) {
  const path = `/api/integrations/${provider}/authorize`;
  const raw = await apiGet<ApiSuccessEnvelope<{ url: string; state: string }>>(
    path,
  );
  return unwrapApiData(raw);
}
