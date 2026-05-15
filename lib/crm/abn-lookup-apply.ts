import type { UseFormReturn } from "react-hook-form";

import type { EntityFormValues } from "@/components/crm/entity-form-schema";

/** Shape returned by GET /api/crm-v2/abn-lookup/:abn (ABR XML / JSON / checksum-only). */
export type AbnLookupApiPayload = {
  entityName?: string;
  entityType?: EntityFormValues["entityType"];
  tradingName?: string;
  state?: string;
  postcode?: string;
  country?: string;
  gstRegistered?: boolean;
  acn?: string;
  physicalAddresses?: Array<{
    stateCode: string;
    postcode: string;
    effectiveFrom?: string;
    effectiveTo?: string;
    isCurrent?: boolean;
  }>;
};

/** Handles both `{ data: payload }` envelopes and a bare payload from the API gateway. */
export function extractAbnLookupResponse(raw: unknown): AbnLookupApiPayload | null {
  if (raw === null || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if ("data" in o && o.data !== undefined && o.data !== null && typeof o.data === "object") {
    return o.data as AbnLookupApiPayload;
  }
  return raw as AbnLookupApiPayload;
}

/** Applies registry fields when present; never clears existing values with empty strings. */
export function applyAbnLookupFields(
  form: UseFormReturn<EntityFormValues>,
  data: AbnLookupApiPayload,
  opts?: { abnDigits?: string },
) {
  if (opts?.abnDigits && /^\d{11}$/.test(opts.abnDigits)) {
    form.setValue("abn", opts.abnDigits, { shouldDirty: true, shouldValidate: true });
  }

  const name = data.entityName?.trim();
  if (name) {
    form.setValue("entityName", name, { shouldDirty: true, shouldValidate: true });
  }

  if (data.entityType) {
    form.setValue("entityType", data.entityType, { shouldDirty: true, shouldValidate: true });
  }

  const trading = data.tradingName?.trim();
  if (trading) {
    form.setValue("tradingName", trading, { shouldDirty: true, shouldValidate: true });
  }

  const state = data.state?.trim();
  if (state) {
    form.setValue("state", state, { shouldDirty: true });
  }

  const pc = data.postcode?.trim();
  if (pc) {
    form.setValue("postcode", pc, { shouldDirty: true });
  }

  const ctry = data.country?.trim();
  if (ctry) {
    form.setValue("country", ctry, { shouldDirty: true });
  }

  const acn = data.acn?.trim();
  if (acn) {
    form.setValue("acn", acn, { shouldDirty: true });
  }

  if (data.gstRegistered === true) {
    form.setValue("gstRegistered", true, { shouldDirty: true });
  }
}
