"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export interface QBCompany {
  realmId: string;
  companyName: string;
  isPrimary: boolean;
  isIgnored: boolean;
  isActive?: boolean;
  tenantType?: string;
  recordCounts?: Record<string, number>;
}

export interface QBDashboardHealth {
  status: "connected" | "needs_reauth" | "disconnected";
  primaryRealmId: string | null;
  primaryCompanyName: string | null;
  lastSyncAt: string | null;
}

export interface QBDashboardFilters {
  tenantIds?: string[];
  fromDate?: string;
  toDate?: string;
}

export interface QBDocumentSummary {
  cashAndBank: number;
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
}

export interface QBBalanceSheetSummary {
  totalAssets: number;
  totalLiabilities: number;
  equity: number;
}

export interface QBProfitAndLossSummary {
  totalIncome: number;
  totalExpenses: number;
  grossProfit: number;
  netProfit: number;
  profitMarginPct: number;
}

export interface QBCountsSummary {
  customers: number;
  vendors: number;
  employees: number;
  activeInvoices: number;
  accountsReceivable: number;
  accountsPayable: number;
}

export interface QBTrendSeries {
  label: string;
  income: number;
  expenses: number;
  netProfit: number;
}

export interface QBRecentInvoice {
  invoiceId: string;
  invoiceNumber: string;
  contactName: string;
  date: string;
  total: number;
  currencyCode?: string;
  status: string;
}

export interface QBFinancialDashboard {
  lastUpdatedAt: string;
  summary: QBDocumentSummary;
  balanceSheet: QBBalanceSheetSummary;
  profitAndLoss: QBProfitAndLossSummary;
  counts: QBCountsSummary;
  trend: {
    series: QBTrendSeries[];
  };
  recentInvoices: QBRecentInvoice[];
  primaryStatus: "connected" | "needs_reauth" | "disconnected";
  cacheOnly: boolean;
  tenantsIncluded: Array<{ realmId: string; tenantName: string }>;
}

export function useQBCompaniesQuery(enabled = true) {
  return useQuery({
    queryKey: qk.qbCompanies,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<QBCompany[]>>(
        "/api/integrations/quickbooks/companies",
      );
      return unwrapApiData(raw);
    },
    enabled,
  });
}

export function useQBSetPrimaryCompanyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ realmId }: { realmId: string }) => {
      const raw = await apiPost<ApiSuccessEnvelope<{ success: boolean }>, Record<string, never>>(
        `/api/integrations/quickbooks/companies/${realmId}/primary`,
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.qbCompanies });
      await qc.invalidateQueries({ queryKey: ["integrations", "quickbooks"] });
    },
  });
}

export function useQBSetCompanyIgnoredMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ realmId, ignored }: { realmId: string; ignored: boolean }) => {
      const path = ignored ? "ignore" : "restore";
      const raw = await apiPost<ApiSuccessEnvelope<{ success: boolean }>, Record<string, never>>(
        `/api/integrations/quickbooks/companies/${realmId}/${path}`,
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.qbCompanies });
      await qc.invalidateQueries({ queryKey: ["integrations", "quickbooks"] });
    },
  });
}

export function useQBDisconnectCompanyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (realmId: string) => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ success: boolean }>>(
        `/api/integrations/quickbooks/companies/${realmId}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.qbCompanies });
      await qc.invalidateQueries({ queryKey: ["integrations", "quickbooks"] });
    },
  });
}

export function useQBAddOrgMutation() {
  return useMutation({
    mutationFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<{ url: string; state?: string }>>(
        "/api/integrations/quickbooks/authorize",
      );
      return unwrapApiData(raw);
    },
  });
}

export function useQBDashboardHealthQuery(enabled = true) {
  return useQuery({
    queryKey: ["integrations", "quickbooks", "dashboard", "health"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<QBDashboardHealth>>(
        "/api/integrations/quickbooks/dashboard/health",
      );
      return unwrapApiData(raw);
    },
    enabled,
    staleTime: 5000, // Sync polling is fast
    refetchOnWindowFocus: true,
  });
}

export function useQBDashboardQuery(
  filters: QBDocumentSummary & QBDashboardFilters,
  options?: { enabled?: boolean },
) {
  const filterKey = {
    tenantIds: filters.tenantIds ?? [],
    fromDate: filters.fromDate ?? "",
    toDate: filters.toDate ?? "",
  };
  return useQuery({
    queryKey: qk.qbDashboardFull(filterKey),
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (filters.tenantIds?.length) {
        filters.tenantIds.forEach((id) => sp.append("tenantIds", id));
      }
      if (filters.fromDate) sp.set("fromDate", filters.fromDate);
      if (filters.toDate) sp.set("toDate", filters.toDate);
      const qs = sp.toString();
      const raw = await apiGet<ApiSuccessEnvelope<QBFinancialDashboard>>(
        `/api/integrations/quickbooks/dashboard${qs ? `?${qs}` : ""}`,
      );
      return unwrapApiData(raw);
    },
    enabled: options?.enabled !== false,
    staleTime: 10_000,
    refetchOnWindowFocus: false,
  });
}

export function useQBDashboardRefreshMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (filters: QBDocumentSummary & QBDashboardFilters) => {
      const sp = new URLSearchParams();
      if (filters.tenantIds?.length) {
        filters.tenantIds.forEach((id) => sp.append("tenantIds", id));
      }
      if (filters.fromDate) sp.set("fromDate", filters.fromDate);
      if (filters.toDate) sp.set("toDate", filters.toDate);
      sp.set("force", "true");
      const qs = sp.toString();
      const raw = await apiGet<ApiSuccessEnvelope<QBFinancialDashboard>>(
        `/api/integrations/quickbooks/dashboard${qs ? `?${qs}` : ""}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: async (data, filters) => {
      const filterKey = {
        tenantIds: filters.tenantIds ?? [],
        fromDate: filters.fromDate ?? "",
        toDate: filters.toDate ?? "",
      };
      qc.setQueryData(qk.qbDashboardFull(filterKey), data);
      await qc.invalidateQueries({ queryKey: ["integrations", "quickbooks", "dashboard"] });
    },
  });
}
