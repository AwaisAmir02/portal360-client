"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import {
  createCustomField,
  deleteEntity,
  createEntityContact,
  updateEntityContact,
  createEntityWizard,
  createSavedFilter,
  createTimelineItem,
  fetchCustomFields,
  fetchEntities,
  fetchEntityDetail,
  fetchHierarchy,
  fetchSavedFilters,
  fetchTimeline,
  revealProtectedField,
  syncPortalLoginFromContact,
  updateEntity,
  upsertProtectedFieldPolicy,
} from "@/lib/crm-v2/api";
import type { CrmEntityUpdatePayload } from "@/lib/crm-v2/types";

export function useCrmV2Entities(q?: string, listOpts?: { pageSize?: number }) {
  return useQuery({
    queryKey: qk.crmV2Entities(q, listOpts?.pageSize),
    queryFn: () => fetchEntities(q, listOpts),
  });
}

export function useCrmV2Hierarchy() {
  return useQuery({
    queryKey: qk.crmV2Hierarchy,
    queryFn: fetchHierarchy,
  });
}

export function useCrmV2EntityDetail(id?: string) {
  return useQuery({
    queryKey: qk.crmV2EntityDetail(id ?? ""),
    queryFn: () => fetchEntityDetail(id!),
    enabled: Boolean(id),
  });
}

export function useCrmV2Timeline(entityId?: string) {
  return useQuery({
    queryKey: qk.crmV2Timeline(entityId ?? ""),
    queryFn: () => fetchTimeline(entityId!),
    enabled: Boolean(entityId),
  });
}

export function useCrmV2Settings() {
  const customFields = useQuery({
    queryKey: qk.crmV2CustomFields,
    queryFn: fetchCustomFields,
  });
  const savedFilters = useQuery({
    queryKey: qk.crmV2SavedFilters,
    queryFn: fetchSavedFilters,
  });
  return { customFields, savedFilters };
}

export function useCrmV2Mutations() {
  const qc = useQueryClient();
  const invalidateCore = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["crm-v2"] }),
      qc.invalidateQueries({ queryKey: qk.crmV2CustomFields }),
      qc.invalidateQueries({ queryKey: qk.crmV2SavedFilters }),
    ]);
  };

  return {
    createEntityWizard: useMutation({
      mutationFn: createEntityWizard,
      onSuccess: invalidateCore,
    }),
    createEntityContact: useMutation({
      mutationFn: ({ entityId, payload }: { entityId: string; payload: Record<string, unknown> }) =>
        createEntityContact(entityId, payload),
      onSuccess: invalidateCore,
    }),
    updateEntityContact: useMutation({
      mutationFn: ({
        contactId,
        payload,
      }: {
        contactId: string;
        payload: Record<string, unknown>;
      }) => updateEntityContact(contactId, payload),
      onSuccess: invalidateCore,
    }),
    syncPortalLoginFromContact: useMutation({
      mutationFn: (contactId: string) => syncPortalLoginFromContact(contactId),
      onSuccess: invalidateCore,
    }),
    updateEntity: useMutation({
      mutationFn: ({
        entityId,
        payload,
      }: {
        entityId: string;
        payload: CrmEntityUpdatePayload;
      }) => updateEntity(entityId, payload),
      onSuccess: invalidateCore,
    }),
    deleteEntity: useMutation({
      mutationFn: (entityId: string) => deleteEntity(entityId),
      onSuccess: invalidateCore,
    }),
    createTimelineItem: useMutation({
      mutationFn: createTimelineItem,
      onSuccess: invalidateCore,
    }),
    createCustomField: useMutation({
      mutationFn: createCustomField,
      onSuccess: invalidateCore,
    }),
    createSavedFilter: useMutation({
      mutationFn: createSavedFilter,
      onSuccess: invalidateCore,
    }),
    upsertProtectedFieldPolicy: useMutation({
      mutationFn: upsertProtectedFieldPolicy,
      onSuccess: invalidateCore,
    }),
    revealProtectedField: useMutation({
      mutationFn: revealProtectedField,
    }),
  };
}
