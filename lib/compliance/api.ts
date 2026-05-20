import { apiDelete, apiGet, apiPatch, apiPost } from "@/lib/api-client";
import { unwrapApiData } from "@/lib/api-envelope";
import type {
  ComplianceLodgement,
  CreateManualLodgementPayload,
  ListComplianceLodgementsParams,
  UpdateComplianceLodgementPayload,
} from "./types";

export async function fetchComplianceLodgements(params?: ListComplianceLodgementsParams) {
  const urlParams = new URLSearchParams();
  if (params) {
    if (params.status) urlParams.set("status", params.status);
    if (params.agency) urlParams.set("agency", params.agency);
    if (params.frequency) urlParams.set("frequency", params.frequency);
    if (params.search) urlParams.set("search", params.search);
    if (params.entityId) urlParams.set("entityId", params.entityId);
  }
  const queryString = urlParams.toString();
  const endpoint = queryString ? `/api/compliance-lodgements?${queryString}` : "/api/compliance-lodgements";
  const res = await apiGet(endpoint);
  return unwrapApiData<{ rows: ComplianceLodgement[] }>(res);
}

export async function fetchEntityComplianceLodgements(entityId: string) {
  const res = await apiGet(`/api/compliance-lodgements/entity/${encodeURIComponent(entityId)}`);
  return unwrapApiData<ComplianceLodgement[]>(res);
}

export async function createManualLodgement(payload: CreateManualLodgementPayload) {
  const res = await apiPost("/api/compliance-lodgements", payload);
  return unwrapApiData<{ record: ComplianceLodgement }>(res);
}

export async function updateComplianceLodgement(id: string, payload: UpdateComplianceLodgementPayload) {
  const res = await apiPatch(`/api/compliance-lodgements/${encodeURIComponent(id)}`, payload);
  return unwrapApiData<{ record: ComplianceLodgement }>(res);
}

export async function deleteComplianceLodgement(id: string) {
  const res = await apiDelete(`/api/compliance-lodgements/${encodeURIComponent(id)}`);
  return unwrapApiData<{ ok: boolean; deletedId: string }>(res);
}
