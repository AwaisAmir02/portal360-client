"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
} from "lucide-react";
import { cn } from "@/lib/utils";
import { crmContactLabel } from "@/lib/crm/display-labels";
import { useCrmMutations } from "@/hooks/crm/use-crm";
import { usePlanUpgradeModal } from "@/hooks/use-plan-upgrade-modal";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import { apiGet, apiErrorMessage } from "@/lib/api-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { CrmSearchableSelect, type CrmSearchableOption } from "@/components/crm/CrmSearchableSelect";
import { Button } from "@/components/ui/button";
import type { AddClientWizardPayload } from "@/lib/crm/types";
import {
  buildEntityPayloadFromForm,
  emptyToUndefined,
  entityFormSchema,
  formatEntityValidationErrors,
  type EntityFormValues,
} from "@/components/crm/entity-form-schema";
import { applyAbnLookupFields, extractAbnLookupResponse } from "@/lib/crm/abn-lookup-apply";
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

function normalizeContactForApi(c: Contact): AddClientWizardPayload["contacts"][number] {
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

export function AddClientWizard(props: {
  /** `lastEntityId` is the last created entity when one or more payloads ran successfully (multi-entity save included). */
  onCreated?: (opts?: { keepOpen?: boolean; lastEntityId?: string }) => void;
  /** Pre-fill parent entity (e.g. when adding from clients table). Optional — user can change. */
  seedParentEntityId?: string | null;
}) {
  const { handlePlanLimitError, PlanUpgradeModal: planUpgradeModal } = usePlanUpgradeModal();
  const [step, setStep] = useState(1);
  const [stepError, setStepError] = useState<string | null>(null);
  const submitModeRef = useRef<"close" | "next">("close");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([
    { firstName: "", lastName: "", email: "", phone: "", role: "Director", isPrimaryContact: true },
  ]);
  const [ownerships, setOwnerships] = useState<Ownership[]>([
    { ownerType: "CONTACT", ownerId: "", ownershipPercentage: undefined, shares: undefined, shareClass: "Ordinary" },
  ]);
  const { createEntityWizard } = useCrmMutations();
  const { data: entitiesData } = useCrmEntities();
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

  const addClientOwnershipEntitySearchOptions = useMemo((): CrmSearchableOption[] => {
    return (entityOptions as Array<{ id: string; entityName: string; entityType?: string }>).map((e) => {
      const icon = e.entityType === "INDIVIDUAL" ? "👤" : e.entityType === "TRUST" ? "🛡️" : "🏢";
      return {
        value: e.id,
        label: `${icon} ${e.entityName}`,
        searchText: e.entityName,
      };
    });
  }, [entityOptions]);

  const addClientOwnershipContactSearchOptions = useMemo((): CrmSearchableOption[] => {
    const fromForm = wizardContactOwnershipOptions.map((c) => ({
      value: c.id,
      label: c.label,
      group: "Contacts in this form",
    }));
    const existing = contactOptions.map((c) => ({
      value: c.id,
      label: c.label,
      group: "Existing contacts",
    }));
    return [...fromForm, ...existing];
  }, [wizardContactOwnershipOptions, contactOptions]);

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
    const id = props.seedParentEntityId?.trim();
    if (!id) return;
    form.setValue("parentEntityId", id);
  }, [props.seedParentEntityId, form]);

  const watchedEntity = useWatch({ control: form.control });
  /** Stable snapshot so draft persistence does not fight stale `entitySlots` or loop renders. */
  const formValuesSig = JSON.stringify(watchedEntity);
  const [draftRestored, setDraftRestored] = useState(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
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

  const buildPayload = (values: EntityFormValues, contactRows: Contact[]): AddClientWizardPayload => {
    const complete = filterCompleteContacts(contactRows);
    const sanitizedContacts = complete.map((c) => normalizeContactForApi(c));
    return {
      entity: buildEntityPayloadFromForm(values),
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
    const payloads: AddClientWizardPayload[] = slotsOrdered.map((slotValues) => buildPayload(slotValues, contacts));

    try {
      let lastEntityId: string | undefined;
      let primaryCreatedId: string | undefined;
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
          if (i === 0) primaryCreatedId = res.entity.id;
        }
      }
      const keepOpen = submitModeRef.current === "next";
      const n = payloads.length;
      const successMsg =
        n > 1
          ? `${n} entities created.`
          : keepOpen
            ? "Entity saved. Add the next one."
            : "Entity created successfully.";
      showToast({ type: "success", text: successMsg }, 2800);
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
      if (handlePlanLimitError(error)) return;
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
          const msg =
            parsed.error.issues[0]?.message ?? parsed.error.flatten().formErrors[0] ?? "Check fields";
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


  return (
    <form
      onSubmit={submit}
      className="space-y-4 [&_input]:h-10 [&_input]:rounded-lg [&_input]:border-border/60 [&_input]:bg-background [&_input]:text-[13px] [&_input]:shadow-sm dark:[&_input]:border-white/10 dark:[&_input]:bg-neutral-950 [&_select]:h-10 [&_select]:rounded-lg [&_select]:border-border/60 [&_select]:bg-background dark:[&_select]:border-white/10 dark:[&_select]:bg-neutral-950 [&_label]:text-[11px] [&_label]:font-medium [&_label]:text-muted-foreground"
    >
      <div className="rounded-xl border border-border/50 bg-muted/20 px-4 py-3 dark:bg-white/[0.03]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Progress</p>
            <p className="text-sm text-muted-foreground">Step {step} of 3 · only name, type &amp; email required — rest later</p>
          </div>
          <div className="h-2 w-32 max-w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-600 transition-all duration-300"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {(["Entity", "Contacts", "Ownership"] as const).map((label, idx) => {
            const stepNo = idx + 1;
            const active = step === stepNo;
            const done = step > stepNo;
            return (
              <span
                key={label}
                className={`rounded-full border px-3 py-1 text-[11px] font-medium transition ${
                  active
                    ? "border-indigo-500/50 bg-indigo-500/12 text-indigo-900 dark:border-indigo-400/35 dark:bg-indigo-500/15 dark:text-indigo-100"
                    : done
                      ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-900 dark:border-emerald-400/30 dark:text-emerald-200"
                      : "border-border/40 text-muted-foreground"
                }`}
              >
                {stepNo}. {label}
              </span>
            );
          })}
        </div>
      </div>

      {step === 1 && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-indigo-200/55 bg-gradient-to-br from-indigo-500/[0.06] via-card to-card p-4 shadow-sm dark:border-indigo-500/25 dark:from-indigo-950/35">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  Entity structure
                </p>
                <p className="text-sm text-muted-foreground">
                  Managing{" "}
                  <span className="font-semibold text-foreground">{entitySlots.length}</span>{" "}
                  {entitySlots.length === 1 ? "entity" : "entities"} — switch tabs for full details each (same contacts &
                  ownership in steps 2–3).
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                className="shrink-0 gap-1.5 bg-indigo-600 text-white shadow-sm hover:bg-indigo-700"
                onClick={addEntitySlot}
              >
                <Plus className="size-4" />
                Add entity
              </Button>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {entitySlots.map((slot, i) => {
                const label = slot.entityName?.trim() || `Entity ${i + 1}`;
                const isActive = i === activeSlot;
                const tabKey = slotKeys[i] ?? `fallback_${i}`;
                return (
                  <div
                    key={tabKey}
                    className={cn(
                      "flex max-w-full items-stretch overflow-hidden rounded-xl border shadow-sm transition",
                      isActive
                        ? "border-indigo-500 ring-2 ring-indigo-500/25 dark:border-indigo-400"
                        : "border-border/60 bg-muted/20 dark:border-white/10",
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => goToSlot(i)}
                      className={cn(
                        "flex min-w-[100px] max-w-[220px] flex-1 items-center gap-2 px-3 py-2.5 text-left text-sm font-medium transition",
                        isActive ? "bg-indigo-600 text-white" : "hover:bg-muted/60",
                      )}
                    >
                      <Building2 className="size-4 shrink-0 opacity-80" />
                      <span className="min-w-0 truncate">{label}</span>
                      {primarySlotIndex === i ? (
                        <span
                          className={cn(
                            "shrink-0 rounded-md px-1.5 py-0.5 text-[9px] font-bold uppercase",
                            isActive ? "bg-white/25 text-white" : "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
                          )}
                        >
                          Primary
                        </span>
                      ) : null}
                    </button>
                    {entitySlots.length > 1 ? (
                      <button
                        type="button"
                        className="border-l border-border/50 px-2.5 text-red-600 transition hover:bg-red-500/10 dark:border-white/10 dark:text-red-400"
                        aria-label={`Remove ${label}`}
                        onClick={() => removeSlotAt(i)}
                      >
                        <Trash2 className="mx-auto size-4" />
                      </button>
                    ) : null}
                  </div>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap gap-2 border-t border-border/40 pt-4 dark:border-white/10">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="gap-1.5"
                onClick={() => {
                  setPrimarySlotIndex(activeSlotRef.current);
                  showToast({ type: "success", text: "Marked as primary entity for this setup." }, 2200);
                }}
              >
                <Star className="size-4 text-amber-500" />
                Set as primary
              </Button>
              <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={duplicateActiveSlot}>
                <Copy className="size-4" />
                Duplicate
              </Button>
            </div>
          </div>

          {/* ABN Quick Start — at top so fields auto-fill before manual entry */}
          <div className="rounded-xl border border-indigo-200/60 bg-indigo-500/[0.04] px-4 py-3 shadow-sm dark:border-indigo-500/25 dark:bg-indigo-950/20">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-400">
              Start with ABN Lookup — auto-fills name, type &amp; GST status
            </p>
            <div className="flex items-center gap-2">
              <Input
                name="abn"
                inputMode="numeric"
                placeholder="Enter ABN (11 digits) to pre-fill this form"
                value={typeof watchedEntity?.abn === "string" ? watchedEntity.abn : ""}
                onChange={(e) =>
                  form.setValue("abn", e.target.value, { shouldDirty: true, shouldValidate: true })
                }
                onBlur={() => void form.trigger("abn")}
                aria-invalid={!!form.formState.errors.abn}
                className="flex-1"
              />
              <Button
                type="button"
                size="sm"
                className="shrink-0 gap-1.5 bg-indigo-600 text-white hover:bg-indigo-700"
                onClick={handleAbnLookup}
                disabled={isLookupPending}
              >
                {isLookupPending ? (
                  <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                ) : (
                  <Search className="size-4" />
                )}
                {isLookupPending ? "Looking up…" : "Look up ABN"}
              </Button>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              Pulls from ABR — entity name, type, GST registration &amp; address pre-filled automatically.
            </p>
          </div>

          <Card className="rounded-xl border-border/60 shadow-sm dark:border-white/10 dark:bg-neutral-950/80">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base font-semibold">
                <Building2 className="size-4 text-indigo-600" />
                Basic information
              </CardTitle>
              <p className="text-xs font-normal text-muted-foreground">Defaults apply — expand sections below when you have time.</p>
            </CardHeader>
            <CardContent className="grid gap-3 md:grid-cols-2">
            <div>
              <Input placeholder="Legal / trading name (required)" {...form.register("entityName")} />
              {form.formState.errors.entityName ? <p className="mt-1 text-[11px] text-red-600">Entity name is required.</p> : null}
            </div>
            <Input placeholder="Trading name (optional)" {...form.register("tradingName")} />
            <div>
              <SelectField {...form.register("entityType")}>
                <option value="Company">Company</option>
                <option value="Individual">Individual</option>
                <option value="SoleTrader">Sole Trader</option>
                <option value="Partnership">Partnership</option>
                <option value="Trust">Trust</option>
                <option value="SuperannuationFund">Superannuation Fund (SMSF)</option>
                <option value="Association">Association</option>
                <option value="GovernmentEntity">Government Entity</option>
                <option value="JointVenture">Joint Venture</option>
              </SelectField>
              {form.formState.errors.entityType ? <p className="mt-1 text-[11px] text-red-600">Entity type is required.</p> : null}
            </div>
            {watchedEntityType === "Company" && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">Company structure</label>
                <SelectField {...form.register("companyCategory")}>
                  <option value="Pty Ltd">Pty Ltd (Proprietary Limited)</option>
                  <option value="Ltd">Ltd (Public Company)</option>
                  <option value="NFP">NFP (Non-Profit / Not-for-Profit)</option>
                  <option value="Foreign">Foreign Company</option>
                  <option value="Strata">Strata Corporation</option>
                  <option value="NL">NL (No Liability)</option>
                </SelectField>
              </div>
            )}
            {watchedEntityType === "Individual" && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">Residency type</label>
                <SelectField {...form.register("entitySubType")}>
                  <option value="RESIDENT_INDIVIDUAL">Resident Individual</option>
                  <option value="NON_RESIDENT_INDIVIDUAL">Non-Resident Individual</option>
                </SelectField>
              </div>
            )}
            {watchedEntityType === "Partnership" && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">Partnership type</label>
                <SelectField {...form.register("entitySubType")}>
                  <option value="GENERAL_PARTNERSHIP">General Partnership</option>
                  <option value="LIMITED_PARTNERSHIP">Limited Partnership (ARBN)</option>
                </SelectField>
              </div>
            )}
            {watchedEntityType === "Trust" && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">Trust sub-type</label>
                <SelectField {...form.register("trustSubType")}>
                  <option value="">Select sub-type</option>
                  <option value="FAMILY_TRUST">Family (Discretionary) Trust</option>
                  <option value="UNIT_TRUST">Unit Trust</option>
                  <option value="DISCRETIONARY_TRUST">Discretionary Trust</option>
                  <option value="HYBRID_TRUST">Hybrid Trust</option>
                  <option value="BARE_TRUST">Bare Trust</option>
                  <option value="TESTAMENTARY_TRUST">Testamentary Trust</option>
                  <option value="SPECIAL_DISABILITY_TRUST">Special Disability Trust</option>
                </SelectField>
                {form.formState.errors.trustSubType ? (
                  <p className="mt-1 text-[11px] text-red-600">{form.formState.errors.trustSubType.message}</p>
                ) : null}
              </div>
            )}
            {watchedEntityType === "SuperannuationFund" && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">Fund type</label>
                <SelectField {...form.register("entitySubType")}>
                  <option value="SMSF">SMSF (Self-Managed Super Fund)</option>
                  <option value="SMALL_APRA_FUND">Small APRA Fund</option>
                </SelectField>
              </div>
            )}
            {watchedEntityType === "Association" && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">Association type</label>
                <SelectField {...form.register("entitySubType")}>
                  <option value="INCORPORATED_ASSOCIATION">Incorporated Association (State-registered)</option>
                  <option value="UNINCORPORATED_ASSOCIATION">Unincorporated Association</option>
                </SelectField>
              </div>
            )}
            <div>
              <Input placeholder="Work email (required)" type="email" autoComplete="email" {...form.register("email")} />
              {form.formState.errors.email ? <p className="mt-1 text-[11px] text-red-600">Valid email is required.</p> : null}
            </div>
            <Input placeholder="Phone (optional)" {...form.register("phone")} />
            <Input placeholder="Currency (AUD)" {...form.register("currency")} />
            <SelectField {...form.register("status")}><option value="Active">Active</option><option value="Inactive">Inactive</option></SelectField>
            <Input className="md:col-span-2" placeholder="Short description (optional)" {...form.register("description")} />
          </CardContent></Card>

          <details className="group rounded-xl border border-border/60 bg-card shadow-sm open:ring-1 open:ring-indigo-500/15 dark:border-white/10 dark:bg-neutral-950">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <FileText className="size-4 text-indigo-600" />
                Business numbers
                <span className="text-[10px] font-normal text-muted-foreground">(ACN / TFN — ABN above)</span>
              </span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <div className="border-t border-border/50 px-4 pb-4 pt-1">
            <div className="grid gap-3 md:grid-cols-2 pt-2">
            <div className="flex items-center gap-2">
              <Input
                name="abn"
                inputMode="numeric"
                placeholder="ABN (already entered above)"
                value={typeof watchedEntity?.abn === "string" ? watchedEntity.abn : ""}
                onChange={(e) =>
                  form.setValue("abn", e.target.value, { shouldDirty: true, shouldValidate: true })
                }
                onBlur={() => void form.trigger("abn")}
                aria-invalid={!!form.formState.errors.abn}
                className="flex-1"
              />
              <Button type="button" variant="outline" size="sm" onClick={handleAbnLookup} disabled={isLookupPending}>
                {isLookupPending ? <div className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Search className="size-4" />}
              </Button>
            </div>
            <Input inputMode="numeric" placeholder="ACN" {...form.register("acn")} />
            <div className="relative">
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">TFN <span className="text-amber-600">(protected)</span></label>
              <div className="relative">
                <Input
                  inputMode="numeric"
                  type={showTfn ? "text" : "password"}
                  placeholder="Tax File Number"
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
            </div>
            <div className="relative">
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">AUSkey <span className="text-amber-600">(protected)</span></label>
              <div className="relative">
                <Input
                  type={showAusKey ? "text" : "password"}
                  placeholder="AUSkey"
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
            </div>
            <Input inputMode="numeric" placeholder="PAYG" {...form.register("payg")} />
            <Input type="date" placeholder="Incorporation Date" {...form.register("incorporationDate")} />
            <div className="md:col-span-2 space-y-1.5">
              <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Parent entity</label>
              <CrmSearchableSelect
                options={parentEntitySearchOptions}
                value={typeof watchedEntity?.parentEntityId === "string" ? watchedEntity.parentEntityId : ""}
                onValueChange={(v) =>
                  form.setValue("parentEntityId", v, { shouldDirty: true, shouldValidate: true })
                }
                placeholder="Top-level entity (no parent)"
                searchPlaceholder="Search entities…"
                triggerClassName="h-10 rounded-xl"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                Your workspace is one account; existing rows are other CRM entities. Stack groups using parent — use “Under
                primary” to attach this tab under the starred primary when saving several entities at once.
              </p>
            </div>
            </div>
            </div>
          </details>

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

          <details className="group rounded-xl border border-border/60 bg-card shadow-sm open:ring-1 open:ring-indigo-500/15 dark:border-white/10 dark:bg-neutral-950">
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
            <Input placeholder="Street" {...form.register("street")} />
            <Input placeholder="Suburb" {...form.register("suburb")} />
            <Input placeholder="State" {...form.register("state")} />
            <Input inputMode="numeric" placeholder="Postcode" {...form.register("postcode")} />
            <Input placeholder="Country" {...form.register("country")} />
            <Input type="date" {...form.register("financialYearStart")} />
            <Input type="date" {...form.register("financialYearEnd")} />
            <Input className="md:col-span-2" placeholder="Financial year type" {...form.register("financialYearType")} />
            </div>
            </div>
          </details>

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
                  <div className="grid gap-4 md:grid-cols-2 p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10 animate-in fade-in zoom-in-95 duration-200">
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
                  <div className="grid gap-3 md:grid-cols-2 p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10 animate-in fade-in slide-in-from-top-1">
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
                  <div className="grid gap-3 md:grid-cols-2 p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/10 animate-in fade-in slide-in-from-top-1">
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
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          {watchedEntityType === "Individual" && (
            <div className="rounded-lg border border-amber-200/80 bg-amber-50/90 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/25 dark:bg-amber-950/40 dark:text-amber-200/90">
              Individual — only one contact is allowed for this entity. If you skip contacts here, we create one from the
              entity name and email automatically. You can refine it later on the entity screen.
            </div>
          )}
          {contacts.map((c, i) => (
            <Card key={i} className="rounded-2xl border-slate-200 shadow-sm dark:border-white/10 dark:bg-slate-950">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="flex items-center gap-2 text-base"><UserRound className="size-4 text-indigo-600" /> Contact #{i + 1}</CardTitle>
                {contacts.length > 1 && watchedEntityType !== "Individual" && (
                  <Button type="button" variant="ghost" size="sm" className="text-red-500 hover:text-red-700" onClick={() => setContacts((arr) => arr.filter((_, idx) => idx !== i))}>
                    Remove
                  </Button>
                )}
              </CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-3">
                <Input placeholder="First name (optional)" value={c.firstName} onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, firstName: e.target.value } : x))} />
                <Input placeholder="Last name (optional)" value={c.lastName} onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, lastName: e.target.value } : x))} />
                <Input placeholder="Email (required for this contact)" type="email" value={c.email} onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, email: e.target.value } : x))} />
                <Input placeholder="Phone (optional)" value={c.phone} onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, phone: e.target.value } : x))} />
                <SelectField value={c.role} onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, role: e.target.value as Contact["role"] } : x))}>
                  <option value="Director">Director</option><option value="Shareholder">Shareholder</option><option value="Employee">Employee</option><option value="Accountant">Accountant</option><option value="Other">Other</option>
                </SelectField>
                <div className="relative">
                  <label className="mb-1 block text-[10px] font-medium text-muted-foreground uppercase">TFN <span className="text-amber-600">(protected)</span></label>
                  <Input
                    type="password"
                    placeholder="Tax File Number"
                    value={c.tfn ?? ""}
                    onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, tfn: e.target.value } : x))}
                  />
                </div>
                <Input placeholder="DIN (optional)" value={c.din ?? ""} onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, din: e.target.value } : x))} />
                <label className="text-xs flex items-center gap-2 rounded-md border p-2"><input type="checkbox" checked={c.hasPortalAccess ?? false} onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, hasPortalAccess: e.target.checked } : x))} /> Portal Access</label>
                {c.hasPortalAccess ? (
                  <Input placeholder="Portal Password" type="password" value={c.portalPassword ?? ""} onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, portalPassword: e.target.value } : x))} />
                ) : null}
                <div className="md:col-span-3">
                  <label className="mb-1 block text-[10px] font-medium text-muted-foreground uppercase">Contact Notes</label>
                  <textarea
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                    rows={2}
                    placeholder="Notes about this contact..."
                    value={(c as Contact & { notes?: string }).notes ?? ""}
                    onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, notes: e.target.value } : x))}
                  />
                </div>
              </CardContent>
            </Card>
          ))}
          {watchedEntityType !== "Individual" && (
            <Button type="button" variant="outline" size="sm" onClick={() => setContacts((arr) => [...arr, { firstName: "", lastName: "", email: "", phone: "", role: "Director" }])}>
              <UsersRound className="mr-1 size-4" /> Add contact
            </Button>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Ownership is optional. Link to a contact from step 2 using “Contacts in this form”, or pick an existing contact. Rows without a selected owner are ignored on save.
          </p>
          {ownerships.map((o, i) => (
            <Card key={i} className="rounded-2xl border-slate-200 shadow-sm dark:border-white/10 dark:bg-slate-950">
              <CardHeader><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="size-4 text-indigo-600" /> Ownership #{i + 1}</CardTitle></CardHeader>
              <CardContent className="grid gap-3 md:grid-cols-5">
                <SelectField value={o.ownerType} onChange={(e) => setOwnerships((arr) => arr.map((x, idx) => idx === i ? { ...x, ownerType: e.target.value as Ownership["ownerType"] } : x))}>
                  <option value="CONTACT">CONTACT</option><option value="ENTITY">ENTITY</option>
                </SelectField>
                {o.ownerType === "ENTITY" ? (
                  <CrmSearchableSelect
                    options={addClientOwnershipEntitySearchOptions}
                    value={o.ownerId}
                    onValueChange={(v) =>
                      setOwnerships((arr) =>
                        arr.map((x, idx) => (idx === i ? { ...x, ownerId: v } : x)),
                      )
                    }
                    placeholder="Select owner entity"
                    searchPlaceholder="Search entities…"
                    triggerClassName="h-10 rounded-xl"
                  />
                ) : (
                  <CrmSearchableSelect
                    options={addClientOwnershipContactSearchOptions}
                    value={o.ownerId}
                    onValueChange={(v) =>
                      setOwnerships((arr) =>
                        arr.map((x, idx) => (idx === i ? { ...x, ownerId: v } : x)),
                      )
                    }
                    placeholder="Select owner contact"
                    searchPlaceholder="Search contacts…"
                    triggerClassName="h-10 rounded-xl"
                  />
                )}
                <Input placeholder="Ownership Percentage" type="number" value={o.ownershipPercentage ?? ""} onChange={(e) => setOwnerships((arr) => arr.map((x, idx) => idx === i ? { ...x, ownershipPercentage: e.target.value ? Number(e.target.value) : undefined } : x))} />
                <Input placeholder="Shares" type="number" value={o.shares ?? ""} onChange={(e) => setOwnerships((arr) => arr.map((x, idx) => idx === i ? { ...x, shares: e.target.value ? Number(e.target.value) : undefined } : x))} />
                <Input placeholder="Share Class" value={o.shareClass ?? ""} onChange={(e) => setOwnerships((arr) => arr.map((x, idx) => idx === i ? { ...x, shareClass: e.target.value } : x))} />
              </CardContent>
            </Card>
          ))}
          <Button type="button" variant="outline" size="sm" onClick={() => setOwnerships((arr) => [...arr, { ownerType: "CONTACT", ownerId: "", ownershipPercentage: undefined, shares: undefined, shareClass: "Ordinary" }])}>
            + Add ownership
          </Button>
                  <details className="group rounded-xl border border-border/60 bg-card shadow-sm open:ring-1 open:ring-indigo-500/15 dark:border-white/10 dark:bg-neutral-950">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <FileText className="size-4 text-indigo-600" />
                Tax &amp; Regulatory
                <span className="text-[10px] font-normal text-muted-foreground">(optional)</span>
              </span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
            </summary>
            <div className="border-t border-border/50 px-4 pb-4">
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
              <div className="grid gap-3 pt-3 md:grid-cols-3">
                <Input placeholder="Tax Return Type" {...form.register("taxReturnType")} />
                <Input type="date" placeholder="Lodgement Due Date" {...form.register("lodgementDueDate")} />
                <Input placeholder="Tax Agent Status" {...form.register("taxAgentLodgementStatus")} />
                <Input placeholder="Tax Year End" {...form.register("taxYearEnd")} />
                <Input placeholder="Prior Year Return Status" {...form.register("priorYearReturnStatus")} />
              </div>
              <div className="md:col-span-3 grid gap-3 md:grid-cols-3 pt-4 border-t mt-4">
                <label className="text-[11px] font-medium text-muted-foreground uppercase flex items-center gap-2">
                  <input type="checkbox" {...form.register("atoPaymentPlanActive")} /> ATO Payment Plan Active
                </label>
                <Input placeholder="ATO Payment Plan Amount" {...form.register("atoPaymentPlanAmount")} />
                <Input placeholder="ATO Payment Plan Freq" {...form.register("atoPaymentPlanFrequency")} />
                <label className="text-[11px] font-medium text-muted-foreground uppercase flex items-center gap-2 md:col-span-3">
                  <input type="checkbox" {...form.register("atoDebtFlag")} /> ATO Debt Flag
                </label>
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
              <div className="grid gap-3 pt-3 md:grid-cols-2">
                <div className="space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">Trust Details</p>
                  <Input placeholder="Trustee Type" {...form.register("trusteeType")} />
                  <Input type="date" placeholder="Trust Deed Date" {...form.register("trustDeedDate")} />
                  <Input type="date" placeholder="Vesting Date" {...form.register("vestingDate")} />
                  <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-2">
                    <input type="checkbox" {...form.register("fteMade")} /> FTE Made
                  </label>
                  <Input placeholder="FTE Year Made" {...form.register("fteYearMade")} />
                  <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-2">
                    <input type="checkbox" {...form.register("interposedEntityElection")} /> Interposed Entity Election
                  </label>
                </div>
                <div className="space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-muted-foreground">SMSF Details</p>
                  <Input placeholder="SMSF Trustee Structure" {...form.register("smsfTrusteeStructure")} />
                  <Input placeholder="Auditor Name" {...form.register("auditorName")} />
                  <Input placeholder="Auditor Reg Number" {...form.register("auditorRegNumber")} />
                  <Input type="date" placeholder="Investment Strategy Date" {...form.register("investmentStrategyDate")} />
                  <Input type="date" placeholder="SMSF Annual Return Due" {...form.register("smsfAnnualReturnDueDate")} />
                  <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-2">
                    <input type="checkbox" {...form.register("pensionPhaseFlag")} /> Pension Phase Flag
                  </label>
                  <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-2">
                    <input type="checkbox" {...form.register("tbaCapTrackingFlag")} /> TBA Cap Tracking Flag
                  </label>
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
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground uppercase">Client Since</label>
                  <Input type="date" {...form.register("clientSinceDate")} />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground uppercase">KYC Verified Date</label>
                  <Input type="date" {...form.register("kycVerifiedDate")} />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-medium text-muted-foreground uppercase">Source of Funds Date</label>
                  <Input type="date" {...form.register("sourceOfFundsDate")} />
                </div>
                <Input placeholder="KYC Method" {...form.register("kycMethod")} />
                <Input placeholder="Risk Rating" {...form.register("riskRating")} />
                <Input placeholder="Fee Arrangement" {...form.register("feeArrangement")} />
                <Input placeholder="Country of Tax Residence" {...form.register("countryOfTaxResidence")} />
                <label className="text-[11px] font-medium text-muted-foreground flex items-center gap-2">
                  <input type="checkbox" {...form.register("doubleTaxTreatyFlag")} /> Double Tax Treaty Flag
                </label>
              </div>
            </div>
          </details>
</div>
      )}

      <div className="sticky bottom-2 z-10 flex flex-wrap gap-2 rounded-xl border border-slate-200 bg-white/95 p-3 backdrop-blur dark:border-white/10 dark:bg-slate-950/95">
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
      {planUpgradeModal}
    </form>
  );
}
