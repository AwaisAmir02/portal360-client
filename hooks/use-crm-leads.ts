"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { type ApiSuccessEnvelope, unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type CrmLeadStatus =
  | "NEW"
  | "CONTACTED"
  | "QUALIFIED"
  | "PROPOSAL"
  | "NEGOTIATION"
  | "CLOSED_WON"
  | "CLOSED_LOST";

export type CrmLeadRecord = {
  id: string;
  title: string;
  status: CrmLeadStatus;
  /** Kanban order within column; default 0 if omitted (older payloads). */
  boardPosition?: number;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  phone?: string | null;
  companyName?: string | null;
  source?: string | null;
  notes?: string | null;
  assignedToUserId?: string | null;
  industry?: string | null;
  leadScore?: number | null;
  tags?: unknown;
  /** Client wizard / CRM extended payload (e.g. entity profile v1). */
  extendedProfile?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
};

export type CreateCrmLeadInput = {
  title: string;
  status?: CrmLeadStatus;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  companyName?: string;
  source?: string;
  notes?: string;
  assignedToUserId?: string;
  industry?: string;
  leadScore?: number;
  extendedProfile?: Record<string, unknown>;
};

export type UpdateCrmLeadInput = Partial<{
  title: string;
  status: CrmLeadStatus;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  companyName: string;
  source: string;
  notes: string;
  leadScore: number;
  statusChangeNote: string;
  assignedToUserId: string | null;
  industry: string;
  boardPosition: number;
  extendedProfile: Record<string, unknown> | null;
}>;

async function fetchLeads(search?: string) {
  const qs = search?.trim()
    ? `?q=${encodeURIComponent(search.trim())}`
    : "";
  const raw = await apiGet<ApiSuccessEnvelope<CrmLeadRecord[]>>(
    `/api/crm/leads${qs}`,
  );
  return unwrapApiData(raw);
}

export function useCrmLeadsQuery(search?: string) {
  return useQuery({
    queryKey: qk.crmLeads(search),
    queryFn: () => fetchLeads(search),
  });
}

export function useUpdateCrmLeadMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: UpdateCrmLeadInput;
    }) => {
      const raw = await apiPatch<ApiSuccessEnvelope<CrmLeadRecord>, UpdateCrmLeadInput>(
        `/api/crm/leads/${id}`,
        patch,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["crm", "leads"] });
    },
  });
}

export function useCreateCrmLeadMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateCrmLeadInput) => {
      const raw = await apiPost<ApiSuccessEnvelope<CrmLeadRecord>, CreateCrmLeadInput>(
        "/api/crm/leads",
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["crm", "leads"] });
    },
  });
}

export type ReorderCrmLeadsInput = {
  status: CrmLeadStatus;
  orderedIds: string[];
};

export function useReorderCrmLeadsMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: ReorderCrmLeadsInput) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<{ ok: boolean }>,
        ReorderCrmLeadsInput
      >("/api/crm/leads/reorder", body);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["crm", "leads"] });
    },
  });
}
