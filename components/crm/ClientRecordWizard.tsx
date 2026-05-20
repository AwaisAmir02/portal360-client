"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import type { Resolver } from "react-hook-form";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import { apiErrorMessage } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  createClientRecord,
  getClientRecord,
  sendClientRecordInvite,
  submitClientRecordInvite,
  updateClientRecord,
} from "@/lib/crm/api";
import { Badge } from "@/components/ui/badge";
import { useCrmDirectoryContacts, useCrmEntities, useCrmHubPreferences, useCrmMutations } from "@/hooks/crm/use-crm";
import { usePlanUpgradeModal } from "@/hooks/use-plan-upgrade-modal";
import type { CrmClientRecordV2Row, CrmEntityV2ListRow } from "@/lib/crm/types";
import type { CreateCrmClientRecordPayload } from "@/lib/crm/types";
import {
  DEFAULT_CLIENT_TYPES,
  DEFAULT_CLIENT_TIERS,
  clientTierOptionsFromHubPrefs,
  clientTypeOptionsFromHubPrefs,
} from "@/lib/crm/options";
import { AddEntityWizard } from "@/components/crm/AddEntityWizard";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { CrmSearchableSelect } from "@/components/crm/CrmSearchableSelect";
import { GooglePlacesAddressInput } from "@/components/onboarding/GooglePlacesAddressInput";
import {
  ANZSIC_2006_DIVISIONS,
  formatIndustryValue,
  parseIndustryValue,
  type IndustryStandardKey,
} from "@/lib/crm/industry-standards";
import { crmContactLabel } from "@/lib/crm/display-labels";
import { motion, AnimatePresence } from "framer-motion";
import {
  UserRound,
  Users,
  Mail,
  Send,
  ChevronRight,
  ChevronLeft,
  Building2,
  Briefcase,
  Tags,
  Info,
  CheckCircle2,
  Settings,
  ShieldAlert,
  ChevronDown,
  Loader2,
  UserCheck,
  AlertTriangle,

} from "lucide-react";
import { cn } from "@/lib/utils";
import { ImageUpload } from "@/components/ui/image-upload";
import { useCustomFields, customValuesToArray } from "@/hooks/crm/use-custom-fields";
import { CustomFieldInjector } from "@/components/crm/CustomFieldInjector";

const clientStatusOptions = ["Active", "Inactive", "On Hold", "Ceased", "Archived"] as const;
const preferredChannelOptions = ["Email", "Phone", "Post", "Portal"] as const;
const kycStatusOptions = ["Not Started", "In Progress", "Verified", "Needs Review", "Failed"] as const;
const amlRiskOptions = ["Low", "Medium", "High"] as const;

function normalizePreferredChannel(v: unknown): unknown {
  if (typeof v !== "string") return v;
  const raw = v.trim();
  if (!raw) return undefined;
  const lower = raw.toLowerCase();
  if (lower === "email") return "Email";
  if (lower === "phone") return "Phone";
  if (lower === "post") return "Post";
  if (lower === "portal") return "Portal";
  return raw;
}

const manualSchema = z.object({
  mode: z.literal("manual"),
  // Invite fields can still exist in the form state, but they are not required in manual mode.
  inviteEmail: z.string().email().optional(),
  inviteFirstName: z.string().optional(),
  inviteLastName: z.string().optional(),
  token: z.string().optional(),

  clientNumber: z.string().optional(),
  clientName: z.string().min(1, "Client name is required"),
  clientType: z.string().min(1, "Client type is required"),
  clientStatus: z.enum(clientStatusOptions).default("Active"),
  statusChangeDate: z.string().optional(),
  statusChangeReason: z.string().optional(),
  clientSinceDate: z.string().optional(),
  clientTier: z.string().optional(),
  industry: z.string().optional(),
  imageUrl: z.string().optional(),
  tagsCsv: z.string().optional(),

  preferredChannel: z.preprocess(
    normalizePreferredChannel,
    z.enum(preferredChannelOptions).optional(),
  ),
  correspondenceName: z.string().optional(),
  correspondenceAddress: z.string().optional(),
  languagePreference: z.string().optional(),
  specialCommunicationNotes: z.string().optional(),
  newsletterOptIn: z.coerce.boolean().optional(),
  doNotMarket: z.coerce.boolean().optional(),

  kycStatus: z.enum(kycStatusOptions).optional(),
  kycLastVerifiedDate: z.string().optional(),
  kycNextReviewDue: z.string().optional(),
  amlRiskRating: z.enum(amlRiskOptions).optional(),
  amlRiskRatingDate: z.string().optional(),
  amlNotes: z.string().optional(),

  primaryEntityId: z.string().optional(),
  primaryContactId: z.string().optional(),
  secondaryContactId: z.string().optional(),

  createPrimaryContact: z.boolean().default(false),
  newPrimaryFirstName: z.string().optional(),
  newPrimaryLastName: z.string().optional(),
  newPrimaryEmail: z.string().email().optional(),
  newPrimaryPhone: z.string().optional(),
  newPrimaryHasPortal: z.boolean().default(false),
  newPrimaryPortalPassword: z.string().optional(),
});

const inviteSchema = z.object({
  mode: z.literal("invite"),
  inviteEmail: z.string().email("Enter a valid email address"),
  inviteFirstName: z.string().optional(),
  inviteLastName: z.string().optional(),
  token: z.string().optional(),
});

const schema = z.discriminatedUnion("mode", [manualSchema, inviteSchema]);

type FormValues = z.infer<typeof schema>;
type ManualValues = z.infer<typeof manualSchema>;

function normalizeClientStatusForForm(raw: string | undefined): (typeof clientStatusOptions)[number] {
  const s = (raw ?? "").trim();
  const upper = s.toUpperCase();
  const map: Record<string, (typeof clientStatusOptions)[number]> = {
    ACTIVE: "Active",
    INACTIVE: "Inactive",
    "ON HOLD": "On Hold",
    CEASED: "Ceased",
    ARCHIVED: "Archived",
  };
  if (map[upper]) return map[upper];
  if ((clientStatusOptions as readonly string[]).includes(s)) return s as (typeof clientStatusOptions)[number];
  return "Active";
}

function tagsFromRecordField(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.filter((t): t is string => typeof t === "string");
  return [];
}

function tagsFromCsv(raw?: string): string[] | undefined {
  const t = (raw ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return t.length ? Array.from(new Set(t)) : undefined;
}

function buildPayload(
  v: ManualValues,
  resolvedPrimaryContactId?: string,
  opts?: { selfServeInvite?: boolean },
): CreateCrmClientRecordPayload {
  const self = Boolean(opts?.selfServeInvite);
  const base: CreateCrmClientRecordPayload = {
    ...(self &&
      v.newPrimaryEmail?.trim() &&
      v.newPrimaryFirstName?.trim() &&
      v.newPrimaryLastName?.trim()
      ? {
        invitePrimaryContact: {
          firstName: v.newPrimaryFirstName.trim(),
          lastName: v.newPrimaryLastName.trim(),
          email: v.newPrimaryEmail.trim(),
          phone: v.newPrimaryPhone?.trim(),
        },
      }
      : {}),
    identity: {
      /* Client number is assigned by the server (AUTO-* / XPM sync) — not collected in the form */
      clientNumber: undefined,
      clientName: v.clientName.trim(),
      clientType: v.clientType,
      clientStatus: self ? "Active" : v.clientStatus,
      clientSinceDate: self ? undefined : v.clientSinceDate?.trim() || undefined,
      clientTier: self ? undefined : v.clientTier,
      industry: v.industry?.trim() || undefined,
      imageUrl: v.imageUrl?.trim() ?? "",
      tags: self ? undefined : tagsFromCsv(v.tagsCsv),
    },
    relationships: {
      primaryEntityId: v.primaryEntityId?.trim() || undefined,
      primaryContactId: (resolvedPrimaryContactId || v.primaryContactId)?.trim() || undefined,
      secondaryContactId: v.secondaryContactId?.trim() || undefined,
    },
    comms: {
      preferredChannel: v.preferredChannel,
      correspondenceName: v.correspondenceName?.trim() || undefined,
      correspondenceAddress: v.correspondenceAddress?.trim() || undefined,
      newsletterOptIn: Boolean(v.newsletterOptIn),
      doNotMarket: Boolean(v.doNotMarket),
      languagePreference: v.languagePreference?.trim() || undefined,
      specialCommunicationNotes: v.specialCommunicationNotes?.trim() || undefined,
    },
  };
  if (self) return base;
  return {
    ...base,
    aml: {
      kycStatus: v.kycStatus,
      kycLastVerifiedDate: v.kycLastVerifiedDate?.trim() || undefined,
      kycNextReviewDue: v.kycNextReviewDue?.trim() || undefined,
      amlRiskRating: v.amlRiskRating,
      amlRiskRatingDate: v.amlRiskRatingDate?.trim() || undefined,
      amlNotes: v.amlNotes?.trim() || undefined,
    },
  };
}

function hydrateManualFromRecord(record: CrmClientRecordV2Row & Record<string, unknown>): ManualValues {
  const profile = (record.profile ?? {}) as Record<string, unknown>;
  const comms = (profile.comms ?? {}) as Record<string, unknown>;
  const aml = (profile.aml ?? {}) as Record<string, unknown>;
  const tagList = tagsFromRecordField(record.tags);
  const dateSlice = (v: unknown) => (v ? String(v).slice(0, 10) : "");

  return {
    mode: "manual",
    inviteEmail: "",
    inviteFirstName: "",
    inviteLastName: "",
    token: "",
    clientNumber: String(record.clientNumber ?? ""),
    clientName: record.clientName,
    clientType: record.clientType,
    clientStatus: normalizeClientStatusForForm(record.clientStatus),
    statusChangeDate: "",
    statusChangeReason: "",
    clientSinceDate: dateSlice(record.clientSinceDate),
    clientTier: String(record.clientTier ?? ""),
    industry: String(record.industry ?? ""),
    imageUrl: String(profile.imageUrl ?? ""),
    tagsCsv: tagList.join(","),
    preferredChannel: (comms.preferredChannel as ManualValues["preferredChannel"]) ?? undefined,
    correspondenceName: String(comms.correspondenceName ?? ""),
    correspondenceAddress: String(comms.correspondenceAddress ?? ""),
    languagePreference: String(comms.languagePreference ?? ""),
    specialCommunicationNotes: String(comms.specialCommunicationNotes ?? ""),
    newsletterOptIn: Boolean(comms.newsletterOptIn),
    doNotMarket: Boolean(comms.doNotMarket),
    kycStatus: aml.kycStatus as ManualValues["kycStatus"],
    kycLastVerifiedDate: dateSlice(aml.kycLastVerifiedDate),
    kycNextReviewDue: dateSlice(aml.kycNextReviewDue),
    amlRiskRating: aml.amlRiskRating as ManualValues["amlRiskRating"],
    amlRiskRatingDate: dateSlice(aml.amlRiskRatingDate),
    amlNotes: String(aml.amlNotes ?? ""),
    primaryEntityId: String(record.primaryEntityId ?? ""),
    primaryContactId: String(record.primaryContactId ?? ""),
    secondaryContactId: String(record.secondaryContactId ?? ""),
    createPrimaryContact: false,
    newPrimaryFirstName: "",
    newPrimaryLastName: "",
    newPrimaryEmail: "",
    newPrimaryPhone: "",
    newPrimaryHasPortal: false,
    newPrimaryPortalPassword: "",
  };
}

export function ClientRecordWizard(props: {
  inviteToken?: string;
  /** Practice name / logo from invite API — client-facing flow only. */
  tenantBranding?: { name: string; logoUrl?: string | null };
  onCreated?: (opts?: { keepOpen?: boolean }) => void;
  /** Staff CRM: load and PATCH an existing client record (same steps as create, without invite/mode step). */
  editRecordId?: string | null;
  onUpdated?: () => void;
}) {
  const isEditMode = Boolean(props.editRecordId?.trim());
  const isClientSelfServe = Boolean(props.inviteToken?.trim());
  const { handlePlanLimitError, PlanUpgradeModal: planUpgradeModal } = usePlanUpgradeModal();
  const { data: hubPrefs } = useCrmHubPreferences(!isClientSelfServe);
  const tierOptions = useMemo(
    () =>
      isClientSelfServe ? [...DEFAULT_CLIENT_TIERS] : clientTierOptionsFromHubPrefs(hubPrefs),
    [hubPrefs, isClientSelfServe],
  );
  const typeOptions = useMemo(
    () =>
      isClientSelfServe ? [...DEFAULT_CLIENT_TYPES] : clientTypeOptionsFromHubPrefs(hubPrefs),
    [hubPrefs, isClientSelfServe],
  );
  const industryStandard = useMemo<IndustryStandardKey>(() => "ANZSIC_2006", []);
  const divisions = ANZSIC_2006_DIVISIONS;
  const [industryDivision, setIndustryDivision] = useState<string>(() => divisions[0]?.code ?? "A");
  const [step, setStep] = useState(() => (props.inviteToken ? 1 : props.editRecordId ? 1 : 0)); // 0: Mode, 1: Identity, 2: Links, 3: Details
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [createdClientId, setCreatedClientId] = useState<string | null>(null);
  const [createEntityOpen, setCreateEntityOpen] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, unknown>>({});
  const router = useRouter();
  const qc = useQueryClient();

  const { data: entitiesData } = useCrmEntities(undefined, {
    pageSize: 100,
    enabled: !isClientSelfServe,
  });
  const entities = (entitiesData?.rows ?? []) as CrmEntityV2ListRow[];
  const { data: directoryContacts } = useCrmDirectoryContacts(!props.inviteToken);

  const {
    data: editPayload,
    isLoading: editLoading,
    isError: editError,
  } = useQuery({
    queryKey: ["crm", "client-record", props.editRecordId],
    queryFn: () => getClientRecord(props.editRecordId!),
    enabled: isEditMode,
  });
  const editRecord = editPayload?.record;

  const contactOptions = useMemo(() => {
    const map = new Map<string, string>();
    const rows = (directoryContacts ?? []) as Array<{ id: string; firstName?: string; lastName?: string; email?: string }>;
    for (const c of rows) {
      const label = crmContactLabel(c);
      map.set(c.id, label);
    }
    const er = editRecord as (CrmClientRecordV2Row & Record<string, unknown>) | undefined;
    const pushContact = (row?: {
      id?: string;
      firstName?: string | null;
      lastName?: string | null;
      email?: string | null;
    }) => {
      if (!row?.id?.trim()) return;
      const label = crmContactLabel(row);
      if (!map.has(row.id)) map.set(row.id, label);
    };
    pushContact(er?.primaryContact as { id?: string; firstName?: string | null; lastName?: string | null; email?: string | null } | undefined);
    pushContact(er?.secondaryContact as { id?: string; firstName?: string | null; lastName?: string | null; email?: string | null } | undefined);
    const links = er?.contactLinks as Array<{ contact?: { id?: string; firstName?: string | null; lastName?: string | null; email?: string | null } }> | undefined;
    if (Array.isArray(links)) {
      for (const link of links) {
        pushContact(link?.contact);
      }
    }
    return [...map.entries()]
      .map(([id, label]) => ({ id, label }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [directoryContacts, editRecord]);

  const { createStandaloneContact } = useCrmMutations();
  const { fields: clientRecordFields } = useCustomFields("CLIENT_RECORD");

  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      mode: "manual",
      clientType: "Family Group",
      clientStatus: "Active",
      clientTier: "Standard",
      imageUrl: "",
    },
  });

  useEffect(() => {
    form.setValue("tagsCsv", tags.join(","));
  }, [tags, form]);

  useEffect(() => {
    if (!props.inviteToken?.trim()) return;
    form.setValue("createPrimaryContact", true);
    form.setValue("primaryContactId", "");
  }, [props.inviteToken, form]);

  const hydratedEditId = useRef<string | null>(null);
  useEffect(() => {
    if (!props.editRecordId?.trim()) {
      hydratedEditId.current = null;
    }
  }, [props.editRecordId]);

  useEffect(() => {
    if (!isEditMode || !editRecord?.id) return;
    if (hydratedEditId.current === editRecord.id) return;
    hydratedEditId.current = editRecord.id;
    const manual = hydrateManualFromRecord(editRecord as CrmClientRecordV2Row & Record<string, unknown>);
    form.reset(manual as FormValues);
    setTags(tagsFromRecordField((editRecord as CrmClientRecordV2Row & { tags?: unknown }).tags));
    const parsed = parseIndustryValue(String(editRecord.industry ?? ""));
    if (parsed.code) {
      const div = divisions.find((d) => d.subdivisions.some((s) => s.code === parsed.code));
      if (div) setIndustryDivision(div.code);
    }
    setStep(1);
  }, [isEditMode, editRecord, form, divisions]);

  const mode = form.watch("mode");
  const inviteToken = useMemo(() => props.inviteToken?.trim() || form.watch("token")?.trim() || "", [props.inviteToken, form]);

  const showToast = (next: { type: "success" | "error"; text: string }, ms = 3500) => {
    setToast(next);
    setTimeout(() => setToast(null), ms);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setLimitReached(false);
    setBusy(true);
    try {
      if (isEditMode && props.editRecordId && values.mode === "manual") {
        let primaryContactId = values.primaryContactId;
        if (
          !props.inviteToken &&
          values.createPrimaryContact &&
          values.newPrimaryEmail
        ) {
          const m = values as ManualValues;
          const contactRes = await createStandaloneContact.mutateAsync({
            firstName: m.newPrimaryFirstName || "",
            lastName: m.newPrimaryLastName || "",
            email: m.newPrimaryEmail,
            phone: m.newPrimaryPhone,
            hasPortalAccess: m.newPrimaryHasPortal,
            portalPassword: m.newPrimaryPortalPassword,
          });
          if (contactRes?.id) {
            primaryContactId = contactRes.id;
          }
        }
        const payload = buildPayload(values as ManualValues, primaryContactId);
        const cfValsEdit = customValuesToArray(customFieldValues, clientRecordFields);
        if (cfValsEdit.length) payload.customFieldValues = cfValsEdit;
        await updateClientRecord(props.editRecordId, payload);
        showToast({ type: "success", text: "Client record updated." });
        void qc.invalidateQueries({ queryKey: ["crm", "client-records"] });
        void qc.invalidateQueries({ queryKey: ["crm", "client-records-list"] });
        void qc.invalidateQueries({ queryKey: qk.crmHierarchy });
        void qc.invalidateQueries({ queryKey: ["crm", "entities"] });
        void qc.invalidateQueries({ queryKey: ["crm", "client-record", props.editRecordId] });
        props.onUpdated?.();
        setBusy(false);
        return;
      }

      if (
        values.mode === "manual" &&
        props.inviteToken &&
        isClientSelfServe
      ) {
        const m = values as ManualValues;
        if (
          !m.newPrimaryFirstName?.trim() ||
          !m.newPrimaryLastName?.trim() ||
          !m.newPrimaryEmail?.trim()
        ) {
          showToast(
            { type: "error", text: "Please enter your name and email so your advisor can reach you." },
            6000,
          );
          setBusy(false);
          return;
        }
      }

      if (values.mode === "invite") {
        const email = values.inviteEmail.trim();
        const res = await sendClientRecordInvite({
          email,
          recordId: undefined,
        });
        const token = res.token ?? "";
        if (token) form.setValue("token", token);
        showToast({ type: "success", text: "Invite sent successfully." }, 5000);
        return;
      }

      let primaryContactId = values.primaryContactId;

      // Handle new contact creation (authenticated CRM staff only — public invite uses invitePrimaryContact on the server)
      if (
        !props.inviteToken &&
        values.mode === "manual" &&
        values.createPrimaryContact &&
        values.newPrimaryEmail
      ) {
        const contactRes = await createStandaloneContact.mutateAsync({
          firstName: values.newPrimaryFirstName || "",
          lastName: values.newPrimaryLastName || "",
          email: values.newPrimaryEmail,
          phone: values.newPrimaryPhone,
          hasPortalAccess: values.newPrimaryHasPortal,
          portalPassword: values.newPrimaryPortalPassword,
        });
        if (contactRes?.id) {
          primaryContactId = contactRes.id;
        }
      }

      const payload = buildPayload(values, primaryContactId, {
        selfServeInvite: isClientSelfServe,
      });
      const cfValues = customValuesToArray(customFieldValues, clientRecordFields);
      if (cfValues.length) payload.customFieldValues = cfValues;
      if (props.inviteToken) {
        await submitClientRecordInvite(props.inviteToken, payload);
        showToast({ type: "success", text: "Thank you — your profile was submitted." }, 6000);
        void qc.invalidateQueries({ queryKey: ["crm", "client-records"] });
        void qc.invalidateQueries({ queryKey: ["crm", "client-records-list"] });
        void qc.invalidateQueries({ queryKey: qk.crmHierarchy });
        void qc.invalidateQueries({ queryKey: ["crm", "entities"] });
        setStep(4);
        props.onCreated?.({ keepOpen: false });
        return;
      }
      const res = await createClientRecord(payload);
      showToast({ type: "success", text: "Client record created." });
      void qc.invalidateQueries({ queryKey: ["crm", "client-records"] });
      void qc.invalidateQueries({ queryKey: ["crm", "client-records-list"] });
      void qc.invalidateQueries({ queryKey: qk.crmHierarchy });
      void qc.invalidateQueries({ queryKey: ["crm", "entities"] });
      setCreatedClientId(res.record.id);
      setStep(4); // Success step
    } catch (error) {

      const msg = apiErrorMessage(error) || "Create failed. Fix fields or try again.";
      const is403 = typeof error === "object" && error !== null && (error as { status?: number }).status === 403;
      if (is403 && msg.toLowerCase().includes("plan limit")) {
        setLimitReached(true);
      } else {
        showToast({ type: "error", text: msg }, 10000);
      }
      // shayan
      // showToast({ type: "error", text: apiErrorMessage(e) || "Save failed." }, 9000);
    } finally {
      setBusy(false);
    }
  }, (errors) => {
    const first = Object.values(errors)[0] as unknown;
    const msg =
      first && typeof first === "object" && "message" in (first as Record<string, unknown>)
        ? (first as { message?: unknown }).message
        : null;
    showToast(
      { type: "error", text: typeof msg === "string" && msg.trim() ? msg : "Please fix the validation errors." },
      6000,
    );
  });

  const goNext = async () => {
    let fields: Parameters<typeof form.trigger>[0] = undefined;
    if (step === 1) fields = ["clientName", "clientType"] as const;

    const valid = await form.trigger(fields);
    if (valid) setStep((s) => s + 1);
  };

  return (
    <form onSubmit={onSubmit} className="relative min-h-[500px]">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-lg font-bold tracking-tight text-foreground">
          {isEditMode
            ? "Edit client"
            : isClientSelfServe
              ? props.tenantBranding?.name
                ? `Profile for ${props.tenantBranding.name}`
                : "Your client profile"
              : "Add New Client"}
        </h2>
        <p className="text-xs text-muted-foreground">
          {step === 4
            ? "All set"
            : step === 0
              ? "Select setup method"
              : isClientSelfServe
                ? `Step ${step} of 2 · ${step === 1 ? "About your group" : "Your details & preferences"
                }`
                : `Step ${step} of 3 · ${step === 1 ? "Identity" : step === 2 ? "Relationships" : "Advanced"}`}
        </p>
        {isClientSelfServe && step < 4 ? (
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
            Your advisor uses this information to set up your file. You don’t need a client number or internal codes — we’ll assign those on our side (and sync from XPM when connected).
          </p>
        ) : null}
      </div>

      {isEditMode && editLoading ? (
        <div className="flex min-h-[420px] flex-col items-center justify-center gap-3 text-muted-foreground">
          <Loader2 className="size-8 animate-spin text-indigo-500" />
          <p className="text-sm font-medium">Loading client record…</p>
        </div>
      ) : isEditMode && editError ? (
        <div className="flex min-h-[320px] items-center justify-center px-4 text-center text-sm text-destructive">
          Could not load this client record. Close and try again.
        </div>
      ) : (
        <AnimatePresence mode="wait">
          {step === 0 && !props.inviteToken && !isEditMode && (
            <motion.div
              key="step0"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="grid gap-4 md:grid-cols-2"
            >
              <button
                type="button"
                onClick={() => {
                  form.setValue("mode", "manual");
                  setStep(1);
                }}
                className="group relative flex flex-col items-start rounded-2xl border-2 border-border/60 bg-card p-6 text-left transition-all hover:border-indigo-500 hover:shadow-xl hover:shadow-indigo-500/10"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                  <Settings className="size-6" />
                </div>
                <h3 className="mb-2 font-bold text-foreground">Manual Setup</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Manually enter client details, classifications, and primary relationships.
                </p>
              </button>

              <button
                type="button"
                onClick={() => {
                  form.setValue("mode", "invite");
                  setStep(1);
                }}
                className="group relative flex flex-col items-start rounded-2xl border-2 border-border/60 bg-card p-6 text-left transition-all hover:border-emerald-500 hover:shadow-xl hover:shadow-emerald-500/10"
              >
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                  <Send className="size-6" />
                </div>
                <h3 className="mb-2 font-bold text-foreground">Invite via Email</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Send a secure link to the client to complete their own record setup.
                </p>
              </button>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              {mode === "invite" ? (
                <Card className="rounded-2xl border-emerald-500/20 bg-emerald-500/5 backdrop-blur-sm">
                  <CardContent className="pt-6">
                    <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                        <Mail className="size-5" />
                      </div>
                      <div className="flex-1 space-y-4">
                        <div>
                          <h4 className="font-bold text-foreground">Send Client Invitation</h4>
                          <p className="text-xs text-muted-foreground">The client will receive an email to securely provide their details.</p>
                        </div>
                        <div className="grid gap-3">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1.5">
                              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">First Name</label>
                              <Input placeholder="John" {...form.register("inviteFirstName")} className="h-10 rounded-xl" />
                            </div>
                            <div className="space-y-1.5">
                              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Last Name</label>
                              <Input placeholder="Smith" {...form.register("inviteLastName")} className="h-10 rounded-xl" />
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Client Email Address</label>
                            <div className="flex gap-2">
                              <Input
                                placeholder="client@example.com"
                                type="email"
                                {...form.register("inviteEmail")}
                                className="h-11 rounded-xl"
                              />
                              <Button
                                type="submit"
                                disabled={busy}
                                className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-6 font-bold text-white shadow-lg shadow-emerald-500/20"
                              >
                                {busy ? "Sending..." : "Send Invite"}
                              </Button>
                            </div>
                          </div>
                        </div>
                        {inviteToken && (
                          <div className="rounded-lg bg-emerald-500/10 p-3 text-[11px] text-emerald-700 dark:text-emerald-400">
                            Invite sent! Token: <code className="font-mono font-bold">{inviteToken}</code>
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-6">
                  <Card className="overflow-hidden rounded-2xl border-border/60 bg-white/40 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/60">
                    <CardHeader className="px-5 py-4 bg-muted/20 dark:bg-white/5 border-b border-border/40">
                      <div className="flex items-center gap-2">
                        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                          <UserRound className="size-4" />
                        </div>
                        <CardTitle className="text-sm font-bold">
                          {isClientSelfServe ? "About your group" : "Identity & Classification"}
                        </CardTitle>
                      </div>
                    </CardHeader>
                    <CardContent className="p-5 grid gap-4 md:grid-cols-2">
                      <div className="md:col-span-2 space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          Client Name <span className="text-red-500 font-bold">*</span>
                        </label>
                        <Input
                          placeholder='e.g. "The Smith Family" or "Jones Business Group"'
                          {...form.register("clientName")}
                          className="h-10 rounded-xl"
                        />
                        {(() => {
                          const errs = form.formState.errors as Record<string, { message?: unknown } | undefined>;
                          const msg = errs.clientName?.message;
                          if (typeof msg !== "string" || !msg.trim()) return null;
                          return (
                            <p className="text-[10px] font-bold text-red-500 ml-1">
                              {msg}
                            </p>
                          );
                        })()}
                        <p className="text-[10px] text-muted-foreground italic">Use a household or group label. Legal names belong to Entity records.</p>
                      </div>

                      {!isClientSelfServe ? (
                        <div className="md:col-span-2 rounded-xl border border-border/60 bg-muted/25 px-3 py-2.5 text-[11px] leading-snug text-muted-foreground dark:border-white/10 dark:bg-white/[0.04]">
                          <span className="font-semibold text-foreground">Client number</span> is generated automatically when you save
                          (practice rules / XPM). You don&apos;t need to enter one here.
                        </div>
                      ) : null}

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Client Type</label>
                        <CrmSearchableSelect
                          value={form.watch("clientType") as string}
                          onValueChange={(value) => form.setValue("clientType", value, { shouldValidate: true, shouldDirty: true })}
                          placeholder="Select client type..."
                          searchPlaceholder="Search client type..."
                          allowCreate
                          triggerClassName="h-10 rounded-xl"
                          options={[
                            ...(form.watch("clientType") && !typeOptions.includes(form.watch("clientType") as string)
                              ? [{ value: form.watch("clientType") as string, label: `${form.watch("clientType") as string} (custom)` }]
                              : []),
                            ...typeOptions.map((x) => ({ value: x, label: x })),
                          ]}
                        />
                      </div>

                      {!isClientSelfServe ? (
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Status</label>
                          <SelectField {...form.register("clientStatus")} className="h-10 rounded-xl">
                            {clientStatusOptions.map((x) => <option key={x} value={x}>{x}</option>)}
                          </SelectField>
                        </div>
                      ) : null}

                      <div className="space-y-1.5 md:col-span-2">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Client image</label>
                        <ImageUpload
                          value={form.watch("imageUrl")}
                          onChange={(url) => form.setValue("imageUrl", url, { shouldValidate: true, shouldDirty: true })}
                          placeholder="Upload client logo or photo"
                        />
                      </div>

                      {!isClientSelfServe ? (
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Tier</label>
                          <SelectField {...form.register("clientTier")} className="h-10 rounded-xl">
                            <option value="">(optional)</option>
                            {/* If record value is no longer in the configured list, keep it selectable. */}
                            {form.watch("clientTier") &&
                              !tierOptions.includes(form.watch("clientTier") as string) && (
                                <option value={form.watch("clientTier") as string}>
                                  {form.watch("clientTier") as string} (legacy)
                                </option>
                              )}
                            {tierOptions.map((x) => <option key={x} value={x}>{x}</option>)}
                          </SelectField>
                        </div>
                      ) : null}

                      {!isClientSelfServe ? (
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Client Since</label>
                          <Input type="date" {...form.register("clientSinceDate")} className="h-10 rounded-xl" />
                        </div>
                      ) : null}

                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Industry</label>
                        <div className="grid grid-cols-1 gap-2">
                          <div className="grid grid-cols-2 gap-2">
                            <SelectField
                              value={industryDivision}
                              onChange={(e) => setIndustryDivision(e.target.value)}
                              className="h-10 rounded-xl"
                              aria-label="Industry division"
                            >
                              {divisions.map((d) => (
                                <option key={d.code} value={d.code}>
                                  {d.code} — {d.title}
                                </option>
                              ))}
                            </SelectField>
                            <SelectField
                              value={(() => {
                                const parsed = parseIndustryValue(form.watch("industry"));
                                return parsed.code ? `${parsed.code}` : "";
                              })()}
                              onChange={(e) => {
                                const code = e.target.value;
                                if (!code) {
                                  form.setValue("industry", "");
                                  return;
                                }
                                const div = divisions.find((d) => d.code === industryDivision) ?? divisions[0];
                                const sub = div?.subdivisions.find((s) => s.code === code);
                                if (!sub) return;
                                form.setValue("industry", formatIndustryValue({ standard: industryStandard, code: sub.code, title: sub.title }));
                              }}
                              className="h-10 rounded-xl"
                              aria-label="Industry subdivision"
                            >
                              <option value="">(optional)</option>
                              {/* Keep existing legacy value selectable if it doesn't match our code list. */}
                              {(() => {
                                const parsed = parseIndustryValue(form.watch("industry"));
                                if (!parsed.code || !parsed.title) return null;
                                const exists = divisions.some((d) =>
                                  d.subdivisions.some((s) => s.code === parsed.code && s.title === parsed.title),
                                );
                                if (exists) return null;
                                return (
                                  <option value={parsed.code}>
                                    {parsed.code} — {parsed.title} (legacy)
                                  </option>
                                );
                              })()}
                              {(divisions.find((d) => d.code === industryDivision)?.subdivisions ?? []).map((s) => (
                                <option key={s.code} value={s.code}>
                                  {s.code} — {s.title}
                                </option>
                              ))}
                            </SelectField>
                          </div>
                          <p className="text-[10px] text-muted-foreground italic">
                            {isClientSelfServe
                              ? "Pick the industry that best describes your household or group (optional)."
                              : (
                                <>
                                  Stored as{" "}
                                  <span className="font-mono">
                                    {industryStandard.replaceAll("_", " ")}:XX
                                  </span>{" "}
                                  (2-digit subdivision code).
                                </>
                              )}
                          </p>
                        </div>
                      </div>

                      {!isClientSelfServe ? (
                        <div className="md:col-span-2 space-y-2 pt-2 border-t dark:border-white/10">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                            <Tags className="size-3" /> Client Tags
                          </label>
                          <div className="flex flex-wrap gap-2 mb-2">
                            {tags.map((t, idx) => (
                              <Badge key={idx} variant="secondary" className="bg-indigo-500/10 text-indigo-700 border-indigo-200/50 flex items-center gap-1.5 px-2 py-1">
                                {t}
                                <button
                                  type="button"
                                  onClick={() => setTags(prev => prev.filter((_, i) => i !== idx))}
                                  className="hover:text-red-500 transition-colors"
                                >
                                  ×
                                </button>
                              </Badge>
                            ))}
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Input
                              value={tagInput}
                              onChange={(e) => setTagInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  const val = tagInput.trim();
                                  if (val && !tags.includes(val)) {
                                    setTags(prev => [...prev, val]);
                                    setTagInput("");
                                  }
                                }
                              }}
                              placeholder="Type tag and press Enter..."
                              className="h-10 w-full max-w-[240px] shrink-0 rounded-xl sm:max-w-xs"
                            />
                            <Button
                              type="button"
                              variant="outline"
                              className="h-10 shrink-0 px-3 rounded-xl border-dashed border-indigo-300 text-indigo-600 hover:bg-indigo-50"
                              onClick={() => {
                                const val = tagInput.trim();
                                if (val && !tags.includes(val)) {
                                  setTags(prev => [...prev, val]);
                                  setTagInput("");
                                }
                              }}
                            >
                              Add
                            </Button>
                          </div>
                        </div>
                      ) : null}
                    </CardContent>
                  </Card>
                </div>
              )}
            </motion.div>
          )}

          {step === 2 && !isClientSelfServe && (
            <motion.div
              key="step2-staff"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <Card className="overflow-hidden rounded-2xl border-border/60 bg-white/40 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/60">
                <CardHeader className="px-5 py-4 bg-muted/20 dark:bg-white/5 border-b border-border/40">
                  <div className="flex items-center gap-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                      <Users className="size-4" />
                    </div>
                    <CardTitle className="text-sm font-bold">
                      {isClientSelfServe ? "Business & main contact" : "Primary Relationships"}
                    </CardTitle>
                  </div>
                </CardHeader>
                <CardContent className="p-5 grid gap-6">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Building2 className="size-3" />{" "}
                        {isClientSelfServe ? "Main legal entity" : "Primary Entity"}
                      </label>
                      <button
                        type="button"
                        onClick={() => setCreateEntityOpen(true)}
                        className="text-[10px] font-bold text-indigo-600 hover:underline"
                      >
                        Create New
                      </button>
                    </div>
                    <SelectField {...form.register("primaryEntityId")} className="h-11 rounded-xl">
                      <option value="">Select primary entity...</option>
                      {entities.map((e) => (
                        <option key={e.id} value={e.id}>{e.entityName}</option>
                      ))}
                    </SelectField>
                    <div className="flex items-start gap-2 rounded-lg bg-indigo-500/5 p-3 text-[11px] text-indigo-600 dark:text-indigo-400">
                      <Info className="size-3.5 mt-0.5 shrink-0" />
                      <p>
                        {isClientSelfServe
                          ? "Select the company or trust that belongs to this group, or use Create New. Your advisor can tidy this up later."
                          : "This entity will be the root for the client’s visual hierarchy."}
                      </p>
                    </div>
                  </div>

                  <div className={cn("grid gap-4", !isClientSelfServe && "md:grid-cols-2")}>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <UserCheck className="size-3" />{" "}
                          {isClientSelfServe ? "Your contact details" : "Primary Contact"}
                        </label>
                        {!isClientSelfServe ? (
                          <button
                            type="button"
                            onClick={() => {
                              const next = !form.getValues("createPrimaryContact");
                              form.setValue("createPrimaryContact", next);
                              if (next) {
                                form.setValue("primaryContactId", "");
                              } else {
                                form.setValue("newPrimaryFirstName", "");
                                form.setValue("newPrimaryLastName", "");
                                form.setValue("newPrimaryEmail", "");
                                form.setValue("newPrimaryPhone", "");
                                form.setValue("newPrimaryHasPortal", false);
                                form.setValue("newPrimaryPortalPassword", "");
                              }
                            }}
                            className="text-[10px] font-bold text-indigo-600 hover:underline"
                          >
                            {form.watch("createPrimaryContact") ? "Select Existing" : "Create New"}
                          </button>
                        ) : null}
                      </div>

                      {!isClientSelfServe && !form.watch("createPrimaryContact") ? (
                        <SelectField {...form.register("primaryContactId")} className="h-10 rounded-xl">
                          <option value="">Select primary contact...</option>
                          {contactOptions.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </SelectField>
                      ) : (
                        <div className="space-y-3 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3">
                          <div className="grid grid-cols-2 gap-2">
                            <Input
                              placeholder="First Name"
                              {...form.register("newPrimaryFirstName")}
                              className="h-9 text-xs"
                            />
                            <Input
                              placeholder="Last Name"
                              {...form.register("newPrimaryLastName")}
                              className="h-9 text-xs"
                            />
                          </div>
                          <Input
                            placeholder="Email Address"
                            {...form.register("newPrimaryEmail")}
                            className="h-9 text-xs"
                          />
                          <Input
                            placeholder="Phone Number"
                            {...form.register("newPrimaryPhone")}
                            className="h-9 text-xs"
                          />

                          <div className="flex items-center justify-between gap-3 border-t border-indigo-500/10 pt-2">
                            <label className="flex items-center gap-2 cursor-pointer">
                              <input
                                type="checkbox"
                                {...form.register("newPrimaryHasPortal")}
                                className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                              />
                              <span className="text-[10px] font-bold uppercase text-muted-foreground">
                                Grant Portal Access
                              </span>
                            </label>
                            {form.watch("newPrimaryHasPortal") ? (
                              <Input
                                type="password"
                                placeholder="Set Password"
                                {...form.register("newPrimaryPortalPassword")}
                                className="h-8 w-36 text-[10px]"
                              />
                            ) : null}
                          </div>
                        </div>
                      )}
                    </div>

                    {!isClientSelfServe ? (
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                          <UserRound className="size-3" /> Secondary Contact
                        </label>
                        <SelectField {...form.register("secondaryContactId")} className="h-10 rounded-xl">
                          <option value="">Select secondary contact...</option>
                          {contactOptions.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </SelectField>
                      </div>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          {step === 2 && isClientSelfServe && (
            <motion.div
              key="step2-invite"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <Card className="overflow-hidden rounded-2xl border-border/60 bg-white/40 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/60">
                <CardHeader className="px-5 py-4 bg-muted/20 dark:bg-white/5 border-b border-border/40">
                  <CardTitle className="text-sm font-bold">Your details</CardTitle>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Legal entities and internal codes are managed by your advisor — we don’t ask you to pick from their client list.
                  </p>
                </CardHeader>
                <CardContent className="p-5 grid gap-4">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        First name <span className="text-red-500">*</span>
                      </label>
                      <Input {...form.register("newPrimaryFirstName")} className="h-10 rounded-xl" placeholder="Given name" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Last name <span className="text-red-500">*</span>
                      </label>
                      <Input {...form.register("newPrimaryLastName")} className="h-10 rounded-xl" placeholder="Family name" />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      Email <span className="text-red-500">*</span>
                    </label>
                    <Input type="email" {...form.register("newPrimaryEmail")} className="h-10 rounded-xl" placeholder="you@example.com" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Mobile / phone</label>
                    <Input {...form.register("newPrimaryPhone")} className="h-10 rounded-xl" placeholder="Optional" />
                  </div>
                </CardContent>
              </Card>

              <Card className="overflow-hidden rounded-2xl border-border/60 bg-white/40 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/60">
                <CardHeader className="px-5 py-4 bg-muted/20 dark:bg-white/5 border-b border-border/40">
                  <div className="flex items-center gap-2">
                    <Mail className="size-4 text-indigo-600" />
                    <CardTitle className="text-sm font-bold">How should we reach you?</CardTitle>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">All optional — helps your advisor send documents the way you prefer.</p>
                </CardHeader>
                <CardContent className="p-5 grid gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Preferred channel</label>
                    <SelectField {...form.register("preferredChannel")} className="h-10 rounded-xl">
                      <option value="">(optional)</option>
                      {preferredChannelOptions.map((x) => (
                        <option key={x} value={x}>
                          {x}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Correspondence name</label>
                    <Input
                      placeholder='e.g. "The Smith Family"'
                      {...form.register("correspondenceName")}
                      className="h-10 rounded-xl"
                    />
                  </div>
                  <div className="md:col-span-2 space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Postal address</label>
                    <GooglePlacesAddressInput
                      value={form.watch("correspondenceAddress") ?? ""}
                      onChange={(next) => form.setValue("correspondenceAddress", next)}
                      placeholder="Start typing an address…"
                    />
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          )}

          <CrmModalShell
            open={createEntityOpen && !isClientSelfServe}
            onClose={() => setCreateEntityOpen(false)}
            title="Add Entity"
            subtitle="Create the legal/business entity for this client group"
            maxWidth="max-w-6xl"
            bodyClassName="max-h-[85vh] space-y-3"
            panelClassName="shadow-[0_25px_80px_-20px_rgba(67,56,202,0.35)] ring-1 ring-indigo-500/10 dark:shadow-[0_25px_80px_-20px_rgba(0,0,0,0.65)]"
          >
            {createEntityOpen ? (
              <AddEntityWizard
                onCreated={(opts) => {
                  void qc.invalidateQueries({ queryKey: ["crm", "entities"] });
                  void qc.invalidateQueries({ queryKey: qk.crmHierarchy });
                  if (opts?.lastEntityId) {
                    form.setValue("primaryEntityId", opts.lastEntityId);
                  }
                  if (!opts?.keepOpen) setCreateEntityOpen(false);
                }}
                linkToClientRecordId={createdClientId ?? props.editRecordId ?? undefined}
              />
            ) : null}
          </CrmModalShell>


          {step === 3 && !isClientSelfServe && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-4"
            >
              {clientRecordFields.length > 0 && (
                <div className="rounded-xl border border-border/60 bg-card p-4 shadow-sm dark:border-white/10 dark:bg-neutral-950/60">
                  <CustomFieldInjector
                    fields={clientRecordFields}
                    values={customFieldValues}
                    onChange={(key, value) => setCustomFieldValues((prev) => ({ ...prev, [key]: value }))}
                  />
                </div>
              )}
              <details className="group rounded-xl border border-border/60 bg-card shadow-sm open:ring-1 open:ring-indigo-500/15 dark:border-white/10 dark:bg-neutral-950/60">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-2">
                    <Mail className="size-4 text-indigo-600" />
                    Communication Preferences
                    <span className="text-[10px] font-normal text-muted-foreground">(optional)</span>
                  </span>
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <div className="border-t border-border/50 px-4 pb-4 pt-3 dark:border-white/10">
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Preferred Channel</label>
                      <SelectField {...form.register("preferredChannel")} className="h-10 rounded-xl">
                        <option value="">(optional)</option>
                        {preferredChannelOptions.map((x) => <option key={x} value={x}>{x}</option>)}
                      </SelectField>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Correspondence Name</label>
                      <Input placeholder="e.g. The Smith Family" {...form.register("correspondenceName")} className="h-10 rounded-xl" />
                    </div>
                    <div className="md:col-span-2 space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Address Override</label>
                      <GooglePlacesAddressInput
                        value={form.watch("correspondenceAddress") ?? ""}
                        onChange={(next) => form.setValue("correspondenceAddress", next)}
                        placeholder="Start typing an address…"
                      />
                    </div>
                  </div>
                </div>
              </details>
            </motion.div>
          )}
          {limitReached && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 mt-6 dark:border-amber-500/25 dark:bg-amber-950/30">
              <div className="flex items-start gap-3">
                <div className="shrink-0 rounded-full bg-amber-100 p-1.5 dark:bg-amber-900/50">
                  <AlertTriangle className="size-5 text-amber-600 dark:text-amber-400" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-amber-900 dark:text-amber-100">Client limit reached</p>
                  <p className="mt-0.5 text-[13px] text-amber-700 dark:text-amber-300">
                    Your current plan has reached its maximum number of workspaces. Upgrade your plan to add more clients.
                  </p>
                </div>
              </div>
              <div className="mt-4">
                <a
                  href="/packages"
                  className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:from-indigo-700 hover:to-violet-700 active:scale-[0.98]"
                >
                  Upgrade Plan
                </a>
              </div>
            </div>
          )}
          {limitReached && (
            <div className="rounded-xl border border-gray-200 bg-gray-50 px-6 py-5 mt-6 dark:border-slate-800 dark:bg-slate-900/60 shadow-inner">
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="shrink-0 rounded-full bg-amber-100 p-2.5 dark:bg-amber-900/60 ring-4 ring-amber-50 dark:ring-amber-950/20">
                  <AlertTriangle className="size-6 text-amber-600 dark:text-amber-400" />
                </div>

                <div className="min-w-0 flex-1 space-y-1">
                  <h4 className="text-base font-semibold text-gray-950 dark:text-gray-100">
                    Upgrade Needed to Add More Clients
                  </h4>
                  <p className="text-[13px] text-gray-600 dark:text-gray-400 max-w-md mx-auto">
                    Your current plan has reached its workspace limit. Upgrade now to unlock more clients and ensure uninterrupted workflow.
                  </p>
                </div>

                <a
                  href="/packages"
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow hover:bg-indigo-700 transition duration-150 active:scale-95 focus:ring-2 focus:ring-indigo-500/50 focus:outline-none"
                >
                  View Upgrade Packages
                </a>
              </div>
            </div>
          )}
          {step === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center justify-center py-12 text-center"
            >
              <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 shadow-xl shadow-emerald-500/10">
                <CheckCircle2 className="size-10" />
              </div>
              {isClientSelfServe ? (
                <>
                  <h2 className="text-2xl font-bold tracking-tight text-foreground">Thank you</h2>
                  <p className="mt-2 max-w-md text-sm text-muted-foreground">
                    Your details were sent securely to{" "}
                    <strong>{props.tenantBranding?.name ?? "your advisor"}</strong>. You can close this window — they’ll follow up if anything else is needed.
                  </p>
                </>
              ) : (
                <>
                  <h2 className="text-2xl font-bold tracking-tight text-foreground">Client Record Created!</h2>
                  <p className="mt-2 max-w-md text-sm text-muted-foreground">
                    <strong>{form.getValues("clientName")}</strong> has been added to your CRM. What would you like to do next?
                  </p>

                  <div className="mt-8 grid w-full max-w-sm gap-3">
                    <Button
                      type="button"
                      className="h-12 rounded-xl bg-indigo-600 font-bold text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-700"
                      onClick={() => {
                        router.push("/crm?section=clients");
                        props.onCreated?.({ keepOpen: false });
                      }}
                    >
                      <Briefcase className="mr-2 size-4" /> Open Clients
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="h-12 rounded-xl border-border/60 font-semibold"
                      onClick={() => props.onCreated?.({ keepOpen: false })}
                    >
                      Return to Dashboard
                    </Button>
                  </div>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* Footer Controls (inside modal, not fixed to viewport) */}
      {step < 4 && !(isEditMode && (editLoading || editError)) && (
        <div className="sticky bottom-0 z-20 -mx-6 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border/40 bg-white/80 p-4 backdrop-blur-md dark:bg-neutral-950/80">
          <div className="flex items-center gap-2">
            {step > 0 && !(isEditMode && step === 1) && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((s) => s - 1)}
                className="h-10 rounded-xl border-border/60"
              >
                <ChevronLeft className="mr-2 size-4" /> Back
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 &&
              mode === "manual" &&
              step < (props.inviteToken ? 2 : 3) && (
                <Button
                  type="button"
                  onClick={goNext}
                  className="h-11 rounded-xl bg-indigo-600 px-8 font-bold text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-700 transition-all"
                >
                  Next <ChevronRight className="ml-2 size-4" />
                </Button>
              )}

            {((step === 3 && mode === "manual" && !props.inviteToken) ||
              (!props.inviteToken && mode === "invite" && step === 1) ||
              (Boolean(props.inviteToken) && step === 2)) && (
                <Button
                  type="submit"
                  disabled={busy}
                  className="h-11 rounded-xl bg-indigo-600 px-10 font-bold text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-700 transition-all"
                >
                  {busy
                    ? "Saving..."
                    : isEditMode
                      ? "Save changes"
                      : props.inviteToken
                        ? "Submit profile"
                        : mode === "invite"
                          ? "Send Invitation"
                          : "Create Client"}
                </Button>
              )}
          </div>
        </div>
      )}

      {toast && (
        <div
          className={cn(
            "fixed bottom-20 right-4 z-[250] flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-bold shadow-2xl animate-in slide-in-from-right-full",
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-950/40 dark:text-emerald-400"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-950/40 dark:text-red-400"
          )}
        >
          {toast.type === "success" ? <CheckCircle2 className="size-4" /> : <ShieldAlert className="size-4" />}
          {toast.text}
        </div>
      )}
      {planUpgradeModal}
    </form>
  );
}
