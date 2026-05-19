"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPatch, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";
import type { IntegrationPushResult } from "@/hooks/use-xpm";

// ─── Types ────────────────────────────────────────────────────────────────────

export type XeroConnectionStatus = {
  connected: boolean;
  tenantName?: string | null;
  lastSyncAt?: string | null;
  lastSyncError?: string | null;
};

export type XeroPushEntity = "contact" | "invoice";

export type XeroAccountingSettings = {
  revenueAccountCode?: string;
  expenseAccountCode?: string;
  paymentAccountCode?: string;
  defaultSalesTaxType?: string;
  defaultPurchaseTaxType?: string;
};

export type XeroOAuthScopeDescription = {
  scope: string;
  label: string;
  purpose: string;
};

export type IntegrationSyncLogRecord = {
  id: string;
  provider: string;
  syncDirection: string;
  entityType: string;
  entityId: string | null;
  operation: string;
  status: string;
  errorMessage: string | null;
  retryCount: number;
  triggeredBy: string | null;
  durationMs: number | null;
  createdAt: string;
};

export type IntegrationSyncLogsResponse = {
  records: IntegrationSyncLogRecord[];
  total: number;
  take: number;
  skip: number;
};

// ─── Status ───────────────────────────────────────────────────────────────────

export function useXeroStatusQuery(enabled = true) {
  return useQuery({
    queryKey: qk.xeroStatus,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<XeroConnectionStatus>>(
        "/api/integrations/xero/status",
      );
      return unwrapApiData(raw);
    },
    enabled,
    refetchOnWindowFocus: true,
  });
}

// ─── OAuth scopes (consent screen) ────────────────────────────────────────────

export function useXeroOAuthScopesQuery(enabled = true) {
  return useQuery({
    queryKey: qk.xeroOAuthScopes,
    queryFn: async () => {
      const raw = await apiGet<
        ApiSuccessEnvelope<{ scopes: XeroOAuthScopeDescription[] }>
      >("/api/integrations/xero/oauth-scopes");
      return unwrapApiData(raw)?.scopes ?? [];
    },
    enabled,
    staleTime: 60_000,
  });
}

// ─── Accounting settings ──────────────────────────────────────────────────────

export function useXeroAccountingSettingsQuery(enabled = true) {
  return useQuery({
    queryKey: qk.xeroAccountingSettings,
    queryFn: async () => {
      const raw = await apiGet<
        ApiSuccessEnvelope<{ connected: boolean; settings: XeroAccountingSettings }>
      >("/api/integrations/xero/accounting-settings");
      return unwrapApiData(raw);
    },
    enabled,
  });
}

export function useUpdateXeroAccountingSettingsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: Partial<XeroAccountingSettings>) => {
      const raw = await apiPatch<
        ApiSuccessEnvelope<{ settings: XeroAccountingSettings }>,
        Partial<XeroAccountingSettings>
      >("/api/integrations/xero/accounting-settings", body);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.xeroAccountingSettings });
    },
  });
}

// ─── Push mutations ───────────────────────────────────────────────────────────

export function useXeroPushEntityMutation(entity: XeroPushEntity) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<IntegrationPushResult>, Record<string, never>>(
        `/api/integrations/xero/push/${entity}`,
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.xeroStatus });
    },
  });
}

// ─── Sync logs ────────────────────────────────────────────────────────────────

export function useXeroSyncLogsQuery(params?: {
  entityType?: string;
  status?: string;
  take?: number;
  skip?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: [
      "integrations",
      "xero",
      "sync-logs",
      params?.entityType ?? "",
      params?.status ?? "",
      params?.take ?? 50,
      params?.skip ?? 0,
    ],
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (params?.entityType) sp.set("entityType", params.entityType);
      if (params?.status) sp.set("status", params.status);
      sp.set("take", String(params?.take ?? 50));
      sp.set("skip", String(params?.skip ?? 0));
      const raw = await apiGet<ApiSuccessEnvelope<IntegrationSyncLogsResponse>>(
        `/api/integrations/xero/sync-logs?${sp.toString()}`,
      );
      return unwrapApiData(raw) ?? { records: [], total: 0, take: 50, skip: 0 };
    },
    enabled: params?.enabled ?? true,
    staleTime: 60_000,
    refetchInterval: false,
    refetchOnWindowFocus: false,
  });
}

/** @deprecated Use useXeroSyncLogsQuery for Xero provider-specific logs */
export function useIntegrationSyncLogsQuery(params: {
  provider: string;
  entityId?: string;
  entityType?: string;
  limit?: number;
  enabled?: boolean;
}) {
  const isXero = params.provider.toLowerCase() === "xero";
  return useXeroSyncLogsQuery({
    entityType: params.entityType,
    take: params.limit,
    enabled: (params.enabled ?? true) && isXero,
  });
}
