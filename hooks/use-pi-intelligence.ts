"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type PiProviderKey = "XERO" | "MYOB" | "QUICKBOOKS";

export type PiStatusRow = {
  provider: PiProviderKey;
  connected: boolean;
  externalOrgName: string | null;
  lastSyncAt: string | null;
  lastSyncError: string | null;
  syncedContactCount: number;
};

export type PiContactRow = {
  syncedRecordId: string | null;
  resourceType: string | null;
  externalId: string | null;
  summary: {
    label: string;
    sublabel?: string;
    status?: string;
    provider: string;
    resourceType: string;
    externalId: string;
  } | null;
  syncedAt?: string;
  updatedAt?: string;
  mapping: {
    id: string;
    status: string;
    crmLead: {
      id: string;
      title: string;
      companyName: string | null;
      email: string | null;
      status: string;
    } | null;
  } | null;
};

export type PiContactsPage = {
  filter: string;
  page: number;
  pageSize: number;
  total: number;
  items: PiContactRow[];
};

async function fetchPiStatus() {
  const raw = await apiGet<ApiSuccessEnvelope<{ providers: PiStatusRow[] }>>(
    "/api/pi-intelligence/status",
  );
  return unwrapApiData(raw);
}

export function usePiStatusQuery() {
  return useQuery({
    queryKey: qk.piIntelligenceStatus,
    queryFn: fetchPiStatus,
  });
}

export function usePiContactsQuery(
  provider: Lowercase<PiProviderKey> | "xero" | "myob" | "quickbooks",
  filter: "all" | "unmapped" | "mapped" | "ignored",
  page: number,
) {
  const sp = new URLSearchParams({
    filter,
    page: String(page),
    pageSize: "25",
  });
  return useQuery({
    queryKey: qk.piIntelligenceContacts(provider, filter, page),
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<PiContactsPage>>(
        `/api/pi-intelligence/providers/${provider}/contacts?${sp.toString()}`,
      );
      return unwrapApiData(raw);
    },
  });
}

export function usePiCrmLeadsQuery(q: string) {
  return useQuery({
    queryKey: qk.piIntelligenceCrmLeads(q),
    queryFn: async () => {
      const sp = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
      const raw = await apiGet<
        ApiSuccessEnvelope<
          {
            id: string;
            title: string;
            companyName: string | null;
            email: string | null;
            status: string;
          }[]
        >
      >(`/api/pi-intelligence/crm-leads${sp}`);
      return unwrapApiData(raw);
    },
    enabled: true,
  });
}

export function usePiResyncMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (provider: "xero" | "myob" | "quickbooks") => {
      const raw = await apiPost<ApiSuccessEnvelope<unknown>, Record<string, never>>(
        `/api/pi-intelligence/providers/${provider}/resync`,
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["pi-intelligence"] });
      void qc.invalidateQueries({ queryKey: qk.integrations });
    },
  });
}

export function usePiIgnoreMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      provider: "xero" | "myob" | "quickbooks";
      resourceType: string;
      externalId: string;
    }) => {
      const { provider, resourceType, externalId } = args;
      const raw = await apiPost<ApiSuccessEnvelope<{ ok: boolean }>, Record<string, never>>(
        `/api/pi-intelligence/providers/${provider}/contacts/${encodeURIComponent(resourceType)}/${encodeURIComponent(externalId)}/ignore`,
        {},
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["pi-intelligence"] });
    },
  });
}

export function usePiLinkLeadMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      provider: "xero" | "myob" | "quickbooks";
      resourceType: string;
      externalId: string;
      crmLeadId: string;
    }) => {
      const { provider, resourceType, externalId, crmLeadId } = args;
      const raw = await apiPost<ApiSuccessEnvelope<{ ok: boolean }>, { crmLeadId: string }>(
        `/api/pi-intelligence/providers/${provider}/contacts/${encodeURIComponent(resourceType)}/${encodeURIComponent(externalId)}/link`,
        { crmLeadId },
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["pi-intelligence"] });
    },
  });
}

export function usePiCreateLeadMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (args: {
      provider: "xero" | "myob" | "quickbooks";
      resourceType: string;
      externalId: string;
      title?: string;
      notes?: string;
    }) => {
      const { provider, resourceType, externalId, ...body } = args;
      const raw = await apiPost<
        ApiSuccessEnvelope<{ lead: { id: string }; mapping: unknown }>,
        { title?: string; notes?: string }
      >(
        `/api/pi-intelligence/providers/${provider}/contacts/${encodeURIComponent(resourceType)}/${encodeURIComponent(externalId)}/create-lead`,
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["pi-intelligence"] });
      void qc.invalidateQueries({ queryKey: ["crm", "leads"] });
    },
  });
}
