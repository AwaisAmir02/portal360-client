"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost } from "@/lib/api-client";
import { type ApiSuccessEnvelope, unwrapApiData } from "@/lib/api-envelope";

export type CrmLeadActivityTask = {
  id: string;
  title: string;
  status: string;
  updatedAt: string;
};

export type CrmLeadActivityNote = {
  id: string;
  content: string;
  createdAt: string;
  createdByUserId?: string;
};

export type CrmLeadActivityMeeting = {
  id: string;
  title: string;
  notes?: string | null;
  scheduledAt: string;
  createdAt: string;
  createdByUserId?: string;
};

export type CrmLeadActivities = {
  tasks: CrmLeadActivityTask[];
  notes: CrmLeadActivityNote[];
  meetings: CrmLeadActivityMeeting[];
};

export function useCrmLeadActivitiesQuery(leadId?: string | null) {
  return useQuery({
    queryKey: ["crm", "lead-activities", leadId ?? "none"],
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<CrmLeadActivities>>(
        `/api/crm/leads/${leadId}/activities`,
      );
      return unwrapApiData(raw);
    },
    enabled: Boolean(leadId),
  });
}

export function useAddCrmLeadNoteMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ leadId, content }: { leadId: string; content: string }) => {
      const raw = await apiPost<ApiSuccessEnvelope<{ ok: boolean }>, { content: string }>(
        `/api/crm/leads/${leadId}/notes`,
        { content },
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_, vars) => {
      void qc.invalidateQueries({ queryKey: ["crm", "lead-activities", vars.leadId] });
    },
  });
}

export function useAddCrmLeadMeetingMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      leadId,
      body,
    }: {
      leadId: string;
      body: { title: string; scheduledAt: string; notes?: string };
    }) => {
      const raw = await apiPost<ApiSuccessEnvelope<{ ok: boolean }>, typeof body>(
        `/api/crm/leads/${leadId}/meetings`,
        body,
      );
      return unwrapApiData(raw);
    },
    onSuccess: (_, vars) => {
      void qc.invalidateQueries({ queryKey: ["crm", "lead-activities", vars.leadId] });
    },
  });
}
