"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type IntegrationConnectionRow = {
  id: string;
  provider: "XERO" | "MYOB" | "QUICKBOOKS" | "GMAIL" | "OUTLOOK";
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
  payload?: unknown;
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
    xeroInvoice?: {
      invoiceId?: string;
      invoiceNumber?: string;
      status?: string;
      type?: string;
      total?: number;
      amountDue?: number;
      subTotal?: number;
      totalTax?: number;
      currencyCode?: string;
      date?: string;
      dueDate?: string;
      reference?: string;
      contact?: { contactId?: string; name?: string; email?: string };
    };
    xeroAccount?: {
      accountId?: string;
      code?: string;
      name?: string;
      type?: string;
      status?: string;
      accountClass?: string;
      bankAccountNumber?: string;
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

export async function fetchSyncedDataPage(params: {
  provider: "XERO" | "MYOB" | "QUICKBOOKS";
  resourceType: string;
  page?: number;
  pageSize?: number;
  q?: string;
  sortBy?: "updatedAt" | "label" | "status" | "amount";
  sortDir?: "asc" | "desc";
}) {
  const sp = new URLSearchParams({
    provider: params.provider,
    resourceType: params.resourceType,
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 50),
  });
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.sortBy) sp.set("sortBy", params.sortBy);
  if (params.sortDir) sp.set("sortDir", params.sortDir);
  const raw = await apiGet<ApiSuccessEnvelope<SyncedDataPage>>(
    `/api/integrations/synced-data?${sp.toString()}`,
  );
  return unwrapApiData(raw);
}

export async function fetchXeroCachedRecordsPage(params: {
  tenantId?: string;
  resourceType: string;
  page?: number;
  pageSize?: number;
  force?: boolean;
  q?: string;
  sortBy?: "updatedAt" | "label" | "status" | "amount";
  sortDir?: "asc" | "desc";
}) {
  const sp = new URLSearchParams({
    resourceType: params.resourceType,
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 50),
  });
  if (params.tenantId) sp.set("tenantId", params.tenantId);
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.sortBy) sp.set("sortBy", params.sortBy);
  if (params.sortDir) sp.set("sortDir", params.sortDir);
  if (params.force) sp.set("force", "true");
  const raw = await apiGet<ApiSuccessEnvelope<SyncedDataPage>>(
    `/api/integrations/xero/cached-records?${sp.toString()}`,
  );
  return unwrapApiData(raw);
}

export function useIntegrationsQuery(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: qk.integrations,
    queryFn: fetchConnections,
    enabled: options?.enabled !== false,
  });
}

export type XeroConnectionStatus = {
  connected: boolean;
  connectionHealth: "not_connected" | "degraded" | "warning" | "healthy";
  reconnectRequired: boolean;
  tokenFreshnessWindowMinutes: number | null;
  totalOrganisations?: number;
  tenant: { id?: string | null; name?: string | null } | null;
  readiness: { accounting: boolean; practiceManager: boolean };
  lastSyncAt?: string | null;
  lastSyncError?: string | null;
  baseCurrencyCode?: string | null;
};

export function useXeroConnectionStatusQuery(
  enabled = true,
  options?: { refetchIntervalMs?: number },
) {
  return useQuery({
    queryKey: ["integrations", "xero", "status"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<XeroConnectionStatus>>(
        "/api/integrations/xero/status",
      );
      return unwrapApiData(raw);
    },
    enabled,
    refetchInterval: enabled ? (options?.refetchIntervalMs ?? false) : false,
    refetchOnWindowFocus: true,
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

export function useXeroSyncedRecordsQuery(options: {
  resourceType:
    | "Contacts"
    | "Invoices"
    | "Accounts"
    | "Payments"
    | "Items"
    | "TaxRates"
    | "PM_Jobs"
    | "PM_Clients"
    | "PM_Staff"
    | "PM_Tasks"
    | "PM_Time";
  page: number;
  pageSize?: number;
  enabled?: boolean;
  refetchIntervalMs?: number;
  q?: string;
  sortBy?: "updatedAt" | "label" | "status" | "amount";
  sortDir?: "asc" | "desc";
}) {
  const {
    resourceType,
    page,
    pageSize = 50,
    enabled = true,
    refetchIntervalMs,
    q,
    sortBy,
    sortDir,
  } = options;
  return useQuery({
    queryKey: [
      ...qk.integrationsSynced("XERO", resourceType, page),
      q ?? "",
      sortBy ?? "",
      sortDir ?? "",
    ],
    queryFn: () =>
      fetchSyncedDataPage({
        provider: "XERO",
        resourceType,
        page,
        pageSize,
        q,
        sortBy,
        sortDir,
      }),
    enabled,
    refetchInterval: enabled ? (refetchIntervalMs ?? false) : false,
    refetchOnWindowFocus: true,
  });
}

export function useXeroCachedRecordsQuery(options: {
  tenantId?: string | null;
  resourceType: "Contacts" | "Invoices" | "Accounts" | "TaxRates" | "Items";
  page: number;
  pageSize?: number;
  enabled?: boolean;
  refetchIntervalMs?: number;
  q?: string;
  sortBy?: "updatedAt" | "label" | "status" | "amount";
  sortDir?: "asc" | "desc";
  force?: boolean;
}) {
  const {
    tenantId,
    resourceType,
    page,
    pageSize = 50,
    enabled = true,
    refetchIntervalMs,
    q,
    sortBy,
    sortDir,
    force,
  } = options;
  return useQuery({
    queryKey: [
      "integrations",
      "xero",
      "cached",
      resourceType,
      tenantId ?? "",
      page,
      q ?? "",
      sortBy ?? "",
      sortDir ?? "",
      force ? "force" : "",
    ],
    queryFn: () =>
      fetchXeroCachedRecordsPage({
        tenantId: tenantId ?? undefined,
        resourceType,
        page,
        pageSize,
        q,
        sortBy,
        sortDir,
        force,
      }),
    enabled: enabled && Boolean(tenantId),
    staleTime: XERO_CACHED_STALE_MS,
    refetchInterval: refetchIntervalMs ? refetchIntervalMs : false,
    refetchOnWindowFocus: false,
  });
}

export function useXeroRefreshCachedRecordsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      tenantId: string;
      resourceType: "Contacts" | "Invoices" | "Accounts" | "TaxRates" | "Items";
    }) => {
      return fetchXeroCachedRecordsPage({
        tenantId: params.tenantId,
        resourceType: params.resourceType,
        page: 1,
        pageSize: 1,
        force: true,
      });
    },
    onSuccess: async (_data, vars) => {
      await qc.invalidateQueries({
        queryKey: ["integrations", "xero", "cached", vars.resourceType, vars.tenantId],
      });
      await qc.invalidateQueries({ queryKey: ["integrations", "synced"] });
      await qc.invalidateQueries({ queryKey: ["integrations", "xero", "dashboard"] });
    },
  });
}

export type AccountingProvider = "XERO" | "MYOB" | "QUICKBOOKS";
export type MailProvider = "GMAIL" | "OUTLOOK";
export type IntegrationProviderKey = AccountingProvider | MailProvider;

export function useDisconnectIntegrationMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (provider: IntegrationProviderKey) => {
      const accountingProviders: string[] = ["XERO", "QUICKBOOKS", "MYOB"];
      const path = accountingProviders.includes(provider)
        ? `/api/integrations/${provider.toLowerCase()}/disconnect`
        : `/api/integrations/${provider}`;
      const raw = await apiDelete<ApiSuccessEnvelope<{ disconnected: boolean }>>(path);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.integrations });
      void qc.invalidateQueries({ queryKey: ["integrations", "synced"] });
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "status"] });
      void qc.invalidateQueries({ queryKey: ["integrations", "quickbooks", "status"] });
      void qc.invalidateQueries({ queryKey: ["integrations", "myob", "status"] });
    },
  });
}

export type EnqueueSyncResult = {
  queued: boolean;
  ranInline?: boolean;
  provider: string;
  jobType: string;
  jobId?: string;
};

function syncPathForProvider(provider: AccountingProvider): string {
  if (provider === "MYOB") return "/api/integrations/myob/sync/full";
  return `/api/integrations/${provider.toLowerCase()}/sync-all`;
}

export function useEnqueueSyncMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (provider: AccountingProvider) => {
      const raw = await apiPost<ApiSuccessEnvelope<EnqueueSyncResult>, Record<string, never>>(
        syncPathForProvider(provider),
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_data, provider) => {
      void qc.invalidateQueries({ queryKey: qk.integrations });
      void qc.invalidateQueries({ queryKey: ["integrations", "synced"] });
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "cached"] });
      if (provider === "XERO") void qc.invalidateQueries({ queryKey: ["integrations", "xero", "status"] });
      if (provider === "QUICKBOOKS") void qc.invalidateQueries({ queryKey: ["integrations", "quickbooks", "status"] });
      if (provider === "MYOB") void qc.invalidateQueries({ queryKey: ["integrations", "myob", "status"] });
    },
  });
}

export type CreateXeroInvoiceBody = {
  contactId: string;
  dueDate?: string;
  reference?: string;
  date?: string;
  status?: "DRAFT" | "SUBMITTED" | "AUTHORISED";
  lineItems?: Array<{
    description: string;
    quantity: number;
    unitAmount: number;
    accountCode?: string;
    taxType?: string;
    itemCode?: string;
  }>;
  /** Legacy single-line */
  amount?: number;
  description?: string;
};

/** Connection status polling — conservative for Xero API limits. */
export const XERO_STATUS_REFETCH_MS = 90_000;

/** Optional background refresh for list pages (use sparingly). */
export const XERO_LIVE_REFETCH_MS = 90_000;

/** Cached Xero list data stays fresh without re-hitting Xero on every navigation. */
export const XERO_CACHED_STALE_MS = 120_000;

export function useCreateXeroInvoiceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateXeroInvoiceBody) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<{ created: boolean; invoiceId?: string; invoiceNumber?: string }>,
        CreateXeroInvoiceBody
      >("/api/integrations/xero/invoices", body);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["integrations", "synced"] });
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "cached"] });
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "status"] });
      void qc.invalidateQueries({ queryKey: qk.integrations });
    },
  });
}

export type CreateXeroItemBody = {
  code: string;
  name: string;
  description?: string;
  salesUnitPrice?: number;
  isSold?: boolean;
  isPurchased?: boolean;
  purchaseUnitPrice?: number;
};

export function useCreateXeroItemMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateXeroItemBody) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<{ created: boolean; itemId?: string | null; code?: string; name?: string }>,
        CreateXeroItemBody
      >("/api/integrations/xero/items", body);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["integrations", "synced"] });
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "cached", "Items"] });
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "status"] });
      void qc.invalidateQueries({ queryKey: qk.integrations });
    },
  });
}

/** Returns OAuth URL from backend (caller redirects browser). */
export async function getOAuthAuthorizeUrl(
  provider: "xero" | "myob" | "quickbooks" | "gmail" | "outlook" | "xpm",
) {
  if (provider === "xero") {
    const raw = await apiGet<ApiSuccessEnvelope<{ url: string; state: string; codeVerifier?: string }>>(
      "/api/integrations/xero/auth-url",
    );
    const result = unwrapApiData(raw);
    if (typeof sessionStorage !== "undefined") {
      // Always store state for CSRF validation in the client-side callback page
      sessionStorage.setItem("xero_state", result.state);
      // Store code_verifier if returned; if absent the backend manages PKCE server-side
      if (result.codeVerifier) {
        sessionStorage.setItem("xero_code_verifier", result.codeVerifier);
      }
    }
    return result;
  }
  if (provider === "xpm") {
    const raw = await apiGet<ApiSuccessEnvelope<{ url: string; state: string; codeVerifier: string }>>(
      "/api/integrations/xpm/authorize",
    );
    const result = unwrapApiData(raw);
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.setItem("xpm_code_verifier", result.codeVerifier);
      sessionStorage.setItem("xpm_state", result.state);
    }
    return result;
  }
  const path = `/api/integrations/${provider}/authorize`;
  const raw = await apiGet<ApiSuccessEnvelope<{ url: string; state: string }>>(path);
  return unwrapApiData(raw);
}

export function useXeroRetrySyncMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<EnqueueSyncResult>, Record<string, never>>(
        "/api/integrations/xero/retry-sync",
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.integrations });
      void qc.invalidateQueries({ queryKey: ["integrations", "synced"] });
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "status"] });
    },
  });
}

export type XeroOnboardingStatus = {
  currentStep: number;
  isSkipped: boolean;
  completedSteps: number[];
  status: string;
  lastUpdated: string | null;
};

export function useXeroOnboardingQuery(enabled = true) {
  return useQuery({
    queryKey: ["integrations", "xero", "onboarding"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<XeroOnboardingStatus>>(
        "/api/integrations/xero/onboarding-status",
      );
      return unwrapApiData(raw);
    },
    enabled,
  });
}

export function useXeroOnboardingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: Partial<XeroOnboardingStatus>) => {
      const raw = await apiPost<ApiSuccessEnvelope<XeroOnboardingStatus>, typeof body>(
        "/api/integrations/xero/onboarding-status",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "onboarding"] });
    },
  });
}

/** Activate or ignore a specific Xero tenant. Ignored tenants are excluded from sync. */
export function useXeroSetTenantIgnoredMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ tenantId, ignored }: { tenantId: string; ignored: boolean }) => {
      const raw = await apiPatch<
        ApiSuccessEnvelope<{ updated: boolean }>,
        { ignored: boolean }
      >(`/api/integrations/xero/tenants/${encodeURIComponent(tenantId)}`, { ignored });
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "tenants"] });
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "status"] });
      void qc.invalidateQueries({ queryKey: qk.integrations });
    },
  });
}

export function useXeroSetPrimaryTenantMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ tenantId }: { tenantId: string }) => {
      const raw = await apiPatch<ApiSuccessEnvelope<{ updated: boolean }>, Record<string, never>>(
        `/api/integrations/xero/tenants/${encodeURIComponent(tenantId)}/primary`,
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "tenants"] });
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "status"] });
      void qc.invalidateQueries({ queryKey: qk.integrations });
      void qc.invalidateQueries({ queryKey: qk.xeroDashboardTenants });
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "dashboard", "health"] });
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "dashboard"] });
    },
  });
}

export type XeroTenant = {
  tenantId: string;
  tenantName: string;
  tenantType: string;
  isIgnored?: boolean;
  isPrimary?: boolean;
  isActive?: boolean;
  lastSyncAt?: string | null;
  recordCounts?: Record<string, number>;
};

export function useXeroTenantsQuery(enabled = true) {
  return useQuery({
    queryKey: ["integrations", "xero", "tenants"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<XeroTenant[]>>(
        "/api/integrations/xero/tenants",
      );
      return unwrapApiData(raw);
    },
    enabled,
  });
}

export function useXeroAddOrgMutation() {
  return useMutation({
    mutationFn: async () => {
      const raw = await apiPost<ApiSuccessEnvelope<{ url: string; state: string; codeVerifier: string }>, Record<string, never>>(
        "/api/integrations/xero/tenants/add",
        {},
      );
      return unwrapApiData(raw);
    },
  });
}

export function useXeroDisconnectTenantMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (tenantId: string) => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ disconnected: boolean; remainingTenants: number }>>(
        `/api/integrations/xero/tenants/${encodeURIComponent(tenantId)}/disconnect`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "tenants"] });
      void qc.invalidateQueries({ queryKey: ["integrations", "xero", "status"] });
      void qc.invalidateQueries({ queryKey: qk.integrations });
      void qc.invalidateQueries({ queryKey: qk.xeroDashboardTenants });
    },
  });
}

export function useSendIntegrationEmailMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: {
      provider: "GMAIL" | "OUTLOOK";
      to: string;
      cc?: string;
      bcc?: string;
      subject: string;
      bodyText?: string;
      bodyHtml?: string;
    }) => {
      const raw = await apiPost<ApiSuccessEnvelope<{ sent: boolean }>, typeof body>(
        "/api/integrations/email/send",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.integrations });
      void qc.invalidateQueries({ queryKey: ["integrations", "email"] });
    },
  });
}

export type InboxMessageSummary = {
  id: string;
  threadId?: string;
  subject: string;
  from: string;
  snippet: string;
  receivedAt: string;
  isRead?: boolean;
};

export type InboxListResult = {
  provider: "GMAIL" | "OUTLOOK";
  messages: InboxMessageSummary[];
  nextCursor: string | null;
};

export type EmailMessageDetail = {
  provider: "GMAIL" | "OUTLOOK";
  id: string;
  subject: string;
  from: string;
  to: string[];
  receivedAt: string;
  isRead?: boolean;
  bodyText?: string;
  bodyHtml?: string;
};

/** Paginated inbox (Gmail page token or Outlook @odata.nextLink cursor). */
export function useEmailInboxInfiniteQuery(options: {
  provider: MailProvider;
  limit?: number;
  enabled?: boolean;
  refetchIntervalMs?: number;
}) {
  const { provider, limit = 20, enabled = true, refetchIntervalMs = 20_000 } = options;
  return useInfiniteQuery({
    queryKey: qk.emailInbox(provider),
    initialPageParam: undefined as string | undefined,
    queryFn: async ({ pageParam }) => {
      const sp = new URLSearchParams({ provider });
      if (pageParam) sp.set("cursor", pageParam);
      sp.set("limit", String(limit));
      const raw = await apiGet<ApiSuccessEnvelope<InboxListResult>>(
        `/api/integrations/email/inbox?${sp.toString()}`,
      );
      return unwrapApiData(raw);
    },
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: enabled && Boolean(provider),
    refetchInterval: enabled ? refetchIntervalMs : false,
    refetchOnWindowFocus: true,
  });
}

export function useEmailMessageQuery(options: {
  provider: MailProvider;
  messageId: string | null;
  enabled?: boolean;
}) {
  const { provider, messageId, enabled = true } = options;
  return useQuery({
    queryKey: qk.emailMessage(provider, messageId ?? ""),
    queryFn: async () => {
      const sp = new URLSearchParams({ provider });
      const raw = await apiGet<ApiSuccessEnvelope<EmailMessageDetail>>(
        `/api/integrations/email/messages/${encodeURIComponent(messageId!)}?${sp.toString()}`,
      );
      return unwrapApiData(raw);
    },
    enabled: enabled && Boolean(messageId && provider),
  });
}
