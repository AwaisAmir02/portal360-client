"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export interface MYOBCompany {
  companyFileId: string;
  companyFileName: string;
  isPrimary: boolean;
  isIgnored: boolean;
  isActive?: boolean;
  tenantType?: string;
  recordCounts?: Record<string, number>;
}

export interface MYOBDashboardHealth {
  status: "connected" | "needs_reauth" | "disconnected";
  primaryCompanyFileId: string | null;
  primaryCompanyFileName: string | null;
  companyFileUri: string | null;
  lastSyncAt: string | null;
}

export interface MYOBDashboardFilters {
  tenantIds?: string[];
  fromDate?: string;
  toDate?: string;
}

export interface MYOBDocumentSummary {
  cashAndBank: number;
  totalIncome: number;
  totalExpenses: number;
  netProfit: number;
}

export interface MYOBBalanceSheetSummary {
  totalAssets: number;
  totalLiabilities: number;
  equity: number;
}

export interface MYOBProfitAndLossSummary {
  totalIncome: number;
  totalExpenses: number;
  grossProfit: number;
  netProfit: number;
  profitMarginPct: number;
}

export interface MYOBCountsSummary {
  customers: number;
  vendors: number;
  employees: number;
  activeInvoices: number;
  accountsReceivable: number;
  accountsPayable: number;
}

export interface MYOBTrendSeries {
  label: string;
  income: number;
  expenses: number;
  netProfit: number;
}

export interface MYOBRecentInvoice {
  invoiceId: string;
  invoiceNumber: string;
  contactName: string;
  date: string;
  total: number;
  currencyCode?: string;
  status: string;
}

export interface MYOBRecentTransaction {
  type: "Spend" | "Receive";
  date: string;
  amount: number;
  memo?: string;
}

export interface MYOBFinancialDashboard {
  lastUpdatedAt: string;
  summary: MYOBDocumentSummary;
  balanceSheet: MYOBBalanceSheetSummary;
  profitAndLoss: MYOBProfitAndLossSummary;
  counts: MYOBCountsSummary;
  trend: {
    series: MYOBTrendSeries[];
  };
  recentInvoices: MYOBRecentInvoice[];
  primaryStatus: "connected" | "needs_reauth" | "disconnected";
  cacheOnly: boolean;
  tenantsIncluded: Array<{ companyFileId: string; tenantName: string }>;
}

export function useMyobCompaniesQuery(enabled = true) {
  return useQuery({
    queryKey: qk.myobCompaniesConnected,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<MYOBCompany[]>>(
        "/api/integrations/myob/companies/connected",
      );
      return unwrapApiData(raw);
    },
    enabled,
  });
}

export function useMyobSetPrimaryCompanyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ companyFileId }: { companyFileId: string }) => {
      const raw = await apiPost<ApiSuccessEnvelope<{ success: boolean }>, Record<string, never>>(
        `/api/integrations/myob/companies/${companyFileId}/primary`,
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.myobCompaniesConnected });
      await qc.invalidateQueries({ queryKey: ["integrations", "myob"] });
    },
  });
}

export function useMyobSetCompanyIgnoredMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ companyFileId, ignored }: { companyFileId: string; ignored: boolean }) => {
      const path = ignored ? "ignore" : "restore";
      const raw = await apiPost<ApiSuccessEnvelope<{ success: boolean }>, Record<string, never>>(
        `/api/integrations/myob/companies/${companyFileId}/${path}`,
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.myobCompaniesConnected });
      await qc.invalidateQueries({ queryKey: ["integrations", "myob"] });
    },
  });
}

export function useMyobDisconnectCompanyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (companyFileId: string) => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ success: boolean }>>(
        `/api/integrations/myob/companies/${companyFileId}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: qk.myobCompaniesConnected });
      await qc.invalidateQueries({ queryKey: ["integrations", "myob"] });
    },
  });
}

export function useMyobAddOrgMutation() {
  return useMutation({
    mutationFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<{ url: string; state?: string }>>(
        "/api/integrations/myob/authorize",
      );
      return unwrapApiData(raw);
    },
  });
}

export function useMyobDashboardHealthQuery(enabled = true) {
  return useQuery({
    queryKey: ["integrations", "myob", "dashboard", "health"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<MYOBDashboardHealth>>(
        "/api/integrations/myob/dashboard/health",
      );
      return unwrapApiData(raw);
    },
    enabled,
    staleTime: 5000,
    refetchOnWindowFocus: true,
  });
}

export function useMyobDashboardQuery(
  filters: MYOBDocumentSummary & MYOBDashboardFilters,
  options?: { enabled?: boolean },
) {
  const filterKey = {
    tenantIds: filters.tenantIds ?? [],
    fromDate: filters.fromDate ?? "",
    toDate: filters.toDate ?? "",
  };
  return useQuery({
    queryKey: qk.myobDashboardFull(filterKey),
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (filters.tenantIds?.length) {
        filters.tenantIds.forEach((id) => sp.append("tenantIds", id));
      }
      if (filters.fromDate) sp.set("fromDate", filters.fromDate);
      if (filters.toDate) sp.set("toDate", filters.toDate);
      const qs = sp.toString();
      const raw = await apiGet<ApiSuccessEnvelope<MYOBFinancialDashboard>>(
        `/api/integrations/myob/dashboard${qs ? `?${qs}` : ""}`,
      );
      return unwrapApiData(raw);
    },
    enabled: options?.enabled !== false,
    staleTime: 10_000,
    refetchOnWindowFocus: false,
  });
}

export function useMyobDashboardRefreshMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (filters: MYOBDocumentSummary & MYOBDashboardFilters) => {
      const sp = new URLSearchParams();
      if (filters.tenantIds?.length) {
        filters.tenantIds.forEach((id) => sp.append("tenantIds", id));
      }
      if (filters.fromDate) sp.set("fromDate", filters.fromDate);
      if (filters.toDate) sp.set("toDate", filters.toDate);
      sp.set("force", "true");
      const qs = sp.toString();
      const raw = await apiGet<ApiSuccessEnvelope<MYOBFinancialDashboard>>(
        `/api/integrations/myob/dashboard${qs ? `?${qs}` : ""}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: async (data, filters) => {
      const filterKey = {
        tenantIds: filters.tenantIds ?? [],
        fromDate: filters.fromDate ?? "",
        toDate: filters.toDate ?? "",
      };
      qc.setQueryData(qk.myobDashboardFull(filterKey), data);
      await qc.invalidateQueries({ queryKey: ["integrations", "myob", "dashboard"] });
    },
  });
}

export function useMyobRecentTransactionsQuery(
  tenantIds: string[],
  limit = 200,
  options?: { enabled?: boolean },
) {
  return useQuery({
    queryKey: ["integrations", "myob", "dashboard", "recent-transactions", tenantIds, limit],
    queryFn: async () => {
      const sp = new URLSearchParams({ limit: String(limit) });
      if (tenantIds.length) {
        tenantIds.forEach((id) => sp.append("tenantIds", id));
      }
      const raw = await apiGet<ApiSuccessEnvelope<MYOBRecentTransaction[]>>(
        `/api/integrations/myob/dashboard/recent-transactions?${sp.toString()}`,
      );
      return unwrapApiData(raw);
    },
    enabled: options?.enabled !== false,
    staleTime: 10_000,
    refetchOnWindowFocus: false,
  });
}
