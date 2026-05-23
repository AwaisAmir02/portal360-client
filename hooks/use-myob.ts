"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";
import type { EnqueueSyncResult } from "@/hooks/use-integrations-catalog";

export type MyobConnectionStatus = {
  connected: boolean;
  status: string;
  companyFileId?: string | null;
  companyFileName?: string | null;
  lastSyncAt?: string | null;
  tokenExpiresAt?: string | null;
  lastSyncError?: string | null;
};

export type MyobCompanyFile = {
  Id: string;
  Name: string;
  Uri: string;
};

export type MyobContact = {
  id: string;
  externalId: string;
  displayName?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  isCustomer?: boolean;
  isSupplier?: boolean;
  [key: string]: unknown;
};

export type MyobContactsPage = {
  items: MyobContact[];
  total: number;
  page: number;
  pageSize: number;
};

export type MyobDashboardOverview = {
  organisation?: {
    id?: string;
    name?: string;
    lastSyncAt?: string | null;
  };
  cards?: {
    totalIncome?: number;
    totalExpenses?: number;
    netProfit?: number;
    [key: string]: unknown;
  };
};

export type MyobOnboardingStatus = {
  connected: boolean;
  hasCompanySelected: boolean;
  currentStep: number;
  completedSteps: number[];
  lastUpdated?: string | null;
};

export type SelectMyobCompanyBody = {
  companyFileId: string;
  companyFileUri: string;
  companyFileName?: string;
};

export function useMyobConnectionStatusQuery(enabled = true) {
  return useQuery({
    queryKey: qk.myobConnectionStatus,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<MyobConnectionStatus>>(
        "/api/integrations/myob/status",
      );
      return unwrapApiData(raw);
    },
    enabled,
    refetchOnWindowFocus: true,
  });
}

export function useMyobCompaniesQuery(enabled = true) {
  return useQuery({
    queryKey: qk.myobCompanies,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<MyobCompanyFile[]>>(
        "/api/integrations/myob/companies",
      );
      return unwrapApiData(raw);
    },
    enabled,
  });
}

export function useMyobContactsQuery(options: {
  page?: number;
  pageSize?: number;
  q?: string;
  enabled?: boolean;
}) {
  const { page = 1, pageSize = 50, q, enabled = true } = options;
  return useQuery({
    queryKey: qk.myobContacts(page, q, pageSize),
    queryFn: async () => {
      const sp = new URLSearchParams({
        page: String(page),
        pageSize: String(pageSize),
      });
      if (q?.trim()) sp.set("q", q.trim());
      const raw = await apiGet<ApiSuccessEnvelope<MyobContactsPage>>(
        `/api/integrations/myob/contacts?${sp.toString()}`,
      );
      return unwrapApiData(raw);
    },
    enabled,
    refetchOnWindowFocus: true,
  });
}

export function useMyobDashboardQuery(enabled = true) {
  return useQuery({
    queryKey: qk.myobDashboard,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<MyobDashboardOverview>>(
        "/api/integrations/myob/dashboard/overview",
      );
      return unwrapApiData(raw);
    },
    enabled,
  });
}

export function useMyobOnboardingQuery(enabled = true) {
  return useQuery({
    queryKey: qk.myobOnboarding,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<MyobOnboardingStatus>>(
        "/api/integrations/myob/onboarding/status",
      );
      return unwrapApiData(raw);
    },
    enabled,
  });
}

export function useMyobOnboardingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { currentStep?: number; completedSteps?: number[] }) => {
      const raw = await apiPost<ApiSuccessEnvelope<MyobOnboardingStatus>, typeof body>(
        "/api/integrations/myob/onboarding/status",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.myobOnboarding });
    },
  });
}

export function useMyobSelectCompanyMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: SelectMyobCompanyBody) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<{ companyFileId: string; companyFileName: string; companyFileUri: string }>,
        typeof body
      >("/api/integrations/myob/select-company", body);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.myobConnectionStatus });
      void qc.invalidateQueries({ queryKey: qk.myobOnboarding });
      void qc.invalidateQueries({ queryKey: qk.integrations });
    },
  });
}

export function useMyobSyncMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<EnqueueSyncResult>, Record<string, never>>(
        "/api/integrations/myob/sync/full",
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.integrations });
      void qc.invalidateQueries({ queryKey: qk.myobConnectionStatus });
      void qc.invalidateQueries({ queryKey: ["integrations", "myob"] });
    },
  });
}

export function useMyobDisconnectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ disconnected: boolean }>>(
        "/api/integrations/myob/disconnect",
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.integrations });
      void qc.invalidateQueries({ queryKey: qk.myobConnectionStatus });
      void qc.invalidateQueries({ queryKey: ["integrations", "myob"] });
    },
  });
}

// ─── Push mutations ───────────────────────────────────────────────────────────

export type MyobPushEntity = "contact" | "invoice";

export type IntegrationPushResult = {
  synced: number;
  message?: string;
  queued?: boolean;
};

export function useMyobPushEntityMutation(entity: MyobPushEntity) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<IntegrationPushResult>, Record<string, never>>(
        `/api/integrations/myob/push/${entity}`,
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.myobConnectionStatus });
    },
  });
}

// ─── Invoices ─────────────────────────────────────────────────────────────────

export type MyobInvoice = {
  id: string;
  externalId: string;
  invoiceNumber?: string;
  date?: string;
  dueDate?: string;
  status?: string;
  totalAmount?: number;
  amountDue?: number;
  currency?: string;
  contactName?: string;
  [key: string]: unknown;
};

export type MyobInvoicesPage = {
  items: MyobInvoice[];
  total: number;
  page: number;
  pageSize: number;
};

export function useMyobInvoicesQuery(options: {
  page?: number;
  pageSize?: number;
  q?: string;
  enabled?: boolean;
}) {
  const { page = 1, pageSize = 50, q, enabled = true } = options;
  return useQuery({
    queryKey: ["integrations", "myob", "invoices", page, q ?? "", pageSize],
    queryFn: async () => {
      const sp = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
      if (q?.trim()) sp.set("q", q.trim());
      const raw = await apiGet<ApiSuccessEnvelope<MyobInvoicesPage>>(
        `/api/integrations/myob/invoices?${sp.toString()}`,
      );
      return unwrapApiData(raw);
    },
    enabled,
    refetchOnWindowFocus: true,
  });
}
