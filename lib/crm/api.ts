import { apiDelete, apiGet, apiPatch, apiPost, apiPostForm } from "@/lib/api-client";
import { unwrapApiData } from "@/lib/api-envelope";
import type {
  AddEntityWizardPayload,
  AddClientWizardPayload,
  CreateCrmClientRecordPayload,
  CreateCrmContactPayload,
  CrmClientRecordV2Row,
  CrmEntityUpdatePayload,
  CrmEntityV2,
  CrmHierarchyResponse,
  CrmTimelineItem,
  UpdateCrmContactPayload,
  UpdateTimelinePayload,
} from "./types";

export async function createEntityWizard(payload: AddEntityWizardPayload | AddClientWizardPayload) {
  const res = await apiPost("/api/crm-v2/entities/add-client-wizard", payload);
  return unwrapApiData(res);
}

export async function createClientRecord(payload: CreateCrmClientRecordPayload) {
  const res = await apiPost("/api/crm-v2/client-records", payload);
  return unwrapApiData<{ record: CrmClientRecordV2Row }>(res);
}

export async function listClientRecords() {
  const res = await apiGet("/api/crm-v2/client-records");
  return unwrapApiData<{ rows: CrmClientRecordV2Row[] }>(res);
}

export async function getClientRecord(id: string) {
  const res = await apiGet(`/api/crm-v2/client-records/${encodeURIComponent(id)}`);
  return unwrapApiData<{ record: CrmClientRecordV2Row & Record<string, unknown> }>(res);
}

export async function updateClientRecord(id: string, payload: Partial<CreateCrmClientRecordPayload>) {
  const res = await apiPatch(`/api/crm-v2/client-records/${encodeURIComponent(id)}`, payload);
  return unwrapApiData<{ record: CrmClientRecordV2Row }>(res);
}

export async function deleteClientRecord(id: string) {
  const res = await apiDelete(`/api/crm-v2/client-records/${encodeURIComponent(id)}`);
  return unwrapApiData<{ ok: boolean; deletedId: string }>(res);
}

export async function linkClientRecordEntity(recordId: string, entityId: string) {
  const res = await apiPost(`/api/crm-v2/client-records/${encodeURIComponent(recordId)}/linked-entities`, { entityId });
  return unwrapApiData(res);
}

export async function unlinkClientRecordEntity(recordId: string, entityId: string) {
  const res = await apiDelete(
    `/api/crm-v2/client-records/${encodeURIComponent(recordId)}/linked-entities/${encodeURIComponent(entityId)}`,
  );
  return unwrapApiData(res);
}

export async function linkClientRecordContact(recordId: string, contactId: string, allowedEntityIds?: string[]) {
  const res = await apiPost(`/api/crm-v2/client-records/${encodeURIComponent(recordId)}/linked-contacts`, { 
    contactId,
    allowedEntityIds
  });
  return unwrapApiData(res);
}

export async function unlinkClientRecordContact(recordId: string, contactId: string) {
  const res = await apiDelete(
    `/api/crm-v2/client-records/${encodeURIComponent(recordId)}/linked-contacts/${encodeURIComponent(contactId)}`,
  );
  return unwrapApiData(res);
}

export async function sendClientRecordInvite(payload: { email: string; recordId?: string }) {
  const res = await apiPost("/api/crm-v2/client-record-invites", payload);
  return unwrapApiData<{ sent: boolean; token?: string; expiresAt?: string }>(res);
}

export type ClientRecordInviteTenant = { name: string; logoUrl?: string | null };

export async function fetchClientRecordInvite(token: string) {
  const res = await apiGet(`/api/crm-v2/client-record-invites/${encodeURIComponent(token)}`);
  return unwrapApiData<{
    invite: {
      email: string;
      expiresAt: string;
      acceptedAt?: string | null;
      recordId?: string | null;
      payload?: unknown;
    };
    tenant: ClientRecordInviteTenant;
  }>(res);
}

export async function submitClientRecordInvite(token: string, payload: CreateCrmClientRecordPayload) {
  const res = await apiPost(`/api/crm-v2/client-record-invites/${encodeURIComponent(token)}/submit`, payload);
  return unwrapApiData<{ record: { id: string; clientName: string } }>(res);
}

export async function sendEntityInvite(payload: { email: string; clientRecordId?: string; seedParentEntityId?: string }) {
  const res = await apiPost("/api/crm-v2/entity-invites", payload);
  return unwrapApiData<{ sent: boolean; token?: string; expiresAt?: string }>(res);
}

export async function fetchEntityInvite(token: string) {
  const res = await apiGet(`/api/crm-v2/entity-invites/${encodeURIComponent(token)}`);
  return unwrapApiData<{
    invite: {
      email: string;
      expiresAt: string;
      acceptedAt?: string | null;
      clientRecordId?: string | null;
      seedParentEntityId?: string | null;
      payload?: unknown;
    };
    tenant: ClientRecordInviteTenant;
  }>(res);
}

export async function submitEntityInvite(token: string, payload: AddEntityWizardPayload) {
  const res = await apiPost(`/api/crm-v2/entity-invites/${encodeURIComponent(token)}/submit`, payload);
  return unwrapApiData<{ entity: { id: string; entityName: string } }>(res);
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

export async function createEntityFromMyobSyncedContact(body: { syncedRecordId: string }) {
  const res = await apiPost("/api/crm-v2/entities/from-myob-synced-contact", body);
  return unwrapApiData<{
    entityId: string;
    entityName: string;
    myobContactId: string;
    alreadyLinked: boolean;
  }>(res);
}

export async function createEntityFromQuickbooksSyncedContact(body: { syncedRecordId: string }) {
  const res = await apiPost("/api/crm-v2/entities/from-quickbooks-synced-contact", body);
  return unwrapApiData<{
    entityId: string;
    entityName: string;
    quickbooksContactId: string;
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
  return unwrapApiData<{ id: string; firstName: string; lastName: string }>(res);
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

export async function uploadEntityImage(entityId: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  const res = await apiPostForm(`/api/crm-v2/entities/${encodeURIComponent(entityId)}/image/upload`, form);
  return unwrapApiData<{ entity: CrmEntityV2; imageUrl: string }>(res);
}

export async function deleteEntity(entityId: string) {
  const res = await apiDelete(`/api/crm-v2/entities/${entityId}`);
  return unwrapApiData(res);
}

export type ConvertLeadToClientResult = {
  ok: boolean;
  /** Legacy conversions only — new converts create a client record instead. */
  entity?: CrmEntityV2 | null;
  clientRecord?: {
    id: string;
    clientName: string;
    clientType?: string;
    clientStatus?: string;
    createdAt?: string;
  } | null;
  idempotent?: boolean;
};

export async function convertLeadToClient(leadId: string) {
  const res = await apiPost(`/api/crm-v2/leads/${encodeURIComponent(leadId)}/convert-to-client`, {});
  return unwrapApiData<ConvertLeadToClientResult>(res);
}

export async function createTimelineItem(payload: Record<string, unknown>) {
  const res = await apiPost("/api/crm-activities-v2", payload);
  return unwrapApiData(res);
}

export async function fetchTimeline(entityId: string) {
  const res = await apiGet(`/api/crm-activities-v2/timeline?entityId=${encodeURIComponent(entityId)}`);
  return unwrapApiData<CrmTimelineItem[]>(res);
}

export async function fetchTimelineItem(id: string) {
  const res = await apiGet(`/api/crm-activities-v2/timeline/${encodeURIComponent(id)}`);
  return unwrapApiData<CrmTimelineItem>(res);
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

export async function deleteCustomField(id: string) {
  const res = await apiDelete(`/api/crm-settings-v2/custom-fields/${encodeURIComponent(id)}`);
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
