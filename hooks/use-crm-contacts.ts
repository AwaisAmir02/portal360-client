"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type CrmContactRecord = {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  jobTitle?: string | null;
  companyName?: string | null;
  crmLeadId?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  crmLead?: { id: string; title: string } | null;
};

export type CreateCrmContactInput = {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  jobTitle?: string;
  companyName?: string;
  crmLeadId?: string;
  notes?: string;
};

export type UpdateCrmContactInput = Partial<CreateCrmContactInput> & {
  crmLeadId?: string | null;
};

async function fetchContacts(q?: string) {
  const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
  const raw = await apiGet<ApiSuccessEnvelope<CrmContactRecord[]>>(
    `/api/crm/contacts${qs}`,
  );
  return unwrapApiData(raw);
}

export function useCrmContactsQuery(q?: string) {
  return useQuery({
    queryKey: qk.crmContacts(q),
    queryFn: () => fetchContacts(q),
  });
}

export function useCreateCrmContactMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateCrmContactInput) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<CrmContactRecord>,
        CreateCrmContactInput
      >("/api/crm/contacts", body);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["crm", "contacts"] });
      void qc.invalidateQueries({ queryKey: qk.tenantUsage });
    },
  });
}

export function useUpdateCrmContactMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: UpdateCrmContactInput;
    }) => {
      const raw = await apiPatch<
        ApiSuccessEnvelope<CrmContactRecord>,
        UpdateCrmContactInput
      >(`/api/crm/contacts/${id}`, patch);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["crm", "contacts"] });
      void qc.invalidateQueries({ queryKey: qk.tenantUsage });
    },
  });
}

export function useDeleteCrmContactMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const raw = await apiDelete<ApiSuccessEnvelope<{ ok: boolean }>>(
        `/api/crm/contacts/${id}`,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["crm", "contacts"] });
      void qc.invalidateQueries({ queryKey: qk.tenantUsage });
    },
  });
}
