"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Resolver } from "react-hook-form";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building2,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  FileText,
  Landmark,
  MapPin,
  Plus,
  StickyNote,
  ShieldCheck,
  Search,
  Star,
  Trash2,
  UserRound,
  UsersRound,
  X,
  Mail,
  UserPlus,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useCrmMutations } from "@/hooks/crm/use-crm";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import { useCustomFields, customValuesToArray } from "@/hooks/crm/use-custom-fields";
import { CustomFieldInjector } from "@/components/crm/CustomFieldInjector";
import { apiGet, apiErrorMessage } from "@/lib/api-client";
import {
  fetchEntityInvite,
  createClientRecord,
  linkClientRecordEntity,
  listClientRecords,
  sendEntityInvite,
  submitEntityInvite,
} from "@/lib/crm/api";
import { fetchEntityComplianceLodgements } from "@/lib/compliance/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { CrmSearchableSelect, type CrmSearchableOption } from "@/components/crm/CrmSearchableSelect";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { AddEntityWizardPayload, CrmClientRecordV2Row } from "@/lib/crm/types";
import { crmContactLabel } from "@/lib/crm/display-labels";
import {
  buildEntityPayloadFromForm,
  describeFirstEntitySchemaIssue,
  emptyToUndefined,
  entityFormSchema,
  formatEntityValidationErrors,
  type EntityFormValues,
} from "@/components/crm/entity-form-schema";
import { applyAbnLookupFields, extractAbnLookupResponse } from "@/lib/crm/abn-lookup-apply";
import { PlanUpgradeModal } from "@/components/billing/PlanUpgradeModal";
import { isPlanLimitError } from "@/lib/limit-errors";
type Contact = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  role: "Director" | "Shareholder" | "Employee" | "Accountant" | "Other";
  tfn?: string;
  din?: string;
  notes?: string;
  isPrimaryContact?: boolean;
  hasPortalAccess?: boolean;
  portalPassword?: string;
};
type Ownership = {
  ownerType: "CONTACT" | "ENTITY";
  ownerId: string;
  ownershipPercentage?: number;
  shares?: number;
  shareClass?: string;
};

const DRAFT_KEY = "portal360_crm_add_entity_wizard_v1";
const DRAFT_DEBOUNCE_MS = 400;

/**
 * Client-only placeholder: resolved to the **primary** entity's id after the first successful
 * create in a multi-entity batch (see submit loop). Never send unresolved to the API.
 */
const WIZARD_PARENT_PRIMARY = "__wizard_primary__";

function newEntitySlotKey(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `slot_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

type DraftShape = {
  v: 1;
  step: number;
  /** Full entity form per slot (tab). Preferred over legacy `entity` + `extraEntities`. */
  entitySlots?: EntityFormValues[];
  /** Stable React keys per slot — avoids tab state swapping when removing/reordering. */
  slotKeys?: string[];
  activeSlot?: number;
  primarySlotIndex?: number;
  /** Legacy single-entity draft */
  entity?: Partial<EntityFormValues>;
  contacts: Contact[];
  ownerships: Ownership[];
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function mergeActiveIntoSlots(
  slots: EntityFormValues[],
  activeIndex: number,
  values: EntityFormValues,
): EntityFormValues[] {
  const next = [...slots];
  next[activeIndex] = values;
  return next;
}

/** Rows with a valid email; portal users must set password. Names/phone can be filled later (API gets placeholders). */
function filterCompleteContacts(rows: Contact[]): Contact[] {
  return rows.filter(
    (c) => EMAIL_RE.test((c.email ?? "").trim()) && (!c.hasPortalAccess || Boolean(c.portalPassword?.trim())),
  );
}

/** Valid email + portal on but missing password (would be dropped by filterCompleteContacts). */
function contactsPortalIncomplete(rows: Contact[]): boolean {
  return rows.some(
    (c) =>
      EMAIL_RE.test((c.email ?? "").trim()) &&
      Boolean(c.hasPortalAccess) &&
      !(c.portalPassword ?? "").trim(),
  );
}

function normalizeContactForApi(c: Contact): AddEntityWizardPayload["contacts"][number] {
  const hasPortalAccess = Boolean(c.hasPortalAccess);
  const portalPassword = hasPortalAccess ? emptyToUndefined(c.portalPassword) : undefined;
  return {
    firstName: c.firstName.trim() || "-",
    lastName: c.lastName.trim() || "-",
    email: c.email.trim(),
    phone: c.phone.trim() || "-",
    role: c.role,
    tfn: emptyToUndefined(c.tfn),
    din: emptyToUndefined(c.din),
    notes: emptyToUndefined(c.notes),
    isPrimaryContact: Boolean(c.isPrimaryContact),
    hasPortalAccess,
    portalPassword,
  };
}

function stripPasswordsForStorage(contacts: Contact[]): Contact[] {
  return contacts.map((c) => {
    const rest = { ...c };
    delete rest.portalPassword;
    return rest;
  });
}

function mergeContactsFromStorage(contacts: Contact[]): Contact[] {
  return contacts.map((c) => ({ ...c, portalPassword: undefined }));
}

export function AddEntityWizard(props: {
  /** `lastEntityId` is the last created entity when one or more payloads ran successfully (multi-entity save included). */
  onCreated?: (opts?: { keepOpen?: boolean; lastEntityId?: string }) => void;
  /** Pre-fill parent entity (e.g. when adding from clients table). Optional — user can change. */
  seedParentEntityId?: string | null;
  /** If provided, will automatically link the newly created entity to this client group. */
  linkToClientRecordId?: string | null;
  /** Public invite token: loads invite + submits without auth. */
  inviteToken?: string;
}) {
  const inviteToken = (props.inviteToken ?? "").trim();
  const isPublicInvite = Boolean(inviteToken);
  const [wizardMode, setWizardMode] = useState<"select" | "invite" | "entityInvite" | "manual">(() =>
    isPublicInvite ? "manual" : "select",
  );
  const [step, setStep] = useState(1);
  const [inviteData, setInviteData] = useState({ firstName: "", lastName: "", email: "", role: "Director" as Contact["role"] });
  const [isSubmittingInvite, setIsSubmittingInvite] = useState(false);
  const [entityInviteEmail, setEntityInviteEmail] = useState("");
  const [isSubmittingEntityInvite, setIsSubmittingEntityInvite] = useState(false);
  const [publicInviteLoading, setPublicInviteLoading] = useState(false);
  const [publicInviteSeedParentId, setPublicInviteSeedParentId] = useState<string | null>(null);
  const [stepError, setStepError] = useState<string | null>(null);
  const submitModeRef = useRef<"close" | "next">("close");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [planUpgradeOpen, setPlanUpgradeOpen] = useState(false);
  const [planUpgradeReason, setPlanUpgradeReason] = useState<string | null>(null);
  const [saveSuccessDialog, setSaveSuccessDialog] = useState<{ title: string; description: string } | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([
    { firstName: "", lastName: "", email: "", phone: "", role: "Director", isPrimaryContact: true },
  ]);
  const [ownerships, setOwnerships] = useState<Ownership[]>([
    { ownerType: "CONTACT", ownerId: "", ownershipPercentage: undefined, shares: undefined, shareClass: "Ordinary" },
  ]);
  const [selectedClientRecordId, setSelectedClientRecordId] = useState<string | null>(props.linkToClientRecordId ?? null);
  /** When not linking to an existing group, create CrmClientRecordV2 so rows appear under Clients. */
  const [alsoCreateClientGroup, setAlsoCreateClientGroup] = useState(true);
  const qc = useQueryClient();

  useEffect(() => {
    if (selectedClientRecordId || props.linkToClientRecordId) setAlsoCreateClientGroup(false);
  }, [selectedClientRecordId, props.linkToClientRecordId]);

  const { data: clientRecordsData } = useQuery({
    queryKey: ["crm", "client-records-list"],
    queryFn: listClientRecords,
    enabled: !isPublicInvite,
  });
  const clientRecordOptions = useMemo(() => (clientRecordsData?.rows ?? []) as CrmClientRecordV2Row[], [clientRecordsData]);
  const clientGroupSearchOptions = useMemo((): CrmSearchableOption[] => {
    const rows: CrmSearchableOption[] = [{ value: "", label: "(Standalone — no group)" }];
    for (const r of clientRecordOptions) {
      rows.push({
        value: r.id,
        label: r.clientName,
        searchText: [r.clientName, r.clientNumber].filter(Boolean).join(" "),
      });
    }
    return rows;
  }, [clientRecordOptions]);

  const [entityCustomValues, setEntityCustomValues] = useState<Record<string, unknown>>({});
  const { fields: entityCustomFields } = useCustomFields("ENTITY");

  const { createEntityWizard, sendPortalInvite, createStandaloneContact } = useCrmMutations();
  const { data: entitiesData } = useCrmEntities(undefined, { enabled: !isPublicInvite });
  const entityOptions = useMemo(() => entitiesData?.rows ?? [], [entitiesData?.rows]);
  const contactOptions = useMemo(() => {
    const out: Array<{ id: string; label: string }> = [];
    for (const e of entityOptions as Array<{ entityName: string; contacts?: Array<{ id: string; firstName?: string; lastName?: string; email?: string }> }>) {
      for (const c of e.contacts ?? []) {
        out.push({
          id: c.id,
          label: crmContactLabel(c),
        });
      }
    }
    return out;
  }, [entityOptions]);

  const wizardContactOwnershipOptions = useMemo(
    () =>
      contacts.map((c, i) => ({
        id: `new:${i}`,
        label:
          `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() ||
          c.email ||
          `Contact ${i + 1} (this form)`,
      })),
    [contacts],
  );

  const ownershipEntitySearchOptions = useMemo((): CrmSearchableOption[] => {
    return (entityOptions as Array<{ id: string; entityName: string }>).map((e) => ({
      value: e.id,
      label: e.entityName,
      searchText: e.entityName,
    }));
  }, [entityOptions]);

  const ownershipContactSearchOptions = useMemo((): CrmSearchableOption[] => {
    const newGroup = isPublicInvite ? "Contacts (this form)" : "New contacts (Step 2)";
    const fromForm = wizardContactOwnershipOptions.map((c) => ({
      value: c.id,
      label: c.label,
      group: newGroup,
    }));
    if (isPublicInvite) return fromForm;
    const existing = contactOptions.map((c) => ({
      value: c.id,
      label: c.label,
      group: "Existing contacts",
    }));
    return [...fromForm, ...existing];
  }, [isPublicInvite, wizardContactOwnershipOptions, contactOptions]);

  const defaultFormValues: EntityFormValues = {
    entityName: "",
    entityType: "Company",
    companyCategory: "General",
    trustSubType: undefined,
    email: "",
    currency: "AUD",
    status: "Active",
    country: "Australia",
    financialYearType: "Standard (1 Jul – 30 Jun)",
    basFrequency: "",
    basEnabled: false,
    payrollEnabled: false,
    workcoverEnabled: false,
    shareClass: "Ordinary",
    totalShares: 100,
    paidUpValue: 1,
    hourlyRate: "",
    clientAlert: "",
    // New Australian accounting fields
    gstRegistered: false,
    paygInstalmentRegistered: false,
    fbtRegistered: false,
    fuelTaxCreditsRegistered: false,
    exciseRegistered: false,
    tparIndustry: false,
    div7aExposure: false,
    atoPaymentPlanActive: false,
    atoDebtFlag: false,
    fteMade: false,
    interposedEntityElection: false,
    shareholderAgreementsFlag: false,
    corporateTrusteeFlag: false,
    pensionPhaseFlag: false,
    tbaCapTrackingFlag: false,
    doubleTaxTreatyFlag: false,
  };

  const [entitySlots, setEntitySlots] = useState<EntityFormValues[]>(() => [{ ...defaultFormValues }]);
  const [slotKeys, setSlotKeys] = useState<string[]>(() => [newEntitySlotKey()]);
  const [activeSlot, setActiveSlot] = useState(0);
  const [primarySlotIndex, setPrimarySlotIndex] = useState(0);
  const activeSlotRef = useRef(0);
  useEffect(() => {
    activeSlotRef.current = activeSlot;
  }, [activeSlot]);

  const parentEntitySearchOptions = useMemo((): CrmSearchableOption[] => {
    const rows: CrmSearchableOption[] = [{ value: "", label: "Top-level entity (no parent)" }];
    if (entitySlots.length > 1 && primarySlotIndex !== activeSlot) {
      rows.push({
        value: WIZARD_PARENT_PRIMARY,
        label: "Under primary entity (this setup — saved first)",
      });
    }
    for (const e of entityOptions as Array<{ id: string; entityName: string }>) {
      rows.push({
        value: e.id,
        label: `Existing: ${e.entityName}`,
        searchText: e.entityName,
      });
    }
    return rows;
  }, [entitySlots.length, primarySlotIndex, activeSlot, entityOptions]);

  const form = useForm<EntityFormValues>({
    resolver: zodResolver(entityFormSchema) as Resolver<EntityFormValues>,
    defaultValues: defaultFormValues,
  });

  useEffect(() => {
    const id = (publicInviteSeedParentId ?? props.seedParentEntityId)?.trim();
    if (!id) return;
    form.setValue("parentEntityId", id);
  }, [props.seedParentEntityId, publicInviteSeedParentId, form]);

  useEffect(() => {
    if (!isPublicInvite) return;
    if (!inviteToken) return;
    setPublicInviteLoading(true);
    void fetchEntityInvite(inviteToken)
      .then((res) => {
        const seed = res.invite.seedParentEntityId ?? null;
        if (typeof seed === "string" && seed.trim()) setPublicInviteSeedParentId(seed.trim());
      })
      .catch(() => {
        showToast({ type: "error", text: "Invite link is invalid or expired." }, 8000);
      })
      .finally(() => setPublicInviteLoading(false));
  }, [inviteToken, isPublicInvite]);

  useEffect(() => {
    if (!isPublicInvite) return;
    setOwnerships((rows) =>
      rows.map((o) =>
        o.ownerType !== "CONTACT" ? { ...o, ownerType: "CONTACT" as const, ownerId: "" } : o,
      ),
    );
  }, [isPublicInvite]);

  const watchedEntity = useWatch({ control: form.control });
  /** Stable snapshot so draft persistence does not fight stale `entitySlots` or loop renders. */
  const formValuesSig = JSON.stringify(watchedEntity);
  const [draftRestored, setDraftRestored] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (isPublicInvite) {
      setDraftRestored(true);
      return;
    }
    if (typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) {
        setDraftRestored(true);
        return;
      }
      const parsed = JSON.parse(raw) as DraftShape;
      if (parsed?.v !== 1) {
        setDraftRestored(true);
        return;
      }
      if (Array.isArray(parsed.entitySlots) && parsed.entitySlots.length > 0) {
        setEntitySlots(parsed.entitySlots);
        const keysOk =
          Array.isArray(parsed.slotKeys) && parsed.slotKeys.length === parsed.entitySlots.length;
        setSlotKeys(
          keysOk
            ? parsed.slotKeys!
            : parsed.entitySlots.map(() => newEntitySlotKey()),
        );
        const a = typeof parsed.activeSlot === "number" ? parsed.activeSlot : 0;
        const safeA = Math.max(0, Math.min(a, parsed.entitySlots.length - 1));
        setActiveSlot(safeA);
        const p =
          typeof parsed.primarySlotIndex === "number"
            ? Math.max(0, Math.min(parsed.primarySlotIndex, parsed.entitySlots.length - 1))
            : 0;
        setPrimarySlotIndex(p);
        form.reset(parsed.entitySlots[safeA]!);
      } else if (parsed.entity && typeof parsed.entity === "object") {
        const base = { ...defaultFormValues, ...parsed.entity } as EntityFormValues;
        setEntitySlots([base]);
        setSlotKeys([newEntitySlotKey()]);
        setActiveSlot(0);
        setPrimarySlotIndex(0);
        form.reset(base);
      } else {
        setDraftRestored(true);
        return;
      }
      if (Array.isArray(parsed.contacts) && parsed.contacts.length > 0) {
        setContacts(mergeContactsFromStorage(parsed.contacts));
      }
      if (Array.isArray(parsed.ownerships) && parsed.ownerships.length > 0) {
        setOwnerships(parsed.ownerships);
      }
      if (typeof parsed.step === "number" && parsed.step >= 1 && parsed.step <= 3) {
        setStep(parsed.step);
      }
    } catch {
      /* ignore corrupt draft */
    }
    setDraftRestored(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one-shot restore on mount
  }, []);

  useEffect(() => {
    if (isPublicInvite) return;
    if (!draftRestored || typeof window === "undefined") return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      setEntitySlots((prev) => {
        const merged = mergeActiveIntoSlots(prev, activeSlotRef.current, form.getValues());
        const draft: DraftShape = {
          v: 1,
          step,
          entitySlots: merged,
          slotKeys,
          activeSlot,
          primarySlotIndex,
          contacts: stripPasswordsForStorage(contacts),
          ownerships,
        };
        try {
          localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
        } catch {
          /* quota */
        }
        return merged;
      });
    }, DRAFT_DEBOUNCE_MS);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [draftRestored, step, contacts, ownerships, activeSlot, primarySlotIndex, formValuesSig, slotKeys]);

  const clearLocalDraft = () => {
    if (isPublicInvite) return;
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }
  };

  const resetDraft = () => {
    form.reset(defaultFormValues);
    setEntitySlots([{ ...defaultFormValues }]);
    setSlotKeys([newEntitySlotKey()]);
    setActiveSlot(0);
    setPrimarySlotIndex(0);
    setContacts([{ firstName: "", lastName: "", email: "", phone: "", role: "Director", isPrimaryContact: true }]);
    setOwnerships([{ ownerType: "CONTACT", ownerId: "", ownershipPercentage: undefined, shares: undefined, shareClass: "Ordinary" }]);
    setStep(1);
    clearLocalDraft();
  };

  const showToast = (next: { type: "success" | "error"; text: string }, ms = 3200) => {
    setToast(next);
    setTimeout(() => setToast(null), ms);
  };

  const goToSlot = (idx: number) => {
    setEntitySlots((prev) => {
      if (idx < 0 || idx >= prev.length) return prev;
      const copy = mergeActiveIntoSlots(prev, activeSlotRef.current, form.getValues());
      form.reset(copy[idx]!);
      return copy;
    });
    setActiveSlot(idx);
  };

  const addEntitySlot = () => {
    const cur = form.getValues();
    if (cur.entityType === "Individual") {
      showToast(
        { type: "error", text: "Switch this tab to Company or Trust before adding another entity." },
        5000,
      );
      return;
    }
    setSlotKeys((k) => [...k, newEntitySlotKey()]);
    setEntitySlots((prev) => {
      const copy = mergeActiveIntoSlots(prev, activeSlotRef.current, form.getValues());
      copy.push({ ...defaultFormValues });
      const newIdx = copy.length - 1;
      const prim = primarySlotIndex;
      if (newIdx !== prim) {
        copy[newIdx] = {
          ...copy[newIdx]!,
          parentEntityId: WIZARD_PARENT_PRIMARY,
        };
      }
      queueMicrotask(() => {
        form.reset(copy[newIdx]!);
        setActiveSlot(newIdx);
      });
      return copy;
    });
  };

  const duplicateActiveSlot = () => {
    setSlotKeys((k) => [...k, newEntitySlotKey()]);
    setEntitySlots((prev) => {
      const copy = mergeActiveIntoSlots(prev, activeSlotRef.current, form.getValues());
      const src = copy[activeSlotRef.current]!;
      const dup: EntityFormValues = {
        ...src,
        entityName: `${(src.entityName || "Entity").trim()} (copy)`,
        email: "",
      };
      copy.push(dup);
      const newIdx = copy.length - 1;
      queueMicrotask(() => {
        form.reset(copy[newIdx]!);
        setActiveSlot(newIdx);
      });
      return copy;
    });
  };

  const removeSlotAt = (idx: number) => {
    setSlotKeys((keys) => {
      if (keys.length <= 1) return keys;
      const next = [...keys];
      next.splice(idx, 1);
      return next;
    });
    setEntitySlots((prev) => {
      if (prev.length <= 1) return prev;
      const copy = mergeActiveIntoSlots(prev, activeSlotRef.current, form.getValues());
      copy.splice(idx, 1);
      const oldActive = activeSlotRef.current;
      let newActive = oldActive;
      if (idx === oldActive) newActive = Math.min(idx, copy.length - 1);
      else if (idx < oldActive) newActive = oldActive - 1;
      setPrimarySlotIndex((p) => {
        if (p === idx) return 0;
        if (p > idx) return p - 1;
        return p;
      });
      queueMicrotask(() => {
        form.reset(copy[newActive]!);
        setActiveSlot(newActive);
      });
      return copy;
    });
  };

  /** Drop rows without owner; drop `new:N` refs when fewer than N+1 contacts are submitted (avoids API 400). */
  const ownershipRowsForApi = (rows: Ownership[], submittedContactCount: number) =>
    rows.filter((o) => {
      if (!o.ownerId?.trim()) return false;
      if (o.ownerType === "CONTACT" && o.ownerId.startsWith("new:")) {
        const idx = Number.parseInt(o.ownerId.slice("new:".length), 10);
        if (Number.isNaN(idx) || idx >= submittedContactCount) return false;
      }
      return true;
    });

  const buildPayload = (
    values: EntityFormValues,
    contactRows: Contact[],
    customValues?: Record<string, unknown>,
  ): AddEntityWizardPayload => {
    const complete = filterCompleteContacts(contactRows);
    const sanitizedContacts = complete.map((c) => normalizeContactForApi(c));
    const cfv =
      customValues && entityCustomFields.length
        ? customValuesToArray(customValues, entityCustomFields)
        : undefined;
    return {
      entity: {
        ...buildEntityPayloadFromForm(values),
        ...(cfv?.length ? { customFieldValues: cfv } : {}),
      },
      contacts: sanitizedContacts,
      ownerships: ownershipRowsForApi(ownerships, sanitizedContacts.length),
    };
  };

  const submit = form.handleSubmit(async (values) => {
    if (contactsPortalIncomplete(contacts)) {
      showToast({ type: "error", text: "Turn off portal access or set a password for that contact." }, 7000);
      return;
    }
    const mergedSlots = mergeActiveIntoSlots(entitySlots, activeSlot, values);
    /** Create marked-primary entity first (workflow-friendly); keeps relative order for the rest. */
    let slotsOrdered = [...mergedSlots];
    if (primarySlotIndex > 0 && primarySlotIndex < slotsOrdered.length) {
      const [primaryVals] = slotsOrdered.splice(primarySlotIndex, 1);
      if (primaryVals) slotsOrdered.unshift(primaryVals);
    }
    const payloads: AddEntityWizardPayload[] = slotsOrdered.map((slotValues) => buildPayload(slotValues, contacts, entityCustomValues));

    try {
      if (isPublicInvite) {
        const payload = payloads[0];
        if (!payload) return;
        await submitEntityInvite(inviteToken, payload);
        setSaveSuccessDialog({
          title: "Details submitted",
          description: "Thank you. Your advisor has received your entity information.",
        });
        clearLocalDraft();
        form.reset(defaultFormValues);
        setEntitySlots([{ ...defaultFormValues }]);
        setSlotKeys([newEntitySlotKey()]);
        setActiveSlot(0);
        setPrimarySlotIndex(0);
        setContacts([{ firstName: "", lastName: "", email: "", phone: "", role: "Director", isPrimaryContact: true }]);
        setOwnerships([{ ownerType: "CONTACT", ownerId: "", ownershipPercentage: undefined, shares: undefined, shareClass: "Ordinary" }]);
        setStep(1);
        props.onCreated?.({ keepOpen: false, lastEntityId: undefined });
        return;
      }
      let lastEntityId: string | undefined;
      let primaryCreatedId: string | undefined;
      const createdEntityIds: string[] = [];
      const linkIdEarly = props.linkToClientRecordId || selectedClientRecordId;
      for (let i = 0; i < payloads.length; i++) {
        let payload = payloads[i]!;
        const rawParent = payload.entity.parentEntityId;
        if (rawParent === WIZARD_PARENT_PRIMARY) {
          if (i === 0) {
            showToast(
              {
                type: "error",
                text: 'The first entity in this batch cannot use "Under primary". Set parent to Top-level or an existing entity.',
              },
              9000,
            );
            return;
          }
          if (!primaryCreatedId) {
            showToast(
              { type: "error", text: "Could not resolve primary parent — save the primary entity first." },
              9000,
            );
            return;
          }
          payload = {
            ...payload,
            entity: { ...payload.entity, parentEntityId: primaryCreatedId },
          };
        }
        const res = (await createEntityWizard.mutateAsync(payload)) as { entity?: { id: string } };
        if (res?.entity?.id) {
          lastEntityId = res.entity.id;
          createdEntityIds.push(res.entity.id);
          if (i === 0) primaryCreatedId = res.entity.id;

          // Link to client record if requested
          if (linkIdEarly) {
            try {
              await linkClientRecordEntity(linkIdEarly, res.entity.id);
            } catch {
              // Non-critical: entity was created, but link failed
            }
          }
        }
      }

      let lodgementCount = 0;
      if (lastEntityId) {
        const lodgementsRes = await fetchEntityComplianceLodgements(lastEntityId).catch(() => null);
        lodgementCount = lodgementsRes?.length ?? 0;
      }

      // New client group so the Clients panel lists this household (same tenant DB)
      if (
        !isPublicInvite &&
        !linkIdEarly &&
        alsoCreateClientGroup &&
        createdEntityIds.length > 0 &&
        primaryCreatedId
      ) {
        try {
          const groupName = slotsOrdered[0]?.entityName?.trim() || "Client group";
          const { record } = await createClientRecord({
            identity: {
              clientName: groupName,
              clientType: "Family Group",
              clientStatus: "Active",
            },
            relationships: { primaryEntityId: primaryCreatedId },
          });
          for (const eid of createdEntityIds) {
            if (eid !== primaryCreatedId) {
              await linkClientRecordEntity(record.id, eid);
            }
          }
          void qc.invalidateQueries({ queryKey: ["crm", "client-records"] });
          void qc.invalidateQueries({ queryKey: ["compliance"] });
          void qc.invalidateQueries({ queryKey: ["crm", "client-records-list"] });
          void qc.invalidateQueries({ queryKey: ["crm", "hierarchy"] });
        } catch (e) {
          showToast(
            {
              type: "error",
              text:
                apiErrorMessage(e) ||
                "Entities were saved, but creating the client group failed. Add one from Clients → Add Client.",
            },
            9000,
          );
        }
      }
      const keepOpen = submitModeRef.current === "next";
      const n = payloads.length;
      setSaveSuccessDialog(
        n > 1
          ? {
              title: "Entities saved",
              description: `${n} entities saved with compliance lodgements auto-tracked.`,
            }
          : keepOpen
            ? {
                title: "Entity saved",
                description: `Entity saved — ${lodgementCount} lodgements tracked. Add the next one.`,
              }
            : {
                title: "Entity saved",
                description: `Entity saved. ${lodgementCount} compliance lodgement${lodgementCount !== 1 ? 's' : ''} auto-tracked.`,
              },
      );
      clearLocalDraft();
      form.reset(defaultFormValues);
      setEntitySlots([{ ...defaultFormValues }]);
      setSlotKeys([newEntitySlotKey()]);
      setActiveSlot(0);
      setPrimarySlotIndex(0);
      setContacts([{ firstName: "", lastName: "", email: "", phone: "", role: "Director", isPrimaryContact: true }]);
      setOwnerships([{ ownerType: "CONTACT", ownerId: "", ownershipPercentage: undefined, shares: undefined, shareClass: "Ordinary" }]);
      setStep(1);
      props.onCreated?.({ keepOpen, lastEntityId });
    } catch (error) {
      if (isPlanLimitError(error)) {
        setPlanUpgradeReason(apiErrorMessage(error));
        setPlanUpgradeOpen(true);
        return;
      }
      showToast(
        { type: "error", text: apiErrorMessage(error) || "Create failed. Fix fields or try again." },
        10000,
      );
    }
  }, (errors) => {
    const detail = formatEntityValidationErrors(errors);
    showToast({ type: "error", text: detail || "Fix the highlighted fields." }, 9000);
  });

  const goNext = async () => {
    if (step === 1) {
      setStepError(null);
      const merged = mergeActiveIntoSlots(entitySlots, activeSlot, form.getValues());
      setEntitySlots(merged);

      for (let i = 0; i < merged.length; i++) {
        const slotVals = merged[i]!;
        const parsed = entityFormSchema.safeParse(slotVals);
        if (!parsed.success) {
          form.reset(slotVals);
          setActiveSlot(i);
          const msg = describeFirstEntitySchemaIssue(parsed.error);
          showToast({ type: "error", text: `Entity ${i + 1}: ${msg}` }, 8000);
          return;
        }
        if (!slotVals.entityName?.trim() || !slotVals.email?.trim() || !slotVals.entityType) {
          form.reset(slotVals);
          setActiveSlot(i);
          const msg = "Entity name, valid email, and entity type are required.";
          setStepError(msg);
          showToast({ type: "error", text: `Entity ${i + 1}: ${msg}` }, 6000);
          return;
        }
        if (!EMAIL_RE.test((slotVals.email ?? "").trim())) {
          form.reset(slotVals);
          setActiveSlot(i);
          showToast({ type: "error", text: `Entity ${i + 1}: Enter a valid email.` }, 6000);
          return;
        }
        if (slotVals.entityType === "Trust" && !String(slotVals.trustSubType ?? "").trim()) {
          form.reset(slotVals);
          setActiveSlot(i);
          showToast({ type: "error", text: `Entity ${i + 1}: Select a trust sub-type.` }, 5000);
          return;
        }
      }

      form.reset(merged[activeSlot]!);
      setStep(2);
      return;
    }
    if (step === 2) {
      setStepError(null);
      const mergedForContacts = mergeActiveIntoSlots(entitySlots, activeSlot, form.getValues());
      const validEmails = contacts.filter((c) => EMAIL_RE.test((c.email ?? "").trim()));
      const anyIndividual = mergedForContacts.some((s) => s.entityType === "Individual");
      if (anyIndividual && validEmails.length > 1) {
        const msg =
          "One or more entities are Individual — only one contact with a valid email is allowed for that type. Remove extra contacts or change the Individual tab to a company/trust.";
        setStepError(msg);
        showToast({ type: "error", text: msg }, 9000);
        return;
      }
      const partialEmail = contacts.some(
        (c) => (c.email ?? "").trim() && !EMAIL_RE.test((c.email ?? "").trim()),
      );
      if (partialEmail) {
        const msg = "Fix invalid email(s) or clear those rows — or leave contacts empty and add them later.";
        setStepError(msg);
        showToast({ type: "error", text: msg }, 7000);
        return;
      }
      if (contactsPortalIncomplete(contacts)) {
        const msg = "Turn off portal access or set a password for that contact.";
        setStepError(msg);
        showToast({ type: "error", text: msg }, 7000);
        return;
      }
      setStep(3);
      return;
    }
  };

  const isBasEnabled = form.watch("basEnabled") as boolean;
  const isPayrollEnabled = form.watch("payrollEnabled") as boolean;
  const isWorkcoverEnabled = form.watch("workcoverEnabled") as boolean;
  const watchedEntityType = form.watch("entityType");

  useEffect(() => {
    if (watchedEntityType === "Individual" && contacts.length > 1) {
      setContacts((arr) => [arr[0]!]);
    }
  }, [watchedEntityType, contacts.length]);
  const [showTfn, setShowTfn] = useState(false);
  const [showAusKey, setShowAusKey] = useState(false);
  const [isLookupPending, setIsLookupPending] = useState(false);

  const handleAbnLookup = async () => {
    const abnVal = form.getValues("abn");
    if (!abnVal) {
      showToast({ type: "error", text: "Please enter an ABN to look up." }, 3000);
      return;
    }
    const cleanAbn = abnVal.replace(/\D/g, "");
    if (cleanAbn.length !== 11) {
      showToast({ type: "error", text: "ABN must be 11 digits." }, 3000);
      return;
    }
    setIsLookupPending(true);
    try {
      const raw = await apiGet<unknown>(`/api/crm-v2/abn-lookup/${cleanAbn}`);
      const data = extractAbnLookupResponse(raw);
      if (data) {
        applyAbnLookupFields(form, data, { abnDigits: cleanAbn });
        const addrs = data.physicalAddresses;
        if (Array.isArray(addrs) && addrs.length > 1) {
          showToast(
            {
              type: "success",
              text: `ABR lists ${addrs.length} business locations — filled the current address. You can edit below.`,
            },
            4500,
          );
        } else {
          showToast({ type: "success", text: "ABN lookup successful — fields auto-filled." }, 3000);
        }
      }
    } catch (err) {
      showToast({ type: "error", text: apiErrorMessage(err) || "ABN lookup failed." }, 4000);
    } finally {
      setIsLookupPending(false);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteData.email || !EMAIL_RE.test(inviteData.email)) {
      showToast({ type: "error", text: "Please enter a valid email address." });
      return;
    }
    setIsSubmittingInvite(true);
    try {
      // 1. Create standalone contact first
      await createStandaloneContact.mutateAsync({
        firstName: inviteData.firstName || "-",
        lastName: inviteData.lastName || "-",
        email: inviteData.email,
        role: inviteData.role,
        hasPortalAccess: true,
      });
      // 2. Send portal invite
      await sendPortalInvite.mutateAsync(inviteData.email);

      showToast({ type: "success", text: "Invitation sent successfully!" });
      props.onCreated?.({ keepOpen: false });
    } catch (err) {
      showToast({ type: "error", text: apiErrorMessage(err) || "Failed to send invitation." });
    } finally {
      setIsSubmittingInvite(false);
    }
  };

  if (wizardMode === "select") {
    return (
      <div className="grid gap-4 py-6 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setWizardMode("entityInvite")}
          className="group relative flex flex-col items-start gap-4 rounded-2xl border border-border/60 bg-gradient-to-br from-sky-500/[0.03] to-transparent p-6 text-left transition-all hover:border-sky-500/50 hover:bg-sky-500/[0.06] hover:shadow-xl hover:shadow-sky-500/10 dark:border-white/10 dark:from-sky-500/10 dark:hover:border-sky-500/40"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600 transition-transform group-hover:scale-110 dark:bg-sky-500/20 dark:text-sky-400">
            <FileText className="size-6" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">Invite to complete entity</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Email a secure link — the client fills out the entity form themselves.
            </p>
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm font-medium text-sky-600 dark:text-sky-400">
            Send link <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setWizardMode("invite")}
          className="group relative flex flex-col items-start gap-4 rounded-2xl border border-border/60 bg-gradient-to-br from-indigo-500/[0.03] to-transparent p-6 text-left transition-all hover:border-indigo-500/50 hover:bg-indigo-500/[0.06] hover:shadow-xl hover:shadow-indigo-500/10 dark:border-white/10 dark:from-indigo-500/10 dark:hover:border-indigo-500/40"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 transition-transform group-hover:scale-110 dark:bg-indigo-500/20 dark:text-indigo-400">
            <Mail className="size-6" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">Invite to Portal</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Create a portal user and send them a login invitation. (This does not create an entity.)
            </p>
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm font-medium text-indigo-600 dark:text-indigo-400">
            Get started <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setWizardMode("manual")}
          className="group relative flex flex-col items-start gap-4 rounded-2xl border border-border/60 bg-gradient-to-br from-violet-500/[0.03] to-transparent p-6 text-left transition-all hover:border-violet-500/50 hover:bg-violet-500/[0.06] hover:shadow-xl hover:shadow-violet-500/10 dark:border-white/10 dark:from-violet-500/10 dark:hover:border-violet-500/40"
        >
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-500/10 text-violet-600 transition-transform group-hover:scale-110 dark:bg-violet-500/20 dark:text-violet-400">
            <UserPlus className="size-6" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-foreground">Manual Setup</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Enter all entity and contact details yourself for full control from the start.
            </p>
          </div>
          <div className="mt-4 flex items-center gap-2 text-sm font-medium text-violet-600 dark:text-violet-400">
            Open wizard <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
          </div>
        </button>
      </div>
    );
  }

  if (wizardMode === "entityInvite") {
    const clientRecordId = props.linkToClientRecordId ?? selectedClientRecordId ?? undefined;
    const seedParentEntityId = props.seedParentEntityId ?? undefined;
    return (
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const email = entityInviteEmail.trim();
          if (!EMAIL_RE.test(email)) {
            showToast({ type: "error", text: "Please enter a valid email address." });
            return;
          }
          setIsSubmittingEntityInvite(true);
          try {
            await sendEntityInvite({ email, clientRecordId: clientRecordId ?? undefined, seedParentEntityId: seedParentEntityId ?? undefined });
            showToast({ type: "success", text: "Entity invite sent successfully!" });
            setEntityInviteEmail("");
            props.onCreated?.({ keepOpen: false });
          } catch (err) {
            showToast({ type: "error", text: apiErrorMessage(err) || "Failed to send invite." }, 8000);
          } finally {
            setIsSubmittingEntityInvite(false);
          }
        }}
        className="space-y-6 py-4"
      >
        <div className="rounded-2xl border border-border/60 bg-muted/20 p-4">
          <p className="text-sm font-semibold text-foreground">Invite to complete entity</p>
          <p className="mt-1 text-xs text-muted-foreground">
            This sends a public link to the entity form. When they submit, the entity is created in your workspace.
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Invitee Email</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              required
              type="email"
              placeholder="client@example.com"
              value={entityInviteEmail}
              onChange={(e) => setEntityInviteEmail(e.target.value)}
              className="h-11 rounded-xl border-border/60 pl-10 focus:ring-sky-500/20"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border/60 bg-background p-3 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Linking</span>
            <div className="mt-1">
              Client record: <span className="font-medium text-foreground">{clientRecordId ? "Will be linked" : "Not linked"}</span>
            </div>
          </div>
          <div className="rounded-xl border border-border/60 bg-background p-3 text-xs text-muted-foreground">
            <span className="font-semibold text-foreground">Parent</span>
            <div className="mt-1">
              Seed parent entity: <span className="font-medium text-foreground">{seedParentEntityId ? "Prefilled" : "None"}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-border/60 pt-6">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setWizardMode("select")}
            className="gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Back
          </Button>
          <Button
            type="submit"
            disabled={isSubmittingEntityInvite}
            className="h-11 gap-2 rounded-xl bg-sky-600 px-8 font-semibold text-white shadow-lg shadow-sky-500/25 hover:bg-sky-700 disabled:opacity-70"
          >
            {isSubmittingEntityInvite ? <RefreshCw className="size-4 animate-spin" /> : <Mail className="size-4" />}
            Send entity link
          </Button>
        </div>
      </form>
    );
  }

  if (wizardMode === "invite") {
    return (
      <form onSubmit={handleInviteSubmit} className="space-y-6 py-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">First Name</label>
            <Input
              required
              placeholder="e.g. John"
              value={inviteData.firstName}
              onChange={(e) => setInviteData({ ...inviteData, firstName: e.target.value })}
              className="h-11 rounded-xl border-border/60 focus:ring-indigo-500/20"
            />
          </div>
          <div className="space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Last Name</label>
            <Input
              required
              placeholder="e.g. Smith"
              value={inviteData.lastName}
              onChange={(e) => setInviteData({ ...inviteData, lastName: e.target.value })}
              className="h-11 rounded-xl border-border/60 focus:ring-indigo-500/20"
            />
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Email Address</label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              required
              type="email"
              placeholder="client@example.com"
              value={inviteData.email}
              onChange={(e) => setInviteData({ ...inviteData, email: e.target.value })}
              className="h-11 rounded-xl border-border/60 pl-10 focus:ring-indigo-500/20"
            />
          </div>
        </div>
        <div className="space-y-2">
          <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Role</label>
          <SelectField
            value={inviteData.role}
            onChange={(e) => setInviteData({ ...inviteData, role: e.target.value as any })}
            className="h-11 rounded-xl border-border/60 focus:ring-indigo-500/20"
          >
            <option value="Director">Director</option>
            <option value="Shareholder">Shareholder</option>
            <option value="Employee">Employee</option>
            <option value="Accountant">Accountant</option>
            <option value="Other">Other</option>
          </SelectField>
        </div>

        <div className="flex items-center justify-between border-t border-border/60 pt-6">
          <Button
            type="button"
            variant="ghost"
            onClick={() => setWizardMode("select")}
            className="gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Back
          </Button>
          <Button
            type="submit"
            disabled={isSubmittingInvite}
            className="h-11 gap-2 rounded-xl bg-indigo-600 px-8 font-semibold text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700 disabled:opacity-70"
          >
            {isSubmittingInvite ? (
              <RefreshCw className="size-4 animate-spin" />
            ) : (
              <Mail className="size-4" />
            )}
            Send Portal Invite
          </Button>
        </div>
      </form>
    );
  }


  return (
    <div className="w-full min-w-0">
      <form
        onSubmit={submit}
        className={cn(
          "space-y-4 [&_input]:h-10 [&_input]:rounded-lg [&_input]:text-[13px] [&_input]:shadow-sm [&_select]:h-10 [&_select]:rounded-lg [&_label]:text-[11px] [&_label]:font-medium [&_label]:text-muted-foreground",
          "[&_input]:border-border [&_input]:text-foreground [&_select]:border-border [&_select]:text-foreground [&_textarea]:border-border",
        )}
      >
        <div className="relative mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-foreground">
                {isPublicInvite ? "Confirm your entity" : "Add New Entity"}
              </h2>
              <p className="text-xs text-muted-foreground">Step {step} of 3 · {step === 1 ? "Core Details" : step === 2 ? "Key Contacts" : "Ownership"}</p>
            </div>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3].map((s) => (
                <div
                  key={s}
                  className={cn(
                    "h-1.5 w-8 rounded-full transition-all duration-500",
                    step === s
                      ? "w-12 bg-indigo-600"
                      : step > s
                        ? "bg-emerald-500"
                        : "bg-muted text-muted-foreground"
                  )}
                />
              ))}
            </div>
          </div>

          {!isPublicInvite ? (
            <button
              type="button"
              onClick={() => setWizardMode("select")}
              className="absolute -top-12 right-0 text-[11px] font-bold uppercase tracking-widest text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
            >
              Change Method
            </button>
          ) : null}
        </div>

        {step === 1 && (
          <div className="space-y-6">
            {!isPublicInvite ? (
              <div className="relative overflow-hidden rounded-2xl border border-indigo-200/60 bg-card/50 p-1 shadow-sm backdrop-blur-xl dark:border-indigo-500/20 dark:bg-neutral-900/40">
                <div className="flex items-center justify-between gap-3 p-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                      <Plus className="size-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold tracking-tight">Entity Group</h3>
                      <p className="text-[11px] text-muted-foreground">Setup multiple entities at once</p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    className="h-8 gap-1.5 rounded-lg bg-indigo-600 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 hover:bg-indigo-700"
                    onClick={addEntitySlot}
                  >
                    <Plus className="size-3.5" />
                    Add Entity
                  </Button>
                </div>

                <div className="flex flex-wrap gap-2 p-2">
                  {entitySlots.map((slot, i) => {
                    const isActive = i === activeSlot;
                    const activeName = isActive ? watchedEntity?.entityName : undefined;
                    const label = (activeName ?? slot.entityName)?.trim() || `Entity ${i + 1}`;
                    return (
                      <div
                        key={slotKeys[i] ?? i}
                        className={cn(
                          "group relative flex items-center gap-2 rounded-xl border px-3 py-2 transition-all duration-300",
                          isActive
                            ? "border-indigo-500/50 bg-indigo-500/10 ring-4 ring-indigo-500/5 dark:border-indigo-500/40"
                            : "border-border/40 bg-background/50 hover:border-indigo-500/30 hover:bg-muted/50 dark:border-white/10 dark:bg-neutral-950/50"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => goToSlot(i)}
                          className="flex items-center gap-2 text-left"
                        >
                          <Building2 className={cn("size-4", isActive ? "text-indigo-600" : "text-muted-foreground")} />
                          <div className="flex flex-col">
                            <span className={cn("text-xs font-bold truncate max-w-[120px]", isActive ? "text-indigo-900 dark:text-indigo-100" : "text-muted-foreground")}>
                              {label}
                            </span>
                            {primarySlotIndex === i && (
                              <span className="text-[9px] font-bold uppercase tracking-wider text-indigo-600">Primary</span>
                            )}
                          </div>
                        </button>
                        {entitySlots.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeSlotAt(i)}
                            className="ml-1 rounded-md p-1 opacity-0 group-hover:opacity-100 hover:bg-red-500/10 hover:text-red-600 transition-all"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 border-t border-border/40 bg-muted/30 p-2 px-3 dark:border-white/5 dark:bg-white/5">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1.5 text-[11px] font-bold text-indigo-600 hover:bg-indigo-500/10"
                    onClick={() => {
                      setPrimarySlotIndex(activeSlotRef.current);
                      showToast({ type: "success", text: "Marked as primary entity for this setup." });
                    }}
                  >
                    <Star className="size-3" /> Set as Primary
                  </Button>
                  <div className="h-4 w-px bg-border/40" />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 gap-1.5 text-[11px] font-bold text-muted-foreground hover:bg-muted"
                    onClick={duplicateActiveSlot}
                  >
                    <Copy className="size-3" /> Duplicate Active
                  </Button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-indigo-200/40 bg-indigo-50/50 px-4 py-3 text-sm text-foreground dark:border-indigo-500/20 dark:bg-indigo-500/10">
                <p className="font-semibold">Your organisation</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                  Enter the legal entity you’re confirming. Optional sections stay collapsed — add detail only if you have it.
                </p>
              </div>
            )}

            {!isPublicInvite ? (
              /* ABN Quick Start — internal CRM only; public invitees enter ABN under Business numbers if needed */
              <div className="group relative overflow-hidden rounded-2xl border border-indigo-200/60 bg-gradient-to-r from-indigo-500/10 via-transparent to-violet-500/5 p-5 shadow-sm dark:border-indigo-500/20">
                <div className="pointer-events-none absolute right-0 top-0 -mr-6 -mt-6 size-24 rounded-full bg-indigo-500/10 blur-2xl transition-all group-hover:bg-indigo-500/20" />

                <div className="relative flex items-center gap-3 mb-4">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-lg shadow-indigo-500/20">
                    <Search className="size-4" />
                  </div>
                  <h3 className="text-sm font-bold tracking-tight">Smart ABN Lookup *</h3>
                </div>

                <div className="relative flex items-center gap-2">
                  <Input
                    name="abn"
                    inputMode="numeric"
                    placeholder="Enter 11-digit ABN..."
                    value={typeof watchedEntity?.abn === "string" ? watchedEntity.abn : ""}
                    onChange={(e) =>
                      form.setValue("abn", e.target.value, { shouldDirty: true, shouldValidate: true })
                    }
                    onBlur={() => void form.trigger("abn")}
                    aria-invalid={!!form.formState.errors.abn}
                    className="h-12 rounded-xl border-border/60 bg-background/50 pl-4 pr-32 text-sm shadow-inner backdrop-blur-sm focus:ring-indigo-500/20 dark:bg-neutral-950/50"
                  />
                  <Button
                    type="button"
                    size="sm"
                    className="absolute right-1.5 h-9 gap-1.5 rounded-lg bg-indigo-600 px-4 text-xs font-bold text-white shadow-md shadow-indigo-500/25 transition-transform hover:bg-indigo-700 active:scale-95"
                    onClick={handleAbnLookup}
                    disabled={isLookupPending}
                  >
                    {isLookupPending ? (
                      <RefreshCw className="size-4 animate-spin" />
                    ) : (
                      <>Auto-fill Details</>
                    )}
                  </Button>
                </div>
                <p className="mt-2.5 text-[11px] leading-relaxed text-muted-foreground/80">
                  Instantly fetch entity name, type, and GST status from the Australian Business Register.
                </p>
              </div>
            ) : null}

            {/* Form Content — public invite: two columns on large screens for a wider layout */}
            <div
              className={cn(
                "grid w-full min-w-0 gap-6",
                isPublicInvite && "lg:grid-cols-2 lg:items-start lg:gap-8",
              )}
            >
              <Card className="overflow-hidden rounded-2xl border border-border bg-card/50 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/50">
                <CardHeader className="bg-muted/30 px-5 py-4 dark:bg-white/5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600">
                      <Building2 className="size-4" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-bold">Identity & Type</CardTitle>
                      <p className="text-[11px] text-muted-foreground">Legal identity and registration details</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent
                  className={cn("grid gap-4 p-5", isPublicInvite ? "grid-cols-1" : "md:grid-cols-2")}
                >
                  {!isPublicInvite ? (
                    <div className="col-span-full mb-4 rounded-xl border border-indigo-500/10 bg-indigo-500/5 p-4 dark:border-indigo-500/20 dark:bg-indigo-500/10">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        Client Group / Household
                      </label>
                      <p className="mb-3 text-[11px] text-muted-foreground">
                        Link this entity to a group record for consolidated reporting.
                      </p>
                      <CrmSearchableSelect
                        options={clientGroupSearchOptions}
                        value={selectedClientRecordId ?? ""}
                        onValueChange={(v) => setSelectedClientRecordId(v || null)}
                        placeholder="(Standalone — no group)"
                        searchPlaceholder="Search client groups…"
                        disabled={!!props.linkToClientRecordId}
                        triggerClassName="h-10 w-full rounded-lg border border-border/60 bg-background dark:border-white/10 dark:bg-card"
                      />
                      {props.linkToClientRecordId && (
                        <p className="mt-1.5 text-[10px] italic text-muted-foreground">
                          Adding directly to group: {clientRecordOptions.find(o => o.id === props.linkToClientRecordId)?.clientName || "Locked"}
                        </p>
                      )}
                      {!props.linkToClientRecordId && !selectedClientRecordId ? (
                        <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-lg border border-border/60 bg-background/80 p-3 dark:bg-neutral-950/60">
                          <input
                            type="checkbox"
                            className="mt-1 size-4 rounded border-border text-indigo-600 focus:ring-indigo-500"
                            checked={alsoCreateClientGroup}
                            onChange={(e) => setAlsoCreateClientGroup(e.target.checked)}
                          />
                          <span className="text-[12px] leading-snug text-foreground">
                            <span className="font-semibold">Enable Workspace</span>
                            <span className="block text-[11px] text-muted-foreground mt-0.5">
                              Creates a dedicated workspace named after the <strong className="text-foreground">primary</strong> entity. This gives the client access to their own portal workspace instead of just a worksheet.
                            </span>
                          </span>
                        </label>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Legal Name *</label>
                    <Input placeholder="e.g. Acme Corp Pty Ltd" {...form.register("entityName")} className="h-11 rounded-xl" />
                    {form.formState.errors.entityName && <p className="text-[10px] text-red-500 font-medium">{form.formState.errors.entityName.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Trading Name (Optional)</label>
                    <Input placeholder="e.g. Acme Solutions" {...form.register("tradingName")} className="h-11 rounded-xl" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Entity Type</label>
                    <SelectField {...form.register("entityType")} className="h-11 rounded-xl">
                      <option value="Company">Company (Ltd / Pty Ltd)</option>
                      <option value="Individual">Individual</option>
                      <option value="SoleTrader">Sole Trader</option>
                      <option value="Partnership">Partnership</option>
                      <option value="Trust">Trust</option>
                      <option value="SuperannuationFund">SMSF</option>
                      <option value="Association">Association</option>
                      <option value="GovernmentEntity">Government</option>
                      <option value="JointVenture">Joint Venture</option>
                    </SelectField>
                  </div>
                  {/* Dynamic fields based on entity type */}
                  {watchedEntityType === "Company" && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Structure</label>
                      <SelectField {...form.register("companyCategory")} className="h-11 rounded-xl">
                        <option value="Pty Ltd">Pty Ltd</option>
                        <option value="Ltd">Ltd</option>
                        <option value="NFP">Non-Profit</option>
                        <option value="Foreign">Foreign</option>
                        <option value="Strata">Strata</option>
                      </SelectField>
                    </div>
                  )}
                  {watchedEntityType === "Individual" && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Residency</label>
                      <SelectField {...form.register("entitySubType")} className="h-11 rounded-xl">
                        <option value="RESIDENT_INDIVIDUAL">Resident</option>
                        <option value="NON_RESIDENT_INDIVIDUAL">Non-Resident</option>
                      </SelectField>
                    </div>
                  )}
                  {watchedEntityType === "Partnership" && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Partnership Type</label>
                      <SelectField {...form.register("entitySubType")} className="h-11 rounded-xl">
                        <option value="GENERAL_PARTNERSHIP">General</option>
                        <option value="LIMITED_PARTNERSHIP">Limited</option>
                      </SelectField>
                    </div>
                  )}
                  {watchedEntityType === "Trust" && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Trust Type</label>
                      <SelectField {...form.register("trustSubType")} className="h-11 rounded-xl">
                        <option value="">Select sub-type</option>
                        <option value="FAMILY_TRUST">Family Trust</option>
                        <option value="UNIT_TRUST">Unit Trust</option>
                        <option value="DISCRETIONARY_TRUST">Discretionary</option>
                        <option value="HYBRID_TRUST">Hybrid</option>
                        <option value="BARE_TRUST">Bare Trust</option>
                      </SelectField>
                    </div>
                  )}
                  {watchedEntityType === "SuperannuationFund" && (
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Fund Type</label>
                      <SelectField {...form.register("entitySubType")} className="h-11 rounded-xl">
                        <option value="SMSF">SMSF</option>
                        <option value="SMALL_APRA_FUND">Small APRA</option>
                      </SelectField>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="overflow-hidden rounded-2xl border border-border bg-card/50 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/50">
                <CardHeader className="bg-muted/30 px-5 py-4 dark:bg-white/5">
                  <div className="flex items-center gap-3">
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600">
                      <Mail className="size-4" />
                    </div>
                    <div>
                      <CardTitle className="text-sm font-bold">Contact & Core</CardTitle>
                      <p className="text-[11px] text-muted-foreground">Primary contact and basic settings</p>
                    </div>
                  </div>
                </CardHeader>
                <CardContent
                  className={cn("grid gap-4 p-5", isPublicInvite ? "grid-cols-1" : "md:grid-cols-2")}
                >
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Email Address</label>
                    <Input placeholder="entity@example.com" type="email" {...form.register("email")} className="h-11 rounded-xl" />
                    {form.formState.errors.email && <p className="text-[10px] text-red-500 font-medium">{form.formState.errors.email.message}</p>}
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Phone Number</label>
                    <Input placeholder="+61..." {...form.register("phone")} className="h-11 rounded-xl" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Currency</label>
                    <Input placeholder="AUD" {...form.register("currency")} className="h-11 rounded-xl" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Lifecycle Status</label>
                    <SelectField {...form.register("status")} className="h-11 rounded-xl">
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                    </SelectField>
                  </div>
                </CardContent>
              </Card>
            </div>


            <div className={cn("pt-4", isPublicInvite ? "grid gap-4 sm:grid-cols-2" : "space-y-4")}>

              <details className={cn(
                "group rounded-xl border shadow-sm open:ring-1 open:ring-indigo-500/15",
                isPublicInvite
                  ? "border-border bg-card dark:border-white/10 dark:bg-neutral-950"
                  : "border-border/60 bg-card dark:border-white/10 dark:bg-neutral-950",
              )}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-2">
                    <FileText className="size-4 text-indigo-600" />
                    Business numbers
                    <span className="text-[10px] font-normal text-muted-foreground">
                      {isPublicInvite ? "(ABN, ACN, TFN…)" : "(ACN / TFN — ABN above)"}
                    </span>
                  </span>
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                </summary>
                <div className="border-t border-border/50 px-4 pb-4 pt-1">

                  <div className="grid gap-3 md:grid-cols-2 pt-2">

                    {/* ABN - Australian Business Number */}
                    <div className={cn("flex flex-col gap-1.5", isPublicInvite && "md:col-span-2")}>
                      <label htmlFor="abn" className="text-xs font-medium text-muted-foreground">ABN</label>
                      <div className="flex items-center gap-2 w-full">
                        <Input
                          id="abn"
                          name="abn"
                          inputMode="numeric"
                          maxLength={11} // ABN is strictly 11 digits
                          placeholder={isPublicInvite ? "e.g., 12 345 678 901" : "ABN (already entered above)"}
                          value={typeof watchedEntity?.abn === "string" ? watchedEntity.abn : ""}
                          onChange={(e) =>
                            form.setValue("abn", e.target.value, { shouldDirty: true, shouldValidate: true })
                          }
                          onBlur={() => void form.trigger("abn")}
                          aria-invalid={!!form.formState.errors.abn}
                          className="min-w-0 flex-1"
                        />
                        {!isPublicInvite ? (
                          <Button type="button" variant="outline" size="sm" onClick={handleAbnLookup} disabled={isLookupPending}>
                            {isLookupPending ? <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Search className="size-4" />}
                          </Button>
                        ) : null}
                      </div>
                      {form.formState.errors.abn && (
                        <span className="text-xs text-destructive">{form.formState.errors.abn.message}</span>
                      )}
                    </div>

                    {/* ACN - Australian Company Number */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="acn" className="text-xs font-medium text-muted-foreground">ACN</label>
                      <Input
                        id="acn"
                        inputMode="numeric"
                        maxLength={9}
                        placeholder="e.g., 123 456 789"
                        {...form.register("acn")}
                      />
                      {form.formState.errors.acn && (
                        <span className="text-xs text-destructive">{form.formState.errors.acn.message}</span>
                      )}
                    </div>

                    {/* TFN - Tax File Number */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="tfn" className="text-xs font-medium text-muted-foreground">
                        TFN <span className="text-amber-600 font-normal">(protected)</span>
                      </label>
                      <div className="relative">
                        <Input
                          id="tfn"
                          inputMode="numeric"
                          maxLength={9} // TFN is usually 9 digits in Australia
                          type={showTfn ? "text" : "password"}
                          placeholder="e.g., 123456789"
                          className="pr-10"
                          {...form.register("tfn")}
                        />
                        <button
                          type="button"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          onClick={() => setShowTfn((v) => !v)}
                        >
                          {showTfn ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      </div>
                      {form.formState.errors.tfn && (
                        <span className="text-xs text-destructive">{form.formState.errors.tfn.message}</span>
                      )}
                    </div>

                    {/* AUSkey */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="ausKey" className="text-xs font-medium text-muted-foreground">
                        AUSkey <span className="text-amber-600 font-normal">(protected)</span>
                      </label>
                      <div className="relative">
                        <Input
                          id="ausKey"
                          type={showAusKey ? "text" : "password"}
                          placeholder="Enter AUSkey details"
                          className="pr-10"
                          {...form.register("ausKey")}
                        />
                        <button
                          type="button"
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          onClick={() => setShowAusKey((v) => !v)}
                        >
                          {showAusKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                        </button>
                      </div>
                      {form.formState.errors.ausKey && (
                        <span className="text-xs text-destructive">{form.formState.errors.ausKey.message}</span>
                      )}
                    </div>

                    {/* PAYG */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="payg" className="text-xs font-medium text-muted-foreground">PAYG</label>
                      <Input id="payg" inputMode="numeric" placeholder="e.g., 12345678" {...form.register("payg")} />
                      {form.formState.errors.payg && (
                        <span className="text-xs text-destructive">{form.formState.errors.payg.message}</span>
                      )}
                    </div>

                    {/* Incorporation Date */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="incorporationDate" className="text-xs font-medium text-muted-foreground">Incorporation Date</label>
                      <Input id="incorporationDate" type="date" {...form.register("incorporationDate")} />
                      {form.formState.errors.incorporationDate && (
                        <span className="text-xs text-destructive">{form.formState.errors.incorporationDate.message}</span>
                      )}
                    </div>

                    {/* Parent Entity Block */}
                    {!isPublicInvite ? (
                      <div className="md:col-span-2 flex flex-col gap-1.5">
                        <label htmlFor="parentEntitySelect" className="text-xs font-medium text-muted-foreground">Parent Entity</label>
                        <CrmSearchableSelect
                          // id="parentEntitySelect"
                          options={parentEntitySearchOptions}
                          value={typeof watchedEntity?.parentEntityId === "string" ? watchedEntity.parentEntityId : ""}
                          onValueChange={(v) =>
                            form.setValue("parentEntityId", v, { shouldDirty: true, shouldValidate: true })
                          }
                          placeholder="Top-level entity (no parent)"
                          searchPlaceholder="Search entities…"
                          triggerClassName="h-10 rounded-xl"
                        />
                        <p className="mt-0.5 text-xs text-muted-foreground leading-relaxed">
                          Your workspace is one account; existing rows are other CRM entities. Stack groups using parent — use “Under
                          primary” to attach this tab under the starred primary when saving several entities at once.
                        </p>
                        {form.formState.errors.parentEntityId && (
                          <span className="text-xs text-destructive">{form.formState.errors.parentEntityId.message}</span>
                        )}
                      </div>
                    ) : null}
                  </div>
                </div>
              </details>

              {!isPublicInvite ? (
                <details className="group rounded-xl border border-border/60 bg-card shadow-sm open:ring-1 open:ring-indigo-500/15 dark:border-white/10 dark:bg-neutral-950">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                    <span className="flex items-center gap-2">
                      <StickyNote className="size-4 text-indigo-600" />
                      Notes &amp; billing
                      <span className="text-[10px] font-normal text-muted-foreground">(optional)</span>
                    </span>
                    <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <div className="border-t border-border/50 px-4 pb-4">
                    <div className="grid gap-3 pt-3 md:grid-cols-2">
                      <div className="md:col-span-2">
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">Internal notes</label>
                        <textarea
                          className="w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-[13px] placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-white/10 dark:bg-neutral-950"
                          rows={3}
                          placeholder="Internal notes…"
                          {...form.register("notes")}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">Hourly rate</label>
                        <Input
                          inputMode="decimal"
                          placeholder="e.g. 185"
                          {...form.register("hourlyRate")}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">Client alert</label>
                        <Input placeholder="Reminder for your team" {...form.register("clientAlert")} />
                      </div>
                    </div>
                  </div>
                </details>
              ) : null}

              <details className={cn(
                "group rounded-xl border shadow-sm open:ring-1 open:ring-indigo-500/15",
                isPublicInvite
                  ? "border-border bg-card dark:border-white/10 dark:bg-neutral-950"
                  : "border-border/60 bg-card dark:border-white/10 dark:bg-neutral-950",
              )}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                  <span className="flex items-center gap-2">
                    <MapPin className="size-4 text-indigo-600" />
                    Address &amp; financial year
                    <span className="text-[10px] font-normal text-muted-foreground">(optional)</span>
                  </span>
                  <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                </summary>

                <div className="border-t border-border/50 px-4 pb-4">
                  <div className="grid gap-3 pt-3 md:grid-cols-2">

                    {/* Street */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="street" className="text-xs font-medium text-muted-foreground uppercase">Street</label>
                      <Input id="street" placeholder="e.g., 123 George St" {...form.register("street")} />
                      {form.formState.errors.street && (
                        <span className="text-xs text-destructive">{form.formState.errors.street.message}</span>
                      )}
                    </div>

                    {/* Suburb */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="suburb" className="text-xs font-medium text-muted-foreground uppercase">Suburb</label>
                      <Input id="suburb" placeholder="e.g., Sydney" {...form.register("suburb")} />
                      {form.formState.errors.suburb && (
                        <span className="text-xs text-destructive">{form.formState.errors.suburb.message}</span>
                      )}
                    </div>

                    {/* State */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="state" className="text-xs font-medium text-muted-foreground uppercase">State</label>
                      <Input id="state" placeholder="e.g., NSW" {...form.register("state")} />
                      {form.formState.errors.state && (
                        <span className="text-xs text-destructive">{form.formState.errors.state.message}</span>
                      )}
                    </div>

                    {/* Postcode */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="postcode" className="text-xs font-medium text-muted-foreground uppercase">Postcode</label>
                      <Input
                        id="postcode"
                        inputMode="numeric"
                        maxLength={4}
                        placeholder="e.g., 2000"
                        {...form.register("postcode")}
                      />
                      {form.formState.errors.postcode && (
                        <span className="text-xs text-destructive">{form.formState.errors.postcode.message}</span>
                      )}
                    </div>

                    {/* Country */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="country" className="text-xs font-medium text-muted-foreground uppercase">Country</label>
                      <Input id="country" placeholder="e.g., Australia" {...form.register("country")} />
                      {form.formState.errors.country && (
                        <span className="text-xs text-destructive">{form.formState.errors.country.message}</span>
                      )}
                    </div>

                    {/* Financial Year Start */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="financialYearStart" className="text-xs font-medium text-muted-foreground uppercase">Financial Year Start</label>
                      <Input id="financialYearStart" type="date" {...form.register("financialYearStart")} />
                      {form.formState.errors.financialYearStart && (
                        <span className="text-xs text-destructive">{form.formState.errors.financialYearStart.message}</span>
                      )}
                    </div>

                    {/* Financial Year End */}
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="financialYearEnd" className="text-xs font-medium text-muted-foreground uppercase">Financial Year End</label>
                      <Input
                        id="financialYearEnd"
                        type="date"
                        min={watchedEntity?.financialYearStart ? new Date(new Date(watchedEntity.financialYearStart).getTime() + 86400000).toISOString().split('T')[0] : undefined}
                        {...form.register("financialYearEnd")}
                      />
                      {form.formState.errors.financialYearEnd && (
                        <span className="text-xs text-destructive">{form.formState.errors.financialYearEnd.message}</span>
                      )}
                    </div>

                    {/* Financial Year Type */}
                    <div className="flex flex-col gap-1.5 md:col-span-2">
                      <label htmlFor="financialYearType" className="text-xs font-medium text-muted-foreground uppercase">Financial Year Type</label>
                      <Input id="financialYearType" placeholder="e.g., Standard, Custom" {...form.register("financialYearType")} />
                      {form.formState.errors.financialYearType && (
                        <span className="text-xs text-destructive">{form.formState.errors.financialYearType.message}</span>
                      )}
                    </div>

                  </div>
                </div>
              </details>

              {!isPublicInvite ? (
                <>
                  <details className="group rounded-xl border border-border/60 bg-card shadow-sm open:ring-1 open:ring-indigo-500/15 dark:border-white/10 dark:bg-neutral-950">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                      <span className="flex items-center gap-2">
                        <Landmark className="size-4 text-indigo-600" />
                        Bank, BAS, payroll &amp; shares
                        <span className="text-[10px] font-normal text-muted-foreground">(optional)</span>
                      </span>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                    </summary>
                    <div className="border-t border-border/50 px-4 pb-4">
                      <div className="grid gap-4 pt-3 md:grid-cols-2">

                        {/* --- Bank Details with Proper Labels --- */}
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium ml-1 text-muted-foreground uppercase">Bank Name</label>
                          <Input placeholder="e.g. Commonwealth Bank" {...form.register("bankName")} />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium ml-1 text-muted-foreground uppercase">Account Name</label>
                          <Input placeholder="e.g. John Doe" {...form.register("accountName")} />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium ml-1 text-muted-foreground uppercase">BSB Number</label>
                          <Input inputMode="numeric" placeholder="000-000" {...form.register("bsb")} />
                        </div>

                        <div className="space-y-1">
                          <label className="text-[11px] font-medium ml-1 text-muted-foreground uppercase">Account Number</label>
                          <Input inputMode="numeric" placeholder="12345678" {...form.register("accountNumber")} />
                        </div>

                        <div className="md:col-span-2 space-y-4 border-t pt-4 mt-2">
                          <label className="text-sm flex items-center gap-2 font-bold cursor-pointer text-indigo-600 dark:text-indigo-400">
                            <input type="checkbox" {...form.register("basEnabled")} className="rounded border-gray-300 size-4" />
                            Enable BAS & ASIC Compliance
                          </label>

                          {!!isBasEnabled && (
                            <div className="grid gap-4 md:grid-cols-2 p-4 rounded-2xl bg-muted/30 dark:bg-white/5 border border-border/40 dark:border-white/10 animate-in fade-in zoom-in-95 duration-200">
                              <div className="space-y-1">
                                <label className="text-[11px] font-medium ml-1 text-muted-foreground uppercase">BAS Frequency</label>
                                <SelectField {...form.register("basFrequency")}>
                                  <option value="">Select Frequency</option>
                                  <option value="Monthly">Monthly</option>
                                  <option value="Quarterly">Quarterly</option>
                                  <option value="Yearly">Yearly</option>
                                </SelectField>
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-medium ml-1 text-muted-foreground uppercase">BAS Registration Date</label>
                                <Input type="date" {...form.register("basRegistrationDate")} />
                                {form.formState.errors.basRegistrationDate && (
                                  <p className="text-[10px] text-red-500 mt-1 ml-1 font-medium">Please select a valid registration date.</p>
                                )}
                              </div>

                              <div className="space-y-1">
                                <label className="text-[11px] font-medium ml-1 text-muted-foreground uppercase">ASIC Next Renewal Date</label>
                                <Input type="date" {...form.register("asicNextRenewalDate")} />
                                {form.formState.errors.asicNextRenewalDate && (
                                  <p className="text-[10px] text-red-500 mt-1 ml-1 font-medium">Renewal date is required for compliance.</p>
                                )}
                              </div>

                              {/* Baqi ASIC dates bhi isi label structure mein add karein */}
                            </div>
                          )}
                        </div>

                        <div className="md:col-span-2 space-y-3">
                          <label className="text-sm flex items-center gap-2 font-bold cursor-pointer text-indigo-600 dark:text-indigo-400">
                            <input type="checkbox" {...form.register("payrollEnabled")} className="rounded border-gray-300 size-4" />
                            Payroll Details
                          </label>

                          {!!isPayrollEnabled && (
                            <div className="grid gap-3 md:grid-cols-2 p-4 rounded-2xl bg-muted/30 dark:bg-white/5 border border-border/40 dark:border-white/10 animate-in fade-in slide-in-from-top-1">
                              <div className="space-y-1">
                                <label className="text-[11px] font-medium ml-1 text-muted-foreground uppercase">Payroll State</label>
                                <Input placeholder="e.g. VIC, NSW" {...form.register("payrollState")} />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[11px] font-medium ml-1 text-muted-foreground uppercase">Payroll Number</label>
                                <Input placeholder="Enter payroll number" {...form.register("payrollNumber")} />
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="md:col-span-2 space-y-3">
                          <label className="text-sm flex items-center gap-2 font-bold cursor-pointer text-indigo-600 dark:text-indigo-400">
                            <input type="checkbox" {...form.register("workcoverEnabled")} className="rounded border-gray-300 size-4" />
                            WorkCover Details
                          </label>

                          {!!isWorkcoverEnabled && (
                            <div className="grid gap-3 md:grid-cols-2 p-4 rounded-2xl bg-muted/30 dark:bg-white/5 border border-border/40 dark:border-white/10 animate-in fade-in slide-in-from-top-1">
                              <div className="space-y-1">
                                <label className="text-[11px] font-medium ml-1 text-muted-foreground uppercase">WorkCover State</label>
                                <Input placeholder="e.g. QLD, WA" {...form.register("workcoverState")} />
                              </div>
                              <div className="space-y-1">
                                <label className="text-[11px] font-medium ml-1 text-muted-foreground uppercase">Policy Number</label>
                                <Input placeholder="Enter policy number" {...form.register("workcoverPolicyNumber")} />
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="md:col-span-2 space-y-3 border-t pt-4 mt-2">
                          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">Shareholding Structure</p>
                          <div className="grid gap-3 md:grid-cols-3">
                            <div className="space-y-1">
                              <label className="text-[11px] font-medium text-muted-foreground uppercase">Class</label>
                              <Input placeholder="Ordinary" {...form.register("shareClass")} />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-medium text-muted-foreground uppercase">Total Shares</label>
                              <Input type="number" placeholder="100" {...form.register("totalShares")} />
                            </div>
                            <div className="space-y-1">
                              <label className="text-[11px] font-medium text-muted-foreground uppercase">Paid Up ($)</label>
                              <Input type="number" placeholder="1.00" {...form.register("paidUpValue")} />
                            </div>
                          </div>
                        </div>

                      </div>
                    </div>
                  </details>

                  <details className="group rounded-xl border border-border/60 bg-card shadow-sm open:ring-1 open:ring-indigo-500/15 dark:border-white/10 dark:bg-neutral-950">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                      <span className="flex items-center gap-2">
                        <FileText className="size-4 text-indigo-600" />
                        Tax &amp; Regulatory
                        <span className="text-[10px] font-normal text-muted-foreground">(optional)</span>
                      </span>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                    </summary>
                    {/* <div className="border-t border-border/50 px-4 pb-4">
                      <div className="grid gap-3 pt-3 md:grid-cols-3">
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-muted-foreground uppercase flex items-center gap-2">
                            <input type="checkbox" {...form.register("gstRegistered")} /> GST Registered
                          </label>
                          <Input type="date" placeholder="GST Effective Date" {...form.register("gstEffectiveDate")} />
                          <Input placeholder="Accounting Method" {...form.register("gstAccountingMethod")} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-muted-foreground uppercase flex items-center gap-2">
                            <input type="checkbox" {...form.register("paygInstalmentRegistered")} /> PAYG Instalment
                          </label>
                          <Input type="date" placeholder="PAYGW Reg Date" {...form.register("paygWithholdingRegDate")} />
                          <Input placeholder="Instalment Amount" {...form.register("paygInstalmentAmount")} />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[11px] font-medium text-muted-foreground uppercase flex items-center gap-2">
                            <input type="checkbox" {...form.register("fbtRegistered")} /> FBT Registered
                          </label>
                          <Input placeholder="FBT Year End" {...form.register("fbtYearEnd")} />
                        </div>

                        <div className="md:col-span-3 grid gap-3 md:grid-cols-4 pt-2 border-t mt-2">
                          <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-2">
                            <input type="checkbox" {...form.register("fuelTaxCreditsRegistered")} /> Fuel Tax Credits
                          </label>
                          <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-2">
                            <input type="checkbox" {...form.register("exciseRegistered")} /> Excise Registered
                          </label>
                          <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-2">
                            <input type="checkbox" {...form.register("tparIndustry")} /> TPAR Industry
                          </label>
                          <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-2">
                            <input type="checkbox" {...form.register("div7aExposure")} /> Div7a Exposure
                          </label>
                        </div>
                      </div>
                    </div> */}
                    <div className="border-t border-border/50 px-4 pb-4">
                      <div className="grid gap-4 pt-3 md:grid-cols-3">

                        {/* GST Registration Block */}
                        <div className="flex flex-col gap-2 bg-muted/30 p-3 rounded-xl border border-border/40">
                          <label className="text-xs font-semibold text-foreground flex items-center gap-2.5 cursor-pointer pb-1">
                            <input
                              type="checkbox"
                              {...form.register("gstRegistered")}
                              className="size-4 rounded border-input text-primary focus:ring-ring"
                            />
                            <span>GST Registered</span>
                          </label>

                          <div className="flex flex-col gap-1.5 space-y-0.5">
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-medium text-muted-foreground pl-0.5">GST Effective Date</span>
                              <Input type="date" {...form.register("gstEffectiveDate")} className="h-9" />
                            </div>
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-medium text-muted-foreground pl-0.5">Accounting Method</span>
                              <Input placeholder="e.g., Cash or Accruals" {...form.register("gstAccountingMethod")} className="h-9" />
                            </div>
                          </div>
                        </div>

                        {/* PAYG Instalment Block */}
                        <div className="flex flex-col gap-2 bg-muted/30 p-3 rounded-xl border border-border/40">
                          <label className="text-xs font-semibold text-foreground flex items-center gap-2.5 cursor-pointer pb-1">
                            <input
                              type="checkbox"
                              {...form.register("paygInstalmentRegistered")}
                              className="size-4 rounded border-input text-primary focus:ring-ring"
                            />
                            <span>PAYG Instalment</span>
                          </label>

                          <div className="flex flex-col gap-1.5 space-y-0.5">
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-medium text-muted-foreground pl-0.5">PAYGW Reg Date</span>
                              <Input type="date" {...form.register("paygWithholdingRegDate")} className="h-9" />
                            </div>
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-medium text-muted-foreground pl-0.5">Instalment Amount</span>
                              <Input placeholder="e.g., 2500" inputMode="numeric" {...form.register("paygInstalmentAmount")} className="h-9" />
                            </div>
                          </div>
                        </div>

                        {/* FBT Registration Block */}
                        <div className="flex flex-col gap-2 bg-muted/30 p-3 rounded-xl border border-border/40">
                          <label className="text-xs font-semibold text-foreground flex items-center gap-2.5 cursor-pointer pb-1">
                            <input
                              type="checkbox"
                              {...form.register("fbtRegistered")}
                              className="size-4 rounded border-input text-primary focus:ring-ring"
                            />
                            <span>FBT Registered</span>
                          </label>

                          <div className="flex flex-col gap-1.5 space-y-0.5">
                            <div className="flex flex-col gap-1">
                              <span className="text-[10px] font-medium text-muted-foreground pl-0.5">FBT Year End</span>
                              <Input placeholder="e.g., 31 March" {...form.register("fbtYearEnd")} className="h-9" />
                            </div>
                          </div>
                        </div>

                        {/* Additional Registrations Grid */}
                        <div className="md:col-span-3 grid gap-3 sm:grid-cols-2 md:grid-cols-4 pt-3 border-t border-border/40 mt-1">

                          <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-border/50 bg-background hover:bg-muted/20 transition-colors cursor-pointer">
                            <input
                              type="checkbox"
                              {...form.register("fuelTaxCreditsRegistered")}
                              className="size-4 rounded border-input text-primary focus:ring-ring"
                            />
                            <span className="text-xs font-medium text-muted-foreground">Fuel Tax Credits</span>
                          </label>

                          <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-border/50 bg-background hover:bg-muted/20 transition-colors cursor-pointer">
                            <input
                              type="checkbox"
                              {...form.register("exciseRegistered")}
                              className="size-4 m-0 p-0 rounded border-input text-primary focus:ring-ring accent-primary shrink-0"
                            />
                            <span className="text-xs font-medium text-muted-foreground">Excise Registered</span>
                          </label>

                          <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-border/50 bg-background hover:bg-muted/20 transition-colors cursor-pointer">
                            <input
                              type="checkbox"
                              {...form.register("tparIndustry")}
                              className="size-4 m-0 p-0 rounded border-input text-primary focus:ring-ring accent-primary shrink-0"
                            />
                            <span className="text-xs font-medium text-muted-foreground">TPAR Industry</span>
                          </label>

                          <label className="flex items-center gap-2.5 p-2.5 rounded-xl border border-border/50 bg-background hover:bg-muted/20 transition-colors cursor-pointer">
                            <input
                              type="checkbox"
                              {...form.register("div7aExposure")}
                              className="size-4 m-0 p-0 rounded border-input text-primary focus:ring-ring accent-primary shrink-0"
                            />
                            <span className="text-xs font-medium text-muted-foreground">Div7a Exposure</span>
                          </label>

                        </div>
                      </div>
                    </div>
                  </details>

                  <details className="group rounded-xl border border-border/60 bg-card shadow-sm open:ring-1 open:ring-indigo-500/15 dark:border-white/10 dark:bg-neutral-950">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                      <span className="flex items-center gap-2">
                        <FileText className="size-4 text-indigo-600" />
                        Compliance &amp; Lodgement
                        <span className="text-[10px] font-normal text-muted-foreground">(optional)</span>
                      </span>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                    </summary>

                    <div className="border-t border-border/50 px-4 pb-4">
                      {/* First Row: 3-Column Grid */}
                      <div className="grid gap-3 pt-3 md:grid-cols-3">

                        {/* Tax Return Type */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="taxReturnType" className="text-xs font-medium text-muted-foreground">Tax Return Type</label>
                          <Input id="taxReturnType" placeholder="e.g., Company, Individual" {...form.register("taxReturnType")} />
                          {form.formState.errors.taxReturnType && (
                            <span className="text-xs text-destructive">{form.formState.errors.taxReturnType.message}</span>
                          )}
                        </div>

                        {/* Lodgement Due Date */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="lodgementDueDate" className="text-xs font-medium text-muted-foreground">Lodgement Due Date</label>
                          <Input id="lodgementDueDate" type="date" {...form.register("lodgementDueDate")} />
                          {form.formState.errors.lodgementDueDate && (
                            <span className="text-xs text-destructive">{form.formState.errors.lodgementDueDate.message}</span>
                          )}
                        </div>

                        {/* Tax Agent Status */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="taxAgentLodgementStatus" className="text-xs font-medium text-muted-foreground">Tax Agent Status</label>
                          <Input id="taxAgentLodgementStatus" placeholder="e.g., Lodged, Pending" {...form.register("taxAgentLodgementStatus")} />
                          {form.formState.errors.taxAgentLodgementStatus && (
                            <span className="text-xs text-destructive">{form.formState.errors.taxAgentLodgementStatus.message}</span>
                          )}
                        </div>

                        {/* Tax Year End */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="taxYearEnd" className="text-xs font-medium text-muted-foreground">Tax Year End</label>
                          <Input id="taxYearEnd" placeholder="e.g., 2026" {...form.register("taxYearEnd")} />
                          {form.formState.errors.taxYearEnd && (
                            <span className="text-xs text-destructive">{form.formState.errors.taxYearEnd.message}</span>
                          )}
                        </div>

                        {/* Prior Year Return Status */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="priorYearReturnStatus" className="text-xs font-medium text-muted-foreground">Prior Year Return Status</label>
                          <Input id="priorYearReturnStatus" placeholder="e.g., Outstanding" {...form.register("priorYearReturnStatus")} />
                          {form.formState.errors.priorYearReturnStatus && (
                            <span className="text-xs text-destructive">{form.formState.errors.priorYearReturnStatus.message}</span>
                          )}
                        </div>

                      </div>

                      {/* Second Row: ATO Payment Plan & Debt Details */}
                      <div className="md:col-span-3 grid gap-3 md:grid-cols-3 pt-4 border-t border-border/50 mt-4">

                        {/* ATO Payment Plan Active - Checkbox */}
                        <div className="flex items-center h-full pt-5">
                          <label className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground cursor-pointer select-none">
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-input bg-background text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 accent-primary"
                              {...form.register("atoPaymentPlanActive")}
                            />
                            ATO PAYMENT PLAN ACTIVE
                          </label>
                        </div>

                        {/* ATO Payment Plan Amount */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="atoPaymentPlanAmount" className="text-xs font-medium text-muted-foreground">ATO Payment Plan Amount</label>
                          <Input id="atoPaymentPlanAmount" placeholder="e.g., 500" {...form.register("atoPaymentPlanAmount")} />
                          {form.formState.errors.atoPaymentPlanAmount && (
                            <span className="text-xs text-destructive">{form.formState.errors.atoPaymentPlanAmount.message}</span>
                          )}
                        </div>

                        {/* ATO Payment Plan Freq */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="atoPaymentPlanFrequency" className="text-xs font-medium text-muted-foreground">ATO Payment Plan Freq</label>
                          <Input id="atoPaymentPlanFrequency" placeholder="e.g., Monthly, Weekly" {...form.register("atoPaymentPlanFrequency")} />
                          {form.formState.errors.atoPaymentPlanFrequency && (
                            <span className="text-xs text-destructive">{form.formState.errors.atoPaymentPlanFrequency.message}</span>
                          )}
                        </div>

                        {/* ATO Debt Flag - Checkbox */}
                        <div className="md:col-span-3 flex items-center pt-2">
                          <label className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground cursor-pointer select-none">
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-input bg-background text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 accent-primary"
                              {...form.register("atoDebtFlag")}
                            />
                            ATO DEBT FLAG
                          </label>
                        </div>

                      </div>
                    </div>
                  </details>

                  <details className="group rounded-xl border border-border/60 bg-card shadow-sm open:ring-1 open:ring-indigo-500/15 dark:border-white/10 dark:bg-neutral-950">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                      <span className="flex items-center gap-2">
                        <ShieldCheck className="size-4 text-indigo-600" />
                        Trust &amp; SMSF Specific
                        <span className="text-[10px] font-normal text-muted-foreground">(optional)</span>
                      </span>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                    </summary>


                    <div className="border-t border-border/50 px-4 pb-4">
                      <div className="grid gap-6 pt-3 md:grid-cols-2">

                        {/* ==================== LEFT COLUMN: TRUST DETAILS ==================== */}
                        <div className="space-y-4">
                          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground border-b border-border/50 pb-1">
                            Trust Details
                          </p>

                          {/* Trustee Type */}
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="trusteeType" className="text-xs font-medium text-muted-foreground">Trustee Type</label>
                            <Input id="trusteeType" placeholder="e.g., Corporate, Individual" {...form.register("trusteeType")} />
                            {form.formState.errors.trusteeType && (
                              <span className="text-xs text-destructive">{form.formState.errors.trusteeType.message}</span>
                            )}
                          </div>

                          {/* Trust Deed Date */}
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="trustDeedDate" className="text-xs font-medium text-muted-foreground">Trust Deed Date</label>
                            <Input id="trustDeedDate" type="date" {...form.register("trustDeedDate")} />
                            {form.formState.errors.trustDeedDate && (
                              <span className="text-xs text-destructive">{form.formState.errors.trustDeedDate.message}</span>
                            )}
                          </div>

                          {/* Vesting Date */}
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="vestingDate" className="text-xs font-medium text-muted-foreground">Vesting Date</label>
                            <Input id="vestingDate" type="date" {...form.register("vestingDate")} />
                            {form.formState.errors.vestingDate && (
                              <span className="text-xs text-destructive">{form.formState.errors.vestingDate.message}</span>
                            )}
                          </div>

                          {/* FTE Made - Checkbox */}
                          <div className="flex items-center pt-1">
                            <label className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground uppercase cursor-pointer select-none">
                              <input
                                type="checkbox"
                                className="h-4 w-4 rounded border-input bg-background text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 accent-primary"
                                {...form.register("fteMade")}
                              />
                              FTE Made
                            </label>
                          </div>

                          {/* FTE Year Made */}
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="fteYearMade" className="text-xs font-medium text-muted-foreground">FTE Year Made</label>
                            <Input id="fteYearMade" placeholder="e.g., 2026" {...form.register("fteYearMade")} />
                            {form.formState.errors.fteYearMade && (
                              <span className="text-xs text-destructive">{form.formState.errors.fteYearMade.message}</span>
                            )}
                          </div>

                          {/* Interposed Entity Election - Checkbox */}
                          <div className="flex items-center pt-1">
                            <label className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground uppercase cursor-pointer select-none">
                              <input
                                type="checkbox"
                                className="h-4 w-4 rounded border-input bg-background text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 accent-primary"
                                {...form.register("interposedEntityElection")}
                              />
                              Interposed Entity Election
                            </label>
                          </div>
                        </div>

                        {/* ==================== RIGHT COLUMN: SMSF DETAILS ==================== */}
                        <div className="space-y-4">
                          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground border-b border-border/50 pb-1">
                            SMSF Details
                          </p>

                          {/* SMSF Trustee Structure */}
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="smsfTrusteeStructure" className="text-xs font-medium text-muted-foreground">SMSF Trustee Structure</label>
                            <Input id="smsfTrusteeStructure" placeholder="e.g., Single Member, Multi Member" {...form.register("smsfTrusteeStructure")} />
                            {form.formState.errors.smsfTrusteeStructure && (
                              <span className="text-xs text-destructive">{form.formState.errors.smsfTrusteeStructure.message}</span>
                            )}
                          </div>

                          {/* Auditor Name */}
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="auditorName" className="text-xs font-medium text-muted-foreground">Auditor Name</label>
                            <Input id="auditorName" placeholder="e.g., John Doe" {...form.register("auditorName")} />
                            {form.formState.errors.auditorName && (
                              <span className="text-xs text-destructive">{form.formState.errors.auditorName.message}</span>
                            )}
                          </div>

                          {/* Auditor Reg Number */}
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="auditorRegNumber" className="text-xs font-medium text-muted-foreground">Auditor Reg Number</label>
                            <Input id="auditorRegNumber" placeholder="e.g., 123456789" {...form.register("auditorRegNumber")} />
                            {form.formState.errors.auditorRegNumber && (
                              <span className="text-xs text-destructive">{form.formState.errors.auditorRegNumber.message}</span>
                            )}
                          </div>

                          {/* Investment Strategy Date */}
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="investmentStrategyDate" className="text-xs font-medium text-muted-foreground">Investment Strategy Date</label>
                            <Input id="investmentStrategyDate" type="date" {...form.register("investmentStrategyDate")} />
                            {form.formState.errors.investmentStrategyDate && (
                              <span className="text-xs text-destructive">{form.formState.errors.investmentStrategyDate.message}</span>
                            )}
                          </div>

                          {/* SMSF Annual Return Due */}
                          <div className="flex flex-col gap-1.5">
                            <label htmlFor="smsfAnnualReturnDueDate" className="text-xs font-medium text-muted-foreground">SMSF Annual Return Due</label>
                            <Input id="smsfAnnualReturnDueDate" type="date" {...form.register("smsfAnnualReturnDueDate")} />
                            {form.formState.errors.smsfAnnualReturnDueDate && (
                              <span className="text-xs text-destructive">{form.formState.errors.smsfAnnualReturnDueDate.message}</span>
                            )}
                          </div>

                          {/* Pension Phase Flag - Checkbox */}
                          <div className="flex items-center pt-1">
                            <label className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground uppercase cursor-pointer select-none">
                              <input
                                type="checkbox"
                                className="h-4 w-4 rounded border-input bg-background text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 accent-primary"
                                {...form.register("pensionPhaseFlag")}
                              />
                              Pension Phase Flag
                            </label>
                          </div>

                          {/* TBA Cap Tracking Flag - Checkbox */}
                          <div className="flex items-center pt-1">
                            <label className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground uppercase cursor-pointer select-none">
                              <input
                                type="checkbox"
                                className="h-4 w-4 rounded border-input bg-background text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 accent-primary"
                                {...form.register("tbaCapTrackingFlag")}
                              />
                              TBA Cap Tracking Flag
                            </label>
                          </div>
                        </div>

                      </div>
                    </div>
                  </details>

                  <details className="group rounded-xl border border-border/60 bg-card shadow-sm open:ring-1 open:ring-indigo-500/15 dark:border-white/10 dark:bg-neutral-950">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                      <span className="flex items-center gap-2">
                        <UsersRound className="size-4 text-indigo-600" />
                        Practice Management &amp; KYC
                        <span className="text-[10px] font-normal text-muted-foreground">(optional)</span>
                      </span>
                      <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
                    </summary>


                    <div className="border-t border-border/50 px-4 pb-4">
                      <div className="grid gap-3 pt-3 md:grid-cols-3">

                        {/* Client Since */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="clientSinceDate" className="text-xs font-medium text-muted-foreground">Client Since</label>
                          <Input id="clientSinceDate" type="date" {...form.register("clientSinceDate")} />
                          {form.formState.errors.clientSinceDate && (
                            <span className="text-xs text-destructive">{form.formState.errors.clientSinceDate.message}</span>
                          )}
                        </div>

                        {/* KYC Verified Date */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="kycVerifiedDate" className="text-xs font-medium text-muted-foreground">KYC Verified Date</label>
                          <Input id="kycVerifiedDate" type="date" {...form.register("kycVerifiedDate")} />
                          {form.formState.errors.kycVerifiedDate && (
                            <span className="text-xs text-destructive">{form.formState.errors.kycVerifiedDate.message}</span>
                          )}
                        </div>

                        {/* Source of Funds Date */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="sourceOfFundsDate" className="text-xs font-medium text-muted-foreground">Source of Funds Date</label>
                          <Input id="sourceOfFundsDate" type="date" {...form.register("sourceOfFundsDate")} />
                          {form.formState.errors.sourceOfFundsDate && (
                            <span className="text-xs text-destructive">{form.formState.errors.sourceOfFundsDate.message}</span>
                          )}
                        </div>

                        {/* KYC Method */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="kycMethod" className="text-xs font-medium text-muted-foreground">KYC Method</label>
                          <Input id="kycMethod" placeholder="e.g., Digital ID, Passport" {...form.register("kycMethod")} />
                          {form.formState.errors.kycMethod && (
                            <span className="text-xs text-destructive">{form.formState.errors.kycMethod.message}</span>
                          )}
                        </div>

                        {/* Risk Rating */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="riskRating" className="text-xs font-medium text-muted-foreground">Risk Rating</label>
                          <Input id="riskRating" placeholder="e.g., Low, Medium, High" {...form.register("riskRating")} />
                          {form.formState.errors.riskRating && (
                            <span className="text-xs text-destructive">{form.formState.errors.riskRating.message}</span>
                          )}
                        </div>

                        {/* Fee Arrangement */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="feeArrangement" className="text-xs font-medium text-muted-foreground">Fee Arrangement</label>
                          <Input id="feeArrangement" placeholder="e.g., Fixed Annual, Hourly" {...form.register("feeArrangement")} />
                          {form.formState.errors.feeArrangement && (
                            <span className="text-xs text-destructive">{form.formState.errors.feeArrangement.message}</span>
                          )}
                        </div>

                        {/* Country of Tax Residence */}
                        <div className="flex flex-col gap-1.5">
                          <label htmlFor="countryOfTaxResidence" className="text-xs font-medium text-muted-foreground">Country of Tax Residence</label>
                          <Input id="countryOfTaxResidence" placeholder="e.g., Australia" {...form.register("countryOfTaxResidence")} />
                          {form.formState.errors.countryOfTaxResidence && (
                            <span className="text-xs text-destructive">{form.formState.errors.countryOfTaxResidence.message}</span>
                          )}
                        </div>

                        {/* Double Tax Treaty Flag - Checkbox */}
                        <div className="flex items-center pt-5">
                          <label className="flex items-center gap-2.5 text-xs font-medium text-muted-foreground uppercase cursor-pointer select-none">
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-input bg-background text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 accent-primary"
                              {...form.register("doubleTaxTreatyFlag")}
                            />
                            Double Tax Treaty Flag
                          </label>
                        </div>

                      </div>
                    </div>
                  </details>
                </>
              ) : null}

              {entityCustomFields.length > 0 && (
                <div className="rounded-2xl border border-border/60 bg-muted/20 p-4 dark:border-white/10 dark:bg-white/[0.03]">
                  <CustomFieldInjector
                    fields={entityCustomFields}
                    values={entityCustomValues}
                    onChange={(k, v) => setEntityCustomValues((prev) => ({ ...prev, [k]: v }))}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold tracking-tight">Key Contacts</h3>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 rounded-lg border-indigo-500/30 text-xs font-bold text-indigo-600 hover:bg-indigo-500/10"
                onClick={() => setContacts((arr) => [...arr, { firstName: "", lastName: "", email: "", phone: "", role: "Director" }])}
                disabled={watchedEntityType === "Individual"}
              >
                <Plus className="size-3.5" />
                Add Contact
              </Button>
            </div>

            {watchedEntityType === "Individual" && (
              <div className="rounded-xl border border-amber-200/50 bg-amber-50/50 p-3 text-[11px] text-amber-800 dark:border-amber-500/20 dark:bg-amber-950/20 dark:text-amber-300">
                <span className="font-bold">Note:</span> Individuals usually have a single primary contact. Details from Step 1 are auto-linked.
              </div>
            )}

            <div className="grid gap-4">
              {contacts.map((c, i) => (
                <Card key={i} className="group relative overflow-hidden rounded-2xl border border-border bg-card/40 shadow-sm backdrop-blur-md transition-all hover:border-indigo-500/30 dark:border-white/10 dark:bg-neutral-950/60">
                  <div className={cn(
                    "absolute left-0 top-0 h-full w-1 transition-all",
                    c.isPrimaryContact ? "bg-indigo-600" : "bg-transparent group-hover:bg-muted"
                  )} />

                  <CardHeader className="flex flex-row items-center justify-between px-5 py-4 space-y-0 bg-muted/20 dark:bg-white/5">
                    <div className="flex items-center gap-3">
                      <div className={cn(
                        "flex h-9 w-9 items-center justify-center rounded-xl shadow-sm transition-colors",
                        c.isPrimaryContact ? "bg-indigo-600 text-white" : "bg-background border border-border/60 text-muted-foreground"
                      )}>
                        <UserRound className="size-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold tracking-tight">
                          {c.firstName || c.lastName ? `${c.firstName} ${c.lastName}` : `New Contact`}
                        </p>
                        <p className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">{c.role}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setContacts(contacts.map((cx, idx) => ({ ...cx, isPrimaryContact: idx === i })))}
                        className={cn(
                          "flex items-center gap-1.5 px-2 py-1 rounded-md text-[10px] font-bold uppercase transition-all",
                          c.isPrimaryContact
                            ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/20"
                            : "text-muted-foreground hover:bg-muted hover:text-foreground"
                        )}
                      >
                        <Star className={cn("size-3", c.isPrimaryContact && "fill-current")} />
                        {c.isPrimaryContact ? "Primary" : "Set Primary"}
                      </button>

                      {contacts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setContacts(contacts.filter((_, idx) => idx !== i))}
                          className="p-1.5 rounded-md text-muted-foreground hover:bg-red-500/10 hover:text-red-600 transition-all"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      )}
                    </div>
                  </CardHeader>

                  <CardContent className="p-5 grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">First Name</label>
                      <Input placeholder="John" value={c.firstName} onChange={(e) => setContacts(contacts.map((x, idx) => idx === i ? { ...x, firstName: e.target.value } : x))} className="h-10 rounded-xl" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Last Name</label>
                      <Input placeholder="Doe" value={c.lastName} onChange={(e) => setContacts(contacts.map((x, idx) => idx === i ? { ...x, lastName: e.target.value } : x))} className="h-10 rounded-xl" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Email Address</label>
                      <Input placeholder="john@example.com" value={c.email} onChange={(e) => setContacts(contacts.map((x, idx) => idx === i ? { ...x, email: e.target.value } : x))} className="h-10 rounded-xl" />
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Role</label>
                      <SelectField value={c.role} onChange={(e) => setContacts(contacts.map((x, idx) => idx === i ? { ...x, role: e.target.value as any } : x))} className="h-10 rounded-xl">
                        <option value="Director">Director</option>
                        <option value="Shareholder">Shareholder</option>
                        <option value="Employee">Employee</option>
                        <option value="Accountant">Accountant</option>
                        <option value="Other">Other</option>
                      </SelectField>
                    </div>

                    {!isPublicInvite ? (
                      <div className="sm:col-span-2 mt-2 pt-4 border-t border-border/40 dark:border-white/5">
                        <div className="flex items-center justify-between mb-3">
                          <div className="flex items-center gap-2">
                            <div className={cn(
                              "flex h-6 w-6 items-center justify-center rounded-lg shadow-sm",
                              c.hasPortalAccess ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground"
                            )}>
                              <ShieldCheck className="size-3.5" />
                            </div>
                            <p className="text-[11px] font-bold uppercase tracking-wider">Client Portal Access</p>
                          </div>
                          <label className="relative inline-flex cursor-pointer items-center">
                            <input
                              type="checkbox"
                              checked={c.hasPortalAccess ?? false}
                              onChange={(e) => setContacts(contacts.map((x, idx) => idx === i ? { ...x, hasPortalAccess: e.target.checked } : x))}
                              className="peer sr-only"
                            />
                            <div className="peer h-5 w-9 rounded-full bg-muted transition-all after:absolute after:left-[2px] after:top-[2px] after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-all peer-checked:bg-indigo-600 peer-checked:after:translate-x-full" />
                          </label>
                        </div>

                        {c.hasPortalAccess && (
                          <div className="animate-in fade-in slide-in-from-top-2 duration-300">
                            <Input
                              placeholder="Temporary password for portal"
                              type="password"
                              value={c.portalPassword ?? ""}
                              onChange={(e) => setContacts(contacts.map((x, idx) => idx === i ? { ...x, portalPassword: e.target.value } : x))}
                              className="h-10 rounded-xl bg-background/50 dark:bg-input/30"
                            />
                          </div>
                        )}
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold tracking-tight text-foreground">Ownership & Equity</h3>
                <p className="text-[11px] text-muted-foreground">
                  {isPublicInvite
                    ? "Link ownership to the contacts you added in the previous step."
                    : "Define who owns these entities"}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 rounded-lg border-indigo-500/30 text-xs font-bold text-indigo-600 hover:bg-indigo-500/10"
                onClick={() => setOwnerships((arr) => [...arr, { ownerType: "CONTACT", ownerId: "", ownershipPercentage: undefined, shares: undefined, shareClass: "Ordinary" }])}
              >
                <Plus className="size-3.5" />
                Add Owner
              </Button>
            </div>

            <div className="grid gap-4">
              {ownerships.map((o, i) => (
                <Card key={i} className="overflow-hidden rounded-2xl border border-border bg-card/40 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/60">
                  <CardHeader className="px-5 py-3 bg-muted/20 dark:bg-white/5 border-b border-border/40 flex flex-row items-center justify-between space-y-0">
                    <div className="flex items-center gap-2">
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                        <ShieldCheck className="size-3.5" />
                      </div>
                      <span className="text-[11px] font-bold uppercase tracking-wider">Ownership Row #{i + 1}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOwnerships(ownerships.filter((_, idx) => idx !== i))}
                      className="p-1 rounded-md text-muted-foreground hover:bg-red-500/10 hover:text-red-600"
                    >
                      <Trash2 className="size-3.5" />
                    </button>
                  </CardHeader>
                  <CardContent className="p-5 grid gap-4 sm:grid-cols-2">
                    {!isPublicInvite ? (
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Owner Type</label>
                        <SelectField value={o.ownerType} onChange={(e) => setOwnerships(ownerships.map((x, idx) => idx === i ? { ...x, ownerType: e.target.value as any, ownerId: "" } : x))} className="h-10 rounded-xl">
                          <option value="CONTACT">Contact</option>
                          <option value="ENTITY">Entity</option>
                        </SelectField>
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Owner</label>
                        <p className="flex h-10 items-center rounded-xl border border-border bg-muted/50 px-3 text-xs text-foreground">Contact from this form</p>
                      </div>
                    )}
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        {isPublicInvite ? "Select contact" : `Select ${o.ownerType === "ENTITY" ? "Entity" : "Contact"}`}
                      </label>
                      <CrmSearchableSelect
                        options={
                          o.ownerType === "ENTITY" && !isPublicInvite
                            ? ownershipEntitySearchOptions
                            : ownershipContactSearchOptions
                        }
                        value={o.ownerId}
                        onValueChange={(v) =>
                          setOwnerships(ownerships.map((x, idx) => (idx === i ? { ...x, ownerId: v } : x)))
                        }
                        placeholder="Choose…"
                        searchPlaceholder={
                          o.ownerType === "ENTITY" && !isPublicInvite ? "Search entities…" : "Search contacts…"
                        }
                        triggerClassName="h-10 rounded-xl"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-4 sm:col-span-2">
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Ownership %</label>
                        <Input type="number" placeholder="0" value={o.ownershipPercentage ?? ""} onChange={(e) => setOwnerships(ownerships.map((x, idx) => idx === i ? { ...x, ownershipPercentage: e.target.value ? Number(e.target.value) : undefined } : x))} className="h-10 rounded-xl" />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Shares</label>
                        <Input type="number" placeholder="0" value={o.shares ?? ""} onChange={(e) => setOwnerships(ownerships.map((x, idx) => idx === i ? { ...x, shares: e.target.value ? Number(e.target.value) : undefined } : x))} className="h-10 rounded-xl" />
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        <div className="sticky bottom-2 z-10 flex flex-wrap gap-2 rounded-xl border border-border bg-card/95 p-3 shadow-sm backdrop-blur dark:border-white/10 dark:bg-neutral-950/95">
          <Button type="button" variant="outline" disabled={step === 1} onClick={() => setStep((s) => Math.max(1, s - 1))}>Back</Button>
          {step < 3 ? (
            <Button type="button" onClick={goNext}>Next</Button>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={createEntityWizard.isPending}
                onClick={() => {
                  submitModeRef.current = "next";
                  void submit();
                }}
              >
                {createEntityWizard.isPending ? "Saving..." : "Save & Add Next"}
              </Button>
              <Button
                type="submit"
                disabled={createEntityWizard.isPending}
                onClick={() => {
                  submitModeRef.current = "close";
                }}
              >
                {createEntityWizard.isPending
                  ? "Saving..."
                  : entitySlots.length > 1
                    ? `Save ${entitySlots.length} entities`
                    : "Save entity"}
              </Button>
            </>
          )}
          <Button
            type="button"
            variant="ghost"
            className="text-xs text-muted-foreground"
            onClick={() => {
              resetDraft();
              setToast({ type: "success", text: "Draft cleared." });
              setTimeout(() => setToast(null), 1600);
            }}
          >
            Clear saved draft
          </Button>
        </div>
        {stepError ? (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {stepError}
          </p>
        ) : null}
        {toast ? (
          <div
            className={`fixed bottom-4 right-4 z-[250] rounded-xl border px-4 py-3 text-sm shadow-lg ${toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
              }`}
          >
            {toast.text}
          </div>
        ) : null}
      </form>

      <Dialog
        open={Boolean(saveSuccessDialog)}
        onOpenChange={(open) => {
          if (!open) setSaveSuccessDialog(null);
        }}
      >
        <DialogContent
          showCloseButton
          className="max-w-md border-border bg-card text-foreground shadow-xl dark:border-white/10 dark:bg-neutral-950 sm:max-w-md"
        >
          <DialogHeader className="items-center text-center sm:text-center">
            <div className="mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-500">
              <CheckCircle2 className="size-8 stroke-[1.75]" />
            </div>
            <DialogTitle className="text-lg font-semibold text-foreground">
              {saveSuccessDialog?.title ?? "Saved"}
            </DialogTitle>
            <DialogDescription className="text-center text-muted-foreground">
              {saveSuccessDialog?.description ?? ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="border-t-0 bg-transparent sm:justify-center">
            <Button
              type="button"
              className="min-w-[120px] bg-indigo-600 text-white hover:bg-indigo-700"
              onClick={() => setSaveSuccessDialog(null)}
            >
              OK
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <PlanUpgradeModal
        open={planUpgradeOpen}
        onClose={() => setPlanUpgradeOpen(false)}
        reason={planUpgradeReason}
      />
    </div>
  );
}
