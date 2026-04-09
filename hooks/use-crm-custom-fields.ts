"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { type ApiSuccessEnvelope, unwrapApiData } from "@/lib/api-envelope";

export type CrmCustomFieldType = "TEXT" | "NUMBER" | "BOOLEAN" | "DROPDOWN";
export type CrmCustomFieldResourceType = "LEAD" | "CONTACT" | "CLIENT";

export type CrmCustomFieldDefinition = {
  id: string;
  clientId: string;
  resourceType: CrmCustomFieldResourceType;
  name: string;
  label: string;
  type: CrmCustomFieldType;
  options?: Record<string, unknown> | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CreateCrmCustomFieldInput = {
  resourceType: CrmCustomFieldResourceType;
  name: string;
  label: string;
  type: CrmCustomFieldType;
  options?: Record<string, unknown>;
};

export type UpdateCrmCustomFieldInput = Partial<{
  label: string;
  isActive: boolean;
  options: Record<string, unknown>;
}>;

function key(resourceType?: CrmCustomFieldResourceType) {
  return ["crm", "custom-fields", resourceType ?? "all"] as const;
}

async function fetchCustomFields(resourceType?: CrmCustomFieldResourceType) {
  const qs = resourceType ? `?resourceType=${encodeURIComponent(resourceType)}` : "";
  const raw = await apiGet<ApiSuccessEnvelope<CrmCustomFieldDefinition[]>>(
    `/api/crm/custom-fields${qs}`,
  );
  return unwrapApiData(raw);
}

export function useCrmCustomFieldsQuery(resourceType?: CrmCustomFieldResourceType) {
  return useQuery({
    queryKey: key(resourceType),
    queryFn: () => fetchCustomFields(resourceType),
  });
}

export function useCreateCrmCustomFieldMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: CreateCrmCustomFieldInput) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<CrmCustomFieldDefinition>,
        CreateCrmCustomFieldInput
      >("/api/crm/custom-fields", body);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["crm", "custom-fields"] });
    },
  });
}

export function useUpdateCrmCustomFieldMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: UpdateCrmCustomFieldInput }) => {
      const raw = await apiPatch<
        ApiSuccessEnvelope<CrmCustomFieldDefinition>,
        UpdateCrmCustomFieldInput
      >(`/api/crm/custom-fields/${id}`, patch);
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["crm", "custom-fields"] });
    },
  });
}

