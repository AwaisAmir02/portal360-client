"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import {
  convertLeadToClient,
  createCustomField,
  deleteCustomField,
  deleteEntity,
  addEntityOwnership,
  createEntityContact,
  createStandaloneContact,
  deleteEntityContact,
  deleteEntityOwnership,
  fetchContactProfile,
  fetchDirectoryContacts,
  fetchEntityBillingSummary,
  fetchHubPreferences,
  patchHubPreferences,
  updateEntityContact,
  createEntityFromXeroSyncedContact,
  createEntityFromMyobSyncedContact,
  createEntityFromQuickbooksSyncedContact,
  createEntityWizard,
  createSavedFilter,
  createTimelineItem,
  deleteTimelineItem,
  fetchCustomFields,
  fetchEntities,
  fetchEntityDetail,
  fetchHierarchy,
  fetchSavedFilters,
  fetchTimeline,
  revealProtectedField,
  syncPortalLoginFromContact,
  sendPortalInvite,
  updateEntity,
  uploadEntityImage,
  updateTimelineItem,
  upsertProtectedFieldPolicy,
  updateClientRecord,
  type AddEntityOwnershipBody,
} from "@/lib/crm/api";
import type {
  CreateCrmContactPayload,
  CrmEntityUpdatePayload,
  UpdateCrmContactPayload,
  UpdateTimelinePayload,
} from "@/lib/crm/types";

export function useCrmEntities(q?: string, listOpts?: { pageSize?: number; enabled?: boolean }) {
  return useQuery({
    queryKey: qk.crmEntities(q, listOpts?.pageSize),
    queryFn: () => fetchEntities(q, listOpts),
    enabled: listOpts?.enabled ?? true,
  });
}

export function useCrmDirectoryContacts(enabled = true) {
  return useQuery({
    queryKey: qk.crmDirectoryContacts,
    queryFn: fetchDirectoryContacts,
    enabled,
  });
}

export function useCrmContactProfile(contactId: string | undefined) {
  return useQuery({
    queryKey: qk.crmContactProfile(contactId ?? ""),
    queryFn: () => fetchContactProfile(contactId!),
    enabled: Boolean(contactId),
  });
}

export function useCrmHubPreferences(enabled = true) {
  return useQuery({
    queryKey: qk.crmHubPreferences,
    queryFn: fetchHubPreferences,
    enabled,
  });
}

export function useCrmEntityBillingSummary(entityId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: qk.crmEntityBilling(entityId ?? ""),
    queryFn: () => fetchEntityBillingSummary(entityId!),
    enabled: Boolean(entityId) && enabled,
  });
}

export function useCrmHierarchy() {
  return useQuery({
    queryKey: qk.crmHierarchy,
    queryFn: fetchHierarchy,
  });
}

export function useCrmEntityDetail(id?: string) {
  return useQuery({
    queryKey: qk.crmEntityDetail(id ?? ""),
    queryFn: () => fetchEntityDetail(id!),
    enabled: Boolean(id),
  });
}

export function useCrmTimeline(entityId?: string) {
  return useQuery({
    queryKey: qk.crmTimeline(entityId ?? ""),
    queryFn: () => fetchTimeline(entityId!),
    enabled: Boolean(entityId),
  });
}

export function useCrmSettings() {
  const customFields = useQuery({
    queryKey: qk.crmCustomFields,
    queryFn: fetchCustomFields,
  });
  const savedFilters = useQuery({
    queryKey: qk.crmSavedFilters,
    queryFn: fetchSavedFilters,
  });
  return { customFields, savedFilters };
}

export function useCrmMutations() {
  const qc = useQueryClient();
  const invalidateCore = async () => {
    await Promise.all([
      qc.invalidateQueries({ queryKey: ["crm"] }),
      qc.invalidateQueries({ queryKey: qk.crmCustomFields }),
      qc.invalidateQueries({ queryKey: qk.crmSavedFilters }),
      qc.invalidateQueries({ queryKey: qk.tenantUsage }),
    ]);
  };

  return {
    createEntityWizard: useMutation({
      mutationFn: createEntityWizard,
      onSuccess: invalidateCore,
    }),
    createEntityFromXeroSyncedContact: useMutation({
      mutationFn: createEntityFromXeroSyncedContact,
      onSuccess: invalidateCore,
    }),
    createEntityFromMyobSyncedContact: useMutation({
      mutationFn: createEntityFromMyobSyncedContact,
      onSuccess: invalidateCore,
    }),
    createEntityFromQuickbooksSyncedContact: useMutation({
      mutationFn: createEntityFromQuickbooksSyncedContact,
      onSuccess: invalidateCore,
    }),
    createEntityContact: useMutation({
      mutationFn: ({
        entityId,
        payload,
      }: {
        entityId: string;
        payload: CreateCrmContactPayload;
      }) => createEntityContact(entityId, payload),
      onSuccess: invalidateCore,
    }),
    createStandaloneContact: useMutation({
      mutationFn: (payload: CreateCrmContactPayload) => createStandaloneContact(payload),
      onSuccess: invalidateCore,
    }),
    updateEntityContact: useMutation({
      mutationFn: ({
        contactId,
        payload,
      }: {
        contactId: string;
        payload: UpdateCrmContactPayload;
      }) => updateEntityContact(contactId, payload),
      onSuccess: invalidateCore,
    }),
    deleteEntityContact: useMutation({
      mutationFn: (contactId: string) => deleteEntityContact(contactId),
      onSuccess: invalidateCore,
    }),
    addEntityOwnership: useMutation({
      mutationFn: ({
        entityId,
        body,
      }: {
        entityId: string;
        body: AddEntityOwnershipBody;
      }) => addEntityOwnership(entityId, body),
      onSuccess: invalidateCore,
    }),
    deleteEntityOwnership: useMutation({
      mutationFn: (ownershipId: string) => deleteEntityOwnership(ownershipId),
      onSuccess: invalidateCore,
    }),
    syncPortalLoginFromContact: useMutation({
      mutationFn: (contactId: string) => syncPortalLoginFromContact(contactId),
      onSuccess: invalidateCore,
    }),
    sendPortalInvite: useMutation({
      mutationFn: (email: string) => sendPortalInvite(email),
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
    uploadEntityImage: useMutation({
      mutationFn: ({ entityId, file }: { entityId: string; file: File }) => uploadEntityImage(entityId, file),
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
    updateTimelineItem: useMutation({
      mutationFn: ({ id, payload }: { id: string; payload: UpdateTimelinePayload }) =>
        updateTimelineItem(id, payload),
      onSuccess: invalidateCore,
    }),
    deleteTimelineItem: useMutation({
      mutationFn: deleteTimelineItem,
      onSuccess: invalidateCore,
    }),
    createCustomField: useMutation({
      mutationFn: createCustomField,
      onSuccess: invalidateCore,
    }),
    deleteCustomField: useMutation({
      mutationFn: (id: string) => deleteCustomField(id),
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
      onSuccess: async () => {
        await qc.invalidateQueries({ queryKey: ["crm", "entity-detail"] });
      },
    }),
    convertLeadToClient: useMutation({
      mutationFn: (leadId: string) => convertLeadToClient(leadId),
      onSuccess: async () => {
        await invalidateCore();
        await qc.invalidateQueries({ queryKey: ["crm", "leads"] });
        await qc.invalidateQueries({ queryKey: ["crm", "client-records"] });
        await qc.invalidateQueries({ queryKey: ["crm", "client-records-list"] });
      },
    }),
    patchHubPreferences: useMutation({
      mutationFn: (patch: Record<string, unknown>) => patchHubPreferences(patch),
      onSuccess: async () => {
        await qc.invalidateQueries({ queryKey: qk.crmHubPreferences });
      },
    }),
    updateClientRecord: useMutation({
      mutationFn: ({
        id,
        payload,
      }: {
        id: string;
        payload: Parameters<typeof updateClientRecord>[1];
      }) => updateClientRecord(id, payload),
      onSuccess: invalidateCore,
    }),
  };
}
