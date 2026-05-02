import type { FieldErrors } from "react-hook-form";
import { z } from "zod";
import type { AddClientWizardPayload } from "@/lib/crm/types";

export const entityFormSchema = z.object({
  entityName: z.string().min(1),
  tradingName: z.string().optional(),
  entityType: z.enum(["Company", "Individual", "Trust"]),
  companyCategory: z.preprocess(
    (v) => {
      const s = typeof v === "string" ? v.trim() : "";
      return s.length > 0 ? s : "General";
    },
    z.string().min(1),
  ),
  email: z.string().email(),
  phone: z.string().optional(),
  currency: z.string().default("AUD"),
  description: z.string().optional(),
  status: z.enum(["Active", "Inactive"]).default("Active"),
  abn: z.string().optional(),
  acn: z.string().optional(),
  tfn: z.string().optional(),
  ausKey: z.string().optional(),
  trustSubType: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : v),
    z.enum(["FAMILY_TRUST", "UNIT_TRUST", "DISCRETIONARY_TRUST", "HYBRID_TRUST", "BARE_TRUST", "TESTAMENTARY_TRUST"]).optional(),
  ),
  notes: z.string().optional(),
  /** Per–CRM-client default hourly rate (AUD or workspace currency). */
  hourlyRate: z.string().optional(),
  clientAlert: z.string().optional(),
  payg: z.string().optional(),
  incorporationDate: z.string().optional(),
  street: z.string().optional(),
  suburb: z.string().optional(),
  state: z.string().optional(),
  postcode: z.string().optional(),
  country: z.string().min(1).default("Australia"),
  financialYearStart: z.string().optional(),
  financialYearEnd: z.string().optional(),
  financialYearType: z.string().default("Standard (1 Jul – 30 Jun)"),
  bankName: z.string().optional(),
  accountName: z.string().optional(),
  bsb: z.string().optional(),
  accountNumber: z.string().optional(),
  basEnabled: z.coerce.boolean(),
  basRegistrationDate: z.string().optional(),
  basFrequency: z.string().optional(),
  asicRegistrationDate: z.string().optional(),
  asicLastRenewalDate: z.string().optional(),
  asicNextRenewalDate: z.string().optional(),
  payrollEnabled: z.coerce.boolean(),
  payrollState: z.string().optional(),
  payrollNumber: z.string().optional(),
  workcoverEnabled: z.coerce.boolean(),
  workcoverState: z.string().optional(),
  workcoverPolicyNumber: z.string().optional(),
  shareClass: z.string().default("Ordinary"),
  totalShares: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? 100 : v),
    z.coerce.number(),
  ),
  paidUpValue: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? 1 : v),
    z.coerce.number(),
  ),
  parentEntityId: z.string().optional(),
}).superRefine((value, ctx) => {
  const freq = value.basFrequency?.trim();
  if (freq && freq !== "" && !["Monthly", "Quarterly", "Yearly"].includes(freq)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["basFrequency"],
      message:
        "Choose Monthly, Quarterly, or Yearly — or leave BAS frequency empty if BAS is off.",
    });
  }
  if (value.basEnabled && !freq) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["basFrequency"],
      message: "BAS frequency is required when BAS is enabled.",
    });
  }
  if (value.basEnabled && !value.basRegistrationDate?.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["basRegistrationDate"],
      message: "BAS registration date is required when BAS is enabled.",
    });
  }
  if (value.payrollEnabled && (!value.payrollState || !value.payrollNumber)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["payrollState"],
      message: "Payroll state and number are required when payroll is enabled.",
    });
  }
  if (value.workcoverEnabled && (!value.workcoverState || !value.workcoverPolicyNumber)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["workcoverState"],
      message: "WorkCover state and policy number are required when WorkCover is enabled.",
    });
  }
  if (value.totalShares !== undefined && Number.isNaN(Number(value.totalShares))) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["totalShares"],
      message: "Total shares must be a number.",
    });
  }
  if (value.paidUpValue !== undefined && Number.isNaN(Number(value.paidUpValue))) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["paidUpValue"],
      message: "Paid up value must be a number.",
    });
  }
  if (value.entityType === "Trust" && !value.trustSubType?.trim()) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["trustSubType"],
      message: "Trust sub-type is required for a trust entity.",
    });
  }
  const abn = value.abn?.trim();
  if (abn && !/^\d{11}$/.test(abn)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["abn"],
      message: "ABN must be exactly 11 digits (no spaces).",
    });
  }
  const acn = value.acn?.trim();
  if (acn && !/^\d{9}$/.test(acn)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["acn"],
      message: "ACN must be exactly 9 digits.",
    });
  }
  const pc = value.postcode?.trim();
  if (pc && !/^\d{4}$/.test(pc)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["postcode"],
      message: "Australian postcode must be 4 digits.",
    });
  }
  const bsbRaw = value.bsb?.trim();
  if (bsbRaw) {
    const bsbDigits = bsbRaw.replace(/\D/g, "");
    if (bsbDigits.length !== 6) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["bsb"],
        message: "BSB must be 6 digits.",
      });
    }
  }
});

export type EntityFormValues = z.input<typeof entityFormSchema>;

export function formatEntityValidationErrors(errors: FieldErrors<EntityFormValues>): string {
  const parts: string[] = [];
  const walk = (obj: unknown, path: string) => {
    if (!obj || typeof obj !== "object") return;
    const record = obj as Record<string, unknown>;
    if (typeof record.message === "string" && record.message) {
      parts.push(path ? `${path}: ${record.message}` : record.message);
      return;
    }
    for (const [k, v] of Object.entries(record)) {
      if (k === "ref" || k === "type" || k === "root") continue;
      walk(v, path ? `${path}.${k}` : k);
    }
  };
  walk(errors, "");
  return parts.length > 0
    ? parts.join(" · ")
    : "Please fix validation errors before saving.";
}

export function emptyToUndefined(value?: string): string | undefined {
  if (value === undefined) return undefined;
  const t = value.trim();
  return t.length ? t : undefined;
}

/** Shared entity block for create wizard and PATCH update (validates with {@link entityFormSchema}). */
export function buildEntityPayloadFromForm(raw: z.input<typeof entityFormSchema>): AddClientWizardPayload["entity"] {
  const values = entityFormSchema.parse(raw);
  const freqRaw = values.basFrequency?.trim();
  const basFrequency =
    freqRaw && ["Monthly", "Quarterly", "Yearly"].includes(freqRaw)
      ? (freqRaw as "Monthly" | "Quarterly" | "Yearly")
      : undefined;
  const parentEntityId =
    values.parentEntityId?.trim() ? values.parentEntityId.trim() : undefined;
  return {
    entityName: values.entityName.trim(),
    tradingName: emptyToUndefined(values.tradingName),
    entityType: values.entityType,
    companyCategory: values.companyCategory.trim(),
    email: values.email.trim(),
    phone: emptyToUndefined(values.phone),
    currency: emptyToUndefined(values.currency) ?? "AUD",
    description: emptyToUndefined(values.description),
    status: values.status ?? "Active",
    abn: emptyToUndefined(values.abn),
    acn: emptyToUndefined(values.acn),
    tfn: emptyToUndefined(values.tfn),
    ausKey: emptyToUndefined(values.ausKey),
    trustSubType: values.trustSubType,
    notes: emptyToUndefined(values.notes),
    hourlyRate: (() => {
      const t = values.hourlyRate?.trim();
      if (!t) return undefined;
      const n = Number(t);
      return Number.isFinite(n) && n >= 0 ? n : undefined;
    })(),
    clientAlert: emptyToUndefined(values.clientAlert),
    payg: emptyToUndefined(values.payg),
    incorporationDate: emptyToUndefined(values.incorporationDate),
    street: emptyToUndefined(values.street),
    suburb: emptyToUndefined(values.suburb),
    state: emptyToUndefined(values.state),
    postcode: emptyToUndefined(values.postcode),
    country: emptyToUndefined(values.country) ?? "Australia",
    financialYearStart: emptyToUndefined(values.financialYearStart),
    financialYearEnd: emptyToUndefined(values.financialYearEnd),
    financialYearType: emptyToUndefined(values.financialYearType) ?? "Standard (1 Jul – 30 Jun)",
    bankName: emptyToUndefined(values.bankName),
    accountName: emptyToUndefined(values.accountName),
    bsb: (() => {
      const raw = values.bsb?.trim();
      if (!raw) return undefined;
      const digits = raw.replace(/\D/g, "");
      return digits.length === 6 ? digits : undefined;
    })(),
    accountNumber: emptyToUndefined(values.accountNumber),
    basEnabled: Boolean(values.basEnabled),
    basRegistrationDate: emptyToUndefined(values.basRegistrationDate),
    basFrequency,
    parentEntityId,
    asicRegistrationDate: emptyToUndefined(values.asicRegistrationDate),
    asicLastRenewalDate: emptyToUndefined(values.asicLastRenewalDate),
    asicNextRenewalDate: emptyToUndefined(values.asicNextRenewalDate),
    payrollEnabled: Boolean(values.payrollEnabled),
    payrollState: emptyToUndefined(values.payrollState),
    payrollNumber: emptyToUndefined(values.payrollNumber),
    workcoverEnabled: Boolean(values.workcoverEnabled),
    workcoverState: emptyToUndefined(values.workcoverState),
    workcoverPolicyNumber: emptyToUndefined(values.workcoverPolicyNumber),
    shareClass: emptyToUndefined(values.shareClass) ?? "Ordinary",
    totalShares: Number(values.totalShares),
    paidUpValue: Number(values.paidUpValue),
  };
}

export function isoDateToInput(d: string | Date | null | undefined): string {
  if (!d) return "";
  const s = typeof d === "string" ? d : d.toISOString();
  return s.slice(0, 10);
}

export function basFrequencyFromApi(
  v: string | null | undefined,
): "" | "Monthly" | "Quarterly" | "Yearly" {
  const m: Record<string, "Monthly" | "Quarterly" | "Yearly"> = {
    MONTHLY: "Monthly",
    QUARTERLY: "Quarterly",
    ANNUALLY: "Yearly",
  };
  return v ? (m[v] ?? "") : "";
}

export function entityTypeFromApi(
  t: string | undefined,
): "Company" | "Individual" | "Trust" {
  if (t === "INDIVIDUAL") return "Individual";
  if (t === "TRUST") return "Trust";
  return "Company";
}

export function statusFromApi(s: string | undefined): "Active" | "Inactive" {
  return s === "INACTIVE" ? "Inactive" : "Active";
}

export const TRUST_SUBTYPE_LABELS: Record<string, string> = {
  FAMILY_TRUST: "Family Trust",
  UNIT_TRUST: "Unit Trust",
  DISCRETIONARY_TRUST: "Discretionary Trust",
  HYBRID_TRUST: "Hybrid Trust",
  BARE_TRUST: "Bare Trust",
  TESTAMENTARY_TRUST: "Testamentary Trust",
};

export function trustSubTypeFromApi(
  v: string | null | undefined,
): "FAMILY_TRUST" | "UNIT_TRUST" | "DISCRETIONARY_TRUST" | "HYBRID_TRUST" | "BARE_TRUST" | "TESTAMENTARY_TRUST" | undefined {
  const valid = ["FAMILY_TRUST", "UNIT_TRUST", "DISCRETIONARY_TRUST", "HYBRID_TRUST", "BARE_TRUST", "TESTAMENTARY_TRUST"];
  return v && valid.includes(v) ? v as ReturnType<typeof trustSubTypeFromApi> : undefined;
}
