"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";
import type { EnqueueSyncResult } from "@/hooks/use-integrations-catalog";

export type QBConnectionStatus = {
  connected: boolean;
  connectionHealth: "not_connected" | "degraded" | "warning" | "healthy";
  reconnectRequired?: boolean;
  companyName?: string | null;
  realmId?: string | null;
  tokenExpiresAt?: string | null;
  lastSyncAt?: string | null;
  lastSyncError?: string | null;
};

export type QBCompanyInfo = {
  CompanyName?: string;
  LegalName?: string;
  Country?: string;
  FiscalYearStartMonth?: string;
  CompanyAddr?: Record<string, unknown>;
  [key: string]: unknown;
};

export type QBContact = {
  id: string;
  externalId: string;
  displayName?: string;
  email?: string;
  phone?: string;
  balance?: number;
  currency?: string;
  active?: boolean;
  [key: string]: unknown;
};

export type QBContactsPage = {
  items: QBContact[];
  total: number;
  page: number;
  pageSize: number;
};

export type QBVendor = {
  id: string;
  externalId: string;
  displayName?: string;
  email?: string;
  phone?: string;
  balance?: number;
  currency?: string;
  active?: boolean;
  [key: string]: unknown;
};

export type QBVendorsPage = {
  items: QBVendor[];
  total: number;
  page: number;
  pageSize: number;
};

export type QBAccount = {
  id: string;
  externalId: string;
  name?: string;
  accountType?: string;
  accountSubType?: string;
  currentBalance?: number;
  currency?: string;
  active?: boolean;
  [key: string]: unknown;
};

export type QBAccountsPage = {
  items: QBAccount[];
  total: number;
  page: number;
  pageSize: number;
};

export type QBInvoice = {
  id: string;
  externalId: string;
  docNumber?: string;
  txnDate?: string;
  dueDate?: string;
  totalAmt?: number;
  balance?: number;
  currency?: string;
  status?: string;
  customerName?: string;
  customerId?: string;
  lineItems?: Array<{
    description?: string;
    amount?: number;
    qty?: number;
    unitPrice?: number;
  }>;
  [key: string]: unknown;
};

export type QBInvoicesPage = {
  items: QBInvoice[];
  total: number;
  page: number;
  pageSize: number;
};

export type QBOnboardingStatus = {
  currentStep: number;
  isSkipped: boolean;
  completedSteps: number[];
  status: string;
  lastUpdated?: string | null;
};

export type CreateQBInvoiceBody = {
  customerId: string;
  lineItems: Array<{
    description: string;
    amount: number;
    qty?: number;
    unitPrice?: number;
    serviceDate?: string;
  }>;
  dueDate?: string;
  docNumber?: string;
  memo?: string;
};

export type CreateQBInvoiceResult = {
  created: boolean;
  invoiceId?: string;
  docNumber?: string;
};

export function useQBConnectionStatusQuery(enabled = true) {
  return useQuery({
    queryKey: qk.qbConnectionStatus,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<QBConnectionStatus>>(
        "/api/integrations/quickbooks/connection-status",
      );
      return unwrapApiData(raw);
    },
    enabled,
    refetchOnWindowFocus: true,
  });
}

export function useQBCompanyInfoQuery(enabled = true) {
  return useQuery({
    queryKey: qk.qbCompanyInfo,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<QBCompanyInfo>>(
        "/api/integrations/quickbooks/company-info",
      );
      return unwrapApiData(raw);
    },
    enabled,
  });
}

export function useQBContactsQuery(options: {
  page?: number;
  pageSize?: number;
  q?: string;
  enabled?: boolean;
}) {
  const { page = 1, pageSize = 50, q, enabled = true } = options;
  return useQuery({
    queryKey: qk.qbContacts(page, q, pageSize),
    queryFn: async () => {
      const sp = new URLSearchParams({ page: String(page), limit: String(pageSize) });
      if (q?.trim()) sp.set("search", q.trim());
      const raw = await apiGet<ApiSuccessEnvelope<any>>(
        `/api/integrations/quickbooks/contacts?${sp.toString()}`,
      );
      const res = unwrapApiData(raw);
      const rawItems: any[] = res.data ?? res.items ?? [];
      return {
        items: rawItems.map((r) => ({
          id: r.id ?? r.Id ?? r.externalId ?? String(r.Id),
          externalId: r.externalId ?? r.Id ?? "",
          displayName: r.displayName ?? r.DisplayName ?? undefined,
          email: r.email ?? r.PrimaryEmailAddr?.Address ?? undefined,
          phone: r.phone ?? r.PrimaryPhone?.FreeFormNumber ?? undefined,
          balance: r.balance ?? r.Balance ?? undefined,
          currency: r.currency ?? r.CurrencyRef?.value ?? undefined,
          active: r.active ?? r.Active ?? true,
        })) as QBContact[],
        total: res.total ?? 0,
        page: res.page ?? page,
        pageSize: res.limit ?? res.pageSize ?? pageSize,
      } as QBContactsPage;
    },
    enabled,
    refetchOnWindowFocus: true,
  });
}

export function useQBVendorsQuery(options: {
  page?: number;
  pageSize?: number;
  q?: string;
  enabled?: boolean;
}) {
  const { page = 1, pageSize = 50, q, enabled = true } = options;
  return useQuery({
    queryKey: qk.qbVendors(page, q, pageSize),
    queryFn: async () => {
      const sp = new URLSearchParams({ page: String(page), limit: String(pageSize) });
      if (q?.trim()) sp.set("search", q.trim());
      const raw = await apiGet<ApiSuccessEnvelope<any>>(
        `/api/integrations/quickbooks/vendors?${sp.toString()}`,
      );
      const res = unwrapApiData(raw);
      const rawItems: any[] = res.data ?? res.items ?? [];
      return {
        items: rawItems.map((r) => ({
          id: r.id ?? r.Id ?? r.externalId ?? String(r.Id),
          externalId: r.externalId ?? r.Id ?? "",
          displayName: r.displayName ?? r.DisplayName ?? undefined,
          email: r.email ?? r.PrimaryEmailAddr?.Address ?? undefined,
          phone: r.phone ?? r.PrimaryPhone?.FreeFormNumber ?? undefined,
          balance: r.balance ?? r.Balance ?? undefined,
          currency: r.currency ?? r.CurrencyRef?.value ?? undefined,
          active: r.active ?? r.Active ?? true,
        })) as QBVendor[],
        total: res.total ?? 0,
        page: res.page ?? page,
        pageSize: res.limit ?? res.pageSize ?? pageSize,
      } as QBVendorsPage;
    },
    enabled,
    refetchOnWindowFocus: true,
  });
}

export function useQBAccountsQuery(options: {
  page?: number;
  pageSize?: number;
  q?: string;
  type?: string;
  enabled?: boolean;
}) {
  const { page = 1, pageSize = 50, q, type, enabled = true } = options;
  return useQuery({
    queryKey: [...qk.qbAccounts(page, q, pageSize), type ?? ""],
    queryFn: async () => {
      const sp = new URLSearchParams({ page: String(page), limit: String(pageSize) });
      if (q?.trim()) sp.set("search", q.trim());
      if (type) sp.set("type", type);
      const raw = await apiGet<ApiSuccessEnvelope<any>>(
        `/api/integrations/quickbooks/accounts?${sp.toString()}`,
      );
      const res = unwrapApiData(raw);
      const rawItems: any[] = res.data ?? res.items ?? [];
      return {
        items: rawItems.map((r) => ({
          id: r.id ?? r.Id ?? String(r.Id),
          externalId: r.externalId ?? r.Id ?? "",
          name: r.name ?? r.Name ?? r.AccountAlias ?? undefined,
          accountType: r.accountType ?? r.AccountType ?? undefined,
          accountSubType: r.accountSubType ?? r.AccountSubType ?? undefined,
          currentBalance: r.currentBalance ?? r.CurrentBalance ?? r.Balance ?? undefined,
          currency: r.currency ?? r.CurrencyRef?.value ?? undefined,
          active: r.active ?? r.Active ?? true,
        })) as QBAccount[],
        total: res.total ?? 0,
        page: res.page ?? page,
        pageSize: res.limit ?? res.pageSize ?? pageSize,
      } as QBAccountsPage;
    },
    enabled,
    refetchOnWindowFocus: true,
  });
}

export function useQBInvoicesQuery(options: {
  page?: number;
  pageSize?: number;
  q?: string;
  enabled?: boolean;
}) {
  const { page = 1, pageSize = 50, q, enabled = true } = options;
  return useQuery({
    queryKey: qk.qbInvoices(page, q, pageSize),
    queryFn: async () => {
      const sp = new URLSearchParams({ page: String(page), limit: String(pageSize) });
      if (q?.trim()) sp.set("search", q.trim());
      const raw = await apiGet<ApiSuccessEnvelope<any>>(
        `/api/integrations/quickbooks/invoices?${sp.toString()}`,
      );
      const res = unwrapApiData(raw);
      const rawItems: any[] = res.data ?? res.items ?? [];
      return {
        items: rawItems.map((r) => ({
          id: r.id ?? r.Id ?? String(r.Id),
          externalId: r.externalId ?? r.Id ?? "",
          docNumber: r.docNumber ?? r.DocNumber ?? undefined,
          txnDate: r.txnDate ?? r.TxnDate ?? undefined,
          dueDate: r.dueDate ?? r.DueDate ?? undefined,
          totalAmt: r.totalAmt ?? r.TotalAmt ?? undefined,
          balance: r.balance ?? r.Balance ?? undefined,
          currency: r.currency ?? r.CurrencyRef?.value ?? undefined,
          status: r.status ?? r.EmailStatus ?? undefined,
          customerName: r.customerName ?? r.CustomerRef?.name ?? undefined,
          customerId: r.customerId ?? r.CustomerRef?.value ?? undefined,
          lineItems: (r.lineItems ?? r.Line ?? [])
            .filter((li: any) => li.DetailType === "SalesItemLineDetail")
            .map((li: any) => ({
              description: li.description ?? li.Description ?? undefined,
              amount: li.amount ?? li.Amount ?? undefined,
              qty: li.qty ?? li.SalesItemLineDetail?.Qty ?? undefined,
              unitPrice: li.unitPrice ?? li.SalesItemLineDetail?.UnitPrice ?? undefined,
            })),
        })) as QBInvoice[],
        total: res.total ?? 0,
        page: res.page ?? page,
        pageSize: res.limit ?? res.pageSize ?? pageSize,
      } as QBInvoicesPage;
    },
    enabled,
    refetchOnWindowFocus: true,
  });
}

export function useQBOnboardingQuery(enabled = true) {
  return useQuery({
    queryKey: qk.qbOnboarding,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<QBOnboardingStatus>>(
        "/api/integrations/quickbooks/onboarding-status",
      );
      return unwrapApiData(raw);
    },
    enabled,
  });
}

export function useQBOnboardingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: Partial<QBOnboardingStatus>) => {
      const raw = await apiPost<ApiSuccessEnvelope<QBOnboardingStatus>, typeof body>(
        "/api/integrations/quickbooks/onboarding-status",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.qbOnboarding });
    },
  });
}

export function useCreateQBInvoiceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateQBInvoiceBody) => {
      const raw = await apiPost<ApiSuccessEnvelope<CreateQBInvoiceResult>, typeof body>(
        "/api/integrations/quickbooks/invoices",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["integrations", "quickbooks", "invoices"] });
      void qc.invalidateQueries({ queryKey: qk.integrations });
    },
  });
}

export function useQBSyncMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<EnqueueSyncResult>, Record<string, never>>(
        "/api/integrations/quickbooks/sync-all",
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.integrations });
      void qc.invalidateQueries({ queryKey: qk.qbConnectionStatus });
      void qc.invalidateQueries({ queryKey: ["integrations", "quickbooks"] });
    },
  });
}

export function useQBDisconnectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ disconnected: boolean }>>(
        "/api/integrations/quickbooks/disconnect",
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.integrations });
      void qc.invalidateQueries({ queryKey: qk.qbConnectionStatus });
      void qc.invalidateQueries({ queryKey: ["integrations", "quickbooks"] });
    },
  });
}

// ─── Push mutations ───────────────────────────────────────────────────────────

export type QBPushEntity = "customer" | "invoice";

export type IntegrationPushResult = {
  synced: number;
  message?: string;
  queued?: boolean;
};

export function useQBPushEntityMutation(entity: QBPushEntity) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<IntegrationPushResult>, Record<string, never>>(
        `/api/integrations/quickbooks/push/${entity}`,
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.qbConnectionStatus });
    },
  });
}
