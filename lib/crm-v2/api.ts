import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { unwrapApiData } from "@/lib/api-envelope";
import type {
  AddClientWizardPayload,
  CreateCrmV2ContactPayload,
  CrmEntityUpdatePayload,
  CrmEntityV2,
  CrmTimelineItem,
  CrmV2HierarchyResponse,
  UpdateCrmV2ContactPayload,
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
  return unwrapApiData<CrmV2HierarchyResponse>(res);
}

export async function fetchEntityDetail(id: string) {
  const res = await apiGet(`/api/crm-v2/entities/${id}/detail`);
  return unwrapApiData(res);
}

export async function createEntityContact(entityId: string, payload: CreateCrmV2ContactPayload) {
  const res = await apiPost(`/api/crm-v2/entities/${entityId}/contacts`, payload);
  return unwrapApiData(res);
}

export async function updateEntityContact(
  contactId: string,
  payload: UpdateCrmV2ContactPayload,
) {
  const res = await apiPatch(`/api/crm-v2/contacts/${contactId}`, payload);
  return unwrapApiData(res);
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
