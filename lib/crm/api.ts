import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { unwrapApiData } from "@/lib/api-envelope";
import type {
  AddClientWizardPayload,
  CreateCrmContactPayload,
  CrmEntityUpdatePayload,
  CrmEntityV2,
  CrmHierarchyResponse,
  CrmTimelineItem,
  UpdateCrmContactPayload,
  UpdateTimelinePayload,
} from "./types";

export async function createEntityWizard(payload: AddClientWizardPayload) {
  const res = await apiPost("/api/crm-v2/entities/add-client-wizard", payload);
  return unwrapApiData(res);
}

export async function createEntityFromXeroSyncedContact(body: { syncedRecordId: string }) {
  const res = await apiPost("/api/crm-v2/entities/from-xero-synced-contact", body);
  return unwrapApiData<{
    entityId: string;
    entityName: string;
    xeroContactId: string;
    alreadyLinked: boolean;
  }>(res);
}

export async function fetchEntities(q?: string, listOpts?: { pageSize?: number }) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (listOpts?.pageSize != null) params.set("pageSize", String(listOpts.pageSize));
  const qs = params.size ? `?${params.toString()}` : "";
  const res = await apiGet(`/api/crm-v2/entities${qs}`);
  return unwrapApiData<{ rows: CrmEntityV2[]; total: number }>(res);
}

export async function fetchHierarchy() {
  const res = await apiGet("/api/crm-v2/entities/hierarchy");
  return unwrapApiData<CrmHierarchyResponse>(res);
}

export async function fetchEntityDetail(id: string) {
  const res = await apiGet(`/api/crm-v2/entities/${id}/detail`);
  return unwrapApiData(res);
}

export async function fetchEntityBillingSummary(entityId: string) {
  const res = await apiGet(`/api/crm-v2/entities/${encodeURIComponent(entityId)}/billing-summary`);
  return unwrapApiData<{
    linked: boolean;
    currency: string;
    billedYtd: number | null;
    billedLifetime: number | null;
    unpaidTotal: number | null;
    matchedInvoiceCount: number;
    message?: string | null;
  }>(res);
}

export async function fetchHubPreferences() {
  const res = await apiGet("/api/crm-settings-v2/hub-preferences");
  return unwrapApiData<Record<string, unknown>>(res);
}

export async function patchHubPreferences(patch: Record<string, unknown>) {
  const res = await apiPatch("/api/crm-settings-v2/hub-preferences", patch);
  return unwrapApiData<Record<string, unknown>>(res);
}

export async function createEntityContact(entityId: string, payload: CreateCrmContactPayload) {
  const res = await apiPost(`/api/crm-v2/entities/${entityId}/contacts`, payload);
  return unwrapApiData(res);
}

/** Firm directory contacts — not linked to a CRM entity (`entityId` null). */
export async function fetchContactProfile(contactId: string) {
  const res = await apiGet(`/api/crm-v2/contacts/${encodeURIComponent(contactId)}/profile`);
  return unwrapApiData<{
    memberships: Array<{
      id: string;
      isAnchor: boolean;
      firstName: string;
      lastName: string;
      email: string;
      phone: string;
      role: string | null;
      notes: string | null;
      tfn?: string | null;
      din?: string | null;
      isPrimaryContact: boolean;
      hasPortalAccess: boolean;
      entityId: string | null;
      entity: {
        id: string;
        entityName: string;
        status: string;
        entityType: string;
      } | null;
      createdAt: string;
      updatedAt: string;
    }>;
  }>(res);
}

export async function fetchDirectoryContacts() {
  const res = await apiGet("/api/crm-v2/contacts/directory");
  return unwrapApiData<
    Array<{
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      phone: string;
      role?: string | null;
      tfn?: string | null;
      din?: string | null;
      notes?: string | null;
      isPrimaryContact?: boolean;
      hasPortalAccess?: boolean;
      createdAt?: string;
      updatedAt?: string;
    }>
  >(res);
}

export async function createStandaloneContact(payload: CreateCrmContactPayload) {
  const res = await apiPost("/api/crm-v2/contacts", payload);
  return unwrapApiData(res);
}

export async function updateEntityContact(
  contactId: string,
  payload: UpdateCrmContactPayload,
) {
  const res = await apiPatch(`/api/crm-v2/contacts/${contactId}`, payload);
  return unwrapApiData(res);
}

export async function deleteEntityContact(contactId: string) {
  const res = await apiDelete(`/api/crm-v2/contacts/${encodeURIComponent(contactId)}`);
  return unwrapApiData<{ ok: boolean; deletedId: string }>(res);
}

export type AddEntityOwnershipBody = {
  ownerType: string;
  ownerContactId?: string;
  ownerEntityId?: string;
  percentage?: number;
  shares?: number;
  shareClass?: string;
};

export async function addEntityOwnership(entityId: string, body: AddEntityOwnershipBody) {
  const res = await apiPost(
    `/api/crm-v2/entities/${encodeURIComponent(entityId)}/ownerships`,
    body,
  );
  return unwrapApiData(res);
}

export async function deleteEntityOwnership(ownershipId: string) {
  const res = await apiDelete(`/api/crm-v2/ownerships/${encodeURIComponent(ownershipId)}`);
  return unwrapApiData<{ ok: boolean; deletedId?: string }>(res);
}

/** Recreates `User` from CRM contact (use if login fails but portal password exists on contact). */
export async function syncPortalLoginFromContact(contactId: string) {
  const res = await apiPost(`/api/crm-v2/contacts/${contactId}/sync-portal-login`, {});
  return unwrapApiData<{ synced: boolean }>(res);
}

export async function sendPortalInvite(email: string) {
  const res = await apiPost("/api/team/invite", {
    email,
    memberKind: "CLIENT_PORTAL",
  });
  return unwrapApiData<{ invited: boolean; email: string; expiresAt: string }>(res);
}

export async function updateEntity(entityId: string, payload: CrmEntityUpdatePayload) {
  const res = await apiPatch(`/api/crm-v2/entities/${entityId}`, payload);
  return unwrapApiData(res);
}

export async function deleteEntity(entityId: string) {
  const res = await apiDelete(`/api/crm-v2/entities/${entityId}`);
  return unwrapApiData(res);
}

export async function convertLeadToClient(leadId: string) {
  const res = await apiPost(`/api/crm-v2/leads/${encodeURIComponent(leadId)}/convert-to-client`, {});
  return unwrapApiData<{ ok: boolean; entity: CrmEntityV2 }>(res);
}

export async function createTimelineItem(payload: Record<string, unknown>) {
  const res = await apiPost("/api/crm-activities-v2", payload);
  return unwrapApiData(res);
}

export async function fetchTimeline(entityId: string) {
  const res = await apiGet(`/api/crm-activities-v2/timeline?entityId=${encodeURIComponent(entityId)}`);
  return unwrapApiData<CrmTimelineItem[]>(res);
}

export async function updateTimelineItem(id: string, payload: UpdateTimelinePayload) {
  const res = await apiPatch(`/api/crm-activities-v2/${encodeURIComponent(id)}`, payload);
  return unwrapApiData(res);
}

export async function deleteTimelineItem(id: string) {
  const res = await apiDelete(`/api/crm-activities-v2/${encodeURIComponent(id)}`);
  return unwrapApiData(res);
}

export async function fetchCustomFields() {
  const res = await apiGet("/api/crm-settings-v2/custom-fields");
  return unwrapApiData(res);
}

export async function createCustomField(payload: Record<string, unknown>) {
  const res = await apiPost("/api/crm-settings-v2/custom-fields", payload);
  return unwrapApiData(res);
}

export async function fetchSavedFilters() {
  const res = await apiGet("/api/crm-settings-v2/saved-filters");
  return unwrapApiData(res);
}

export async function createSavedFilter(payload: Record<string, unknown>) {
  const res = await apiPost("/api/crm-settings-v2/saved-filters", payload);
  return unwrapApiData(res);
}

export async function revealProtectedField(payload: Record<string, unknown>) {
  const res = await apiPost("/api/crm-settings-v2/protected-fields/reveal", payload);
  return unwrapApiData(res);
}

export async function upsertProtectedFieldPolicy(payload: Record<string, unknown>) {
  const res = await apiPost("/api/crm-settings-v2/protected-fields/policy", payload);
  return unwrapApiData(res);
}
