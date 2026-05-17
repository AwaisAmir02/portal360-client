import type { CrmContactV2, UpdateCrmContactPayload } from "@/lib/crm/types";

/** Never PATCH read-only / relation fields (ValidationPipe forbidNonWhitelisted). */
const READ_ONLY_KEYS = new Set([
  "id",
  "clientId",
  "createdById",
  "createdAt",
  "updatedAt",
  "portalPassword",
  "entity",
  "customFieldValues",
  "memberships",
  "isAnchor",
  "protectionMeta",
]);

const DATE_KEYS = new Set([
  "dateOfBirth",
  "dateOfDeath",
  "addressValidFrom",
  "relationshipFromDate",
  "relationshipToDate",
  "visaExpiryDate",
  "verificationDate",
  "idDocumentExpiry",
  "sanctionsCheckDate",
  "riskRatingReviewDate",
  "engagementLetterDate",
  "privacyConsentDate",
]);

const BOOLEAN_KEYS = new Set([
  "deceasedFlag",
  "medicareLevyExemption",
  "helpHecsFlag",
  "financialSupplementDebt",
  "doNotContact",
  "salarySacrifice",
  "closelyHeldEmployee",
  "smsfMember",
  "pensionPhase",
  "australianResidentForTax",
  "workingHolidayMaker",
  "idVerified",
  "pepFlag",
  "sanctionsCheck",
  "engagementLetterSigned",
  "privacyConsentGiven",
  "marketingOptIn",
  "interpreterRequired",
  "sensitivityFlag",
  "isPrimaryContact",
  "hasPortalAccess",
]);

function omitEmptyDates(payload: Record<string, unknown>) {
  for (const key of DATE_KEYS) {
    const v = payload[key];
    if (v === "" || v === null) delete payload[key];
  }
}

function coerceBooleans(payload: Record<string, unknown>) {
  for (const key of BOOLEAN_KEYS) {
    if (!(key in payload)) continue;
    const v = payload[key];
    if (v === "" || v === null || v === undefined) {
      delete payload[key];
      continue;
    }
    if (typeof v === "string") {
      const t = v.trim().toLowerCase();
      if (t === "true" || t === "1" || t === "yes") payload[key] = true;
      else if (t === "false" || t === "0" || t === "no") payload[key] = false;
      else delete payload[key];
    }
  }
}

/**
 * Build a PATCH body safe for `UpdateCrmV2ContactDto` (whitelist + portal password rules).
 */
export function buildContactUpdatePayload(
  formData: Partial<CrmContactV2>,
  options: {
    portalPasswordDraft?: string;
    /** Contact already had portal access before this save. */
    hadPortalAccess?: boolean;
  } = {},
): UpdateCrmContactPayload {
  const payload: Record<string, unknown> = { ...formData };

  for (const key of READ_ONLY_KEYS) {
    delete payload[key];
  }

  omitEmptyDates(payload);
  coerceBooleans(payload);

  if (options.portalPasswordDraft?.trim()) {
    payload.portalPassword = options.portalPasswordDraft.trim();
  } else {
    delete payload.portalPassword;
  }

  if (payload.hasPortalAccess === false) {
    delete payload.portalPassword;
  }

  return payload as UpdateCrmContactPayload;
}

/** First-time portal enable requires a password (unless staff will sync later). */
export function portalPasswordRequired(
  hasPortalAccess: boolean,
  hadPortalAccess: boolean,
  portalPasswordDraft: string,
): boolean {
  return Boolean(hasPortalAccess && !hadPortalAccess && !portalPasswordDraft.trim());
}
