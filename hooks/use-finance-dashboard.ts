"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPatch } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";
import type {
  AccountingFile,
  AccountingFilesResponse,
  ConsolidatedDashboardResponse,
  DashboardHealthResponse,
  EntityFinancialsResponse,
  FinanceDashboardFilters,
  IntegrationProvider,
  UpdateAccountingFileDto,
} from "@/lib/finance-types";

function buildFinanceParams(filters: Omit<FinanceDashboardFilters, "scope">): URLSearchParams {
  const sp = new URLSearchParams();
  if (filters.entityIds?.length) filters.entityIds.forEach((id) => sp.append("entityIds", id));
  if (filters.fileRefs?.length) filters.fileRefs.forEach((r) => sp.append("fileRefs", r));
  if (filters.fromDate) sp.set("fromDate", filters.fromDate);
  if (filters.toDate) sp.set("toDate", filters.toDate);
  if (filters.force) sp.set("force", "true");
  return sp;
}

export function useFinanceFilesQuery(enabled = true) {
  return useQuery({
    queryKey: qk.financeFiles,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<AccountingFilesResponse>>(
        "/api/integrations/finance/files",
      );
      return unwrapApiData(raw);
    },
    enabled,
    staleTime: 2 * 60_000,
  });
}

export function useUpdateAccountingFileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      provider,
      fileId,
      dto,
    }: {
      provider: IntegrationProvider;
      fileId: string;
      dto: UpdateAccountingFileDto;
    }) => {
      const raw = await apiPatch<ApiSuccessEnvelope<AccountingFile>>(
        `/api/integrations/finance/files/${provider}/${fileId}`,
        dto,
      );
      return unwrapApiData(raw);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.financeFiles });
      await qc.invalidateQueries({ queryKey: ["finance", "dashboard"] });
    },
  });
}

export function useFinanceDashboardQuery(
  filters: FinanceDashboardFilters,
  options?: { enabled?: boolean },
) {
  const filterKey = {
    scope: filters.scope,
    entityIds: filters.entityIds ?? [],
    fileRefs: filters.fileRefs ?? [],
    fromDate: filters.fromDate ?? "",
    toDate: filters.toDate ?? "",
  };
  return useQuery({
    queryKey: qk.financeDashboard(filterKey),
    queryFn: async () => {
      const sp = buildFinanceParams(filters);
      sp.set("scope", filters.scope);
      const raw = await apiGet<ApiSuccessEnvelope<ConsolidatedDashboardResponse>>(
        `/api/integrations/finance/dashboard?${sp.toString()}`,
      );
      return unwrapApiData(raw);
    },
    enabled: options?.enabled !== false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useFinanceDashboardRefreshMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (filters: FinanceDashboardFilters) => {
      const sp = buildFinanceParams({ ...filters, force: true });
      sp.set("scope", filters.scope);
      const raw = await apiGet<ApiSuccessEnvelope<ConsolidatedDashboardResponse>>(
        `/api/integrations/finance/dashboard?${sp.toString()}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ["finance", "dashboard"] });
    },
  });
}

export function useFinanceDashboardHealthQuery(enabled = true) {
  return useQuery({
    queryKey: ["finance", "dashboard", "health"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<DashboardHealthResponse>>(
        "/api/integrations/finance/dashboard/health",
      );
      return unwrapApiData(raw);
    },
    enabled,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useEntityFinancialsQuery(
  entityId: string,
  filters: { fromDate?: string; toDate?: string },
  options?: { enabled?: boolean },
) {
  const filterKey = { fromDate: filters.fromDate ?? "", toDate: filters.toDate ?? "" };
  return useQuery({
    queryKey: qk.financeEntityFinancials(entityId, filterKey),
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (filters.fromDate) sp.set("fromDate", filters.fromDate);
      if (filters.toDate) sp.set("toDate", filters.toDate);
      const qs = sp.toString();
      const raw = await apiGet<ApiSuccessEnvelope<EntityFinancialsResponse>>(
        `/api/crm/entities/${entityId}/financials${qs ? `?${qs}` : ""}`,
      );
      return unwrapApiData(raw);
    },
    enabled: options?.enabled !== false && Boolean(entityId),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
}
