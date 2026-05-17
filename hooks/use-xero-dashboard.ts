"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";
import type {
  XeroBSFilters,
  XeroBSReport,
  XeroDashboardBankTransaction,
  XeroDashboardFilters,
  XeroDashboardHealth,
  XeroDashboardTenant,
  XeroFinancialDashboard,
  XeroPLFilters,
  XeroPLReport,
} from "@/lib/xero-dashboard-types";

function buildDashboardParams(
  filters: XeroDashboardFilters,
  extra?: { force?: boolean },
): URLSearchParams {
  const sp = new URLSearchParams();
  if (filters.tenantIds?.length) {
    filters.tenantIds.forEach((id) => sp.append("tenantIds", id));
  }
  if (filters.fromDate) sp.set("fromDate", filters.fromDate);
  if (filters.toDate) sp.set("toDate", filters.toDate);
  if (extra?.force) sp.set("force", "true");
  return sp;
}

export function useXeroDashboardTenantsQuery(enabled = true) {
  return useQuery({
    queryKey: qk.xeroDashboardTenants,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<XeroDashboardTenant[]>>(
        "/api/integrations/xero/dashboard/tenants",
      );
      return unwrapApiData(raw);
    },
    enabled,
    staleTime: 60_000,
  });
}

export function useXeroDashboardHealthQuery(enabled = true) {
  return useQuery({
    queryKey: ["integrations", "xero", "dashboard", "health"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<XeroDashboardHealth>>(
        "/api/integrations/xero/dashboard/health",
      );
      return unwrapApiData(raw);
    },
    enabled,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useXeroDashboardQuery(
  filters: XeroDashboardFilters,
  options?: { enabled?: boolean },
) {
  const filterKey = {
    tenantIds: filters.tenantIds ?? [],
    fromDate: filters.fromDate ?? "",
    toDate: filters.toDate ?? "",
  };
  return useQuery({
    queryKey: qk.xeroDashboard(filterKey),
    queryFn: async () => {
      const sp = buildDashboardParams(filters);
      const qs = sp.toString();
      const raw = await apiGet<ApiSuccessEnvelope<XeroFinancialDashboard>>(
        `/api/integrations/xero/dashboard${qs ? `?${qs}` : ""}`,
      );
      return unwrapApiData(raw);
    },
    enabled: options?.enabled !== false,
    staleTime: 30_000,
    refetchOnWindowFocus: false,
  });
}

export function useXeroDashboardRefreshMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (filters: XeroDashboardFilters) => {
      const sp = buildDashboardParams(filters, { force: true });
      const qs = sp.toString();
      const raw = await apiGet<ApiSuccessEnvelope<XeroFinancialDashboard>>(
        `/api/integrations/xero/dashboard${qs ? `?${qs}` : ""}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: async (data, filters) => {
      const filterKey = {
        tenantIds: filters.tenantIds ?? [],
        fromDate: filters.fromDate ?? "",
        toDate: filters.toDate ?? "",
      };
      qc.setQueryData(qk.xeroDashboard(filterKey), data);
      await qc.invalidateQueries({ queryKey: ["integrations", "xero", "dashboard"] });
    },
  });
}

export function useXeroPLReportQuery(
  filters: XeroPLFilters,
  options?: { enabled?: boolean },
) {
  const filterKey = {
    tenantIds: filters.tenantIds ?? [],
    fromDate: filters.fromDate ?? "",
    toDate: filters.toDate ?? "",
    periods: filters.periods ?? 0,
    timeframe: filters.timeframe ?? "",
    paymentsOnly: filters.paymentsOnly ?? false,
  };
  return useQuery({
    queryKey: qk.xeroPLReport(filterKey),
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (filters.tenantIds?.length) filters.tenantIds.forEach((id) => sp.append("tenantIds", id));
      if (filters.fromDate) sp.set("fromDate", filters.fromDate);
      if (filters.toDate) sp.set("toDate", filters.toDate);
      if (filters.periods) sp.set("periods", String(filters.periods));
      if (filters.timeframe) sp.set("timeframe", filters.timeframe);
      if (filters.paymentsOnly) sp.set("paymentsOnly", "true");
      const raw = await apiGet<ApiSuccessEnvelope<XeroPLReport>>(
        `/api/integrations/xero/dashboard/reports/profit-and-loss?${sp.toString()}`,
      );
      return unwrapApiData(raw);
    },
    enabled: options?.enabled !== false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useXeroBSReportQuery(
  filters: XeroBSFilters,
  options?: { enabled?: boolean },
) {
  const filterKey = {
    tenantIds: filters.tenantIds ?? [],
    date: filters.date ?? "",
    periods: filters.periods ?? 0,
    timeframe: filters.timeframe ?? "",
    paymentsOnly: filters.paymentsOnly ?? false,
  };
  return useQuery({
    queryKey: qk.xeroBSReport(filterKey),
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (filters.tenantIds?.length) filters.tenantIds.forEach((id) => sp.append("tenantIds", id));
      if (filters.date) sp.set("date", filters.date);
      if (filters.periods) sp.set("periods", String(filters.periods));
      if (filters.timeframe) sp.set("timeframe", filters.timeframe);
      if (filters.paymentsOnly) sp.set("paymentsOnly", "true");
      const raw = await apiGet<ApiSuccessEnvelope<XeroBSReport>>(
        `/api/integrations/xero/dashboard/reports/balance-sheet?${sp.toString()}`,
      );
      return unwrapApiData(raw);
    },
    enabled: options?.enabled !== false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}

export function useXeroBankTransactionsQuery(
  tenantIds: string[],
  limit = 200,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: qk.xeroDashboardBankTx(tenantIds, limit),
    queryFn: async () => {
      const sp = new URLSearchParams({ limit: String(limit) });
      if (tenantIds.length) tenantIds.forEach((id) => sp.append("tenantIds", id));
      const raw = await apiGet<ApiSuccessEnvelope<XeroDashboardBankTransaction[]>>(
        `/api/integrations/xero/dashboard/recent-bank-transactions?${sp.toString()}`,
      );
      return unwrapApiData(raw);
    },
    enabled: options?.enabled !== false,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
}
