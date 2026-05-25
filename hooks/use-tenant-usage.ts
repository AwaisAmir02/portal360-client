"use client";

import { useQuery } from "@tanstack/react-query";

import { apiGet } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";
import type { QueryClient } from "@tanstack/react-query";

export type TenantUsageMeter = {
  used: number;
  limit: number | null;
  percentUsed: number | null;
};

export type TenantUsageSnapshot = {
  planName: string | null;
  planCode: string | null;
  subscriptionStatus: string | null;
  storage: {
    usedBytes: number;
    limitBytes: number | null;
    percentUsed: number | null;
    limitLabel: string | null;
  };
  users: TenantUsageMeter;
  /** Productivity Centre worksheets (`maxWorksheets`). */
  worksheets: TenantUsageMeter;
  /** CRM client groups / households (`maxWorkspaces`). */
  clientRecords: TenantUsageMeter;
  contacts: TenantUsageMeter;
  /** Legal entities — companies, trusts (`maxClients`). */
  crmEntities: TenantUsageMeter;
  /** Contacts with portal login enabled. */
  portalSeats: TenantUsageMeter;
  tasks: TenantUsageMeter;
};

async function fetchTenantUsage() {
  const raw = await apiGet<ApiSuccessEnvelope<TenantUsageSnapshot>>(
    "/api/billing/tenant-usage",
  );
  return unwrapApiData(raw);
}

/** Aggregated plan usage: storage, seats, client workspaces, CRM contacts/entities, tasks. */
export function useTenantUsageQuery(opts?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.tenantUsage,
    queryFn: fetchTenantUsage,
    staleTime: 30_000,
    enabled: opts?.enabled !== false,
  });
}

export function invalidateTenantUsageQuery(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: qk.tenantUsage });
}
