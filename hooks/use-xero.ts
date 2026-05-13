"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost } from "@/lib/api-client";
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

export type IntegrationSyncLog = {
  id: string;
  provider: string;
  entityType: string;
  status: "success" | "error" | "pending";
  syncedAt: string | null;
  errorMessage?: string | null;
  recordCount?: number | null;
};

export function useIntegrationSyncLogsQuery(params: {
  provider: string;
  entityId?: string;
  entityType?: string;
  limit?: number;
  enabled?: boolean;
}) {
  return useQuery({
    queryKey: qk.integrationSyncLogs(
      params.provider,
      params.entityId ?? "",
      params.entityType ?? "",
    ),
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (params.entityId) sp.set("portalEntityId", params.entityId);
      if (params.entityType) sp.set("entityType", params.entityType);
      if (params.limit) sp.set("limit", String(params.limit));
      const raw = await apiGet<ApiSuccessEnvelope<IntegrationSyncLog[]>>(
        `/api/integrations/${params.provider}/sync-logs?${sp.toString()}`,
      );
      return unwrapApiData(raw) ?? [];
    },
    enabled: params.enabled ?? true,
  });
}
