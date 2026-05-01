"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building2,
  Eye,
  EyeOff,
  FileText,
  Landmark,
  MapPin,
  StickyNote,
  ShieldCheck,
  UserRound,
  UsersRound,
} from "lucide-react";
import { useCrmV2Mutations } from "@/hooks/crm-v2/use-crm-v2";
import { useCrmV2Entities } from "@/hooks/crm-v2/use-crm-v2";
import { apiErrorMessage } from "@/lib/api-client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Button } from "@/components/ui/button";
import type { AddClientWizardPayload } from "@/lib/crm-v2/types";
import {
  buildEntityPayloadFromForm,
  emptyToUndefined,
  entityFormSchema,
  formatEntityValidationErrors,
  type EntityFormValues,
} from "@/components/crm-v2/entity-form-schema";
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

type DraftShape = {
  v: 1;
  step: number;
  entity: Partial<EntityFormValues>;
  contacts: Contact[];
  ownerships: Ownership[];
};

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

export function AddClientWizard(props: { onCreated?: (opts?: { keepOpen?: boolean }) => void }) {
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
  const { createEntityWizard } = useCrmV2Mutations();
  const { data: entitiesData } = useCrmV2Entities();
  const entityOptions = useMemo(() => entitiesData?.rows ?? [], [entitiesData?.rows]);
  const contactOptions = useMemo(() => {
    const out: Array<{ id: string; label: string }> = [];
    for (const e of entityOptions as Array<{ entityName: string; contacts?: Array<{ id: string; firstName?: string; lastName?: string; email?: string }> }>) {
      for (const c of e.contacts ?? []) {
        out.push({
          id: c.id,
          label: `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || c.email || c.id,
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
  const defaultFormValues: EntityFormValues = {
    entityName: "",
    entityType: "Company",
    companyCategory: "Pty Ltd",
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
  };

  const form = useForm<EntityFormValues>({
    resolver: zodResolver(entityFormSchema),
    defaultValues: defaultFormValues,
  });

  const watchedEntity = useWatch({ control: form.control });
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
      if (parsed?.v !== 1 || !parsed.entity) {
        setDraftRestored(true);
        return;
      }
      form.reset({ ...defaultFormValues, ...parsed.entity } as EntityFormValues);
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
      const entity = form.getValues();
      const draft: DraftShape = {
        v: 1,
        step,
        entity,
        contacts: stripPasswordsForStorage(contacts),
        ownerships,
      };
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      } catch {
        /* quota */
      }
    }, DRAFT_DEBOUNCE_MS);
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current);
    };
  }, [draftRestored, form, step, contacts, ownerships, watchedEntity]);

  const clearLocalDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignore */
    }
  };

  const resetDraft = () => {
    form.reset(defaultFormValues);
    setContacts([{ firstName: "", lastName: "", email: "", phone: "", role: "Director", isPrimaryContact: true }]);
    setOwnerships([{ ownerType: "CONTACT", ownerId: "", ownershipPercentage: undefined, shares: undefined, shareClass: "Ordinary" }]);
    setStep(1);
    clearLocalDraft();
  };

  const ownershipRowsForApi = (rows: Ownership[]) =>
    rows.filter((o) => Boolean(o.ownerId?.trim()));

  const buildPayload = (values: EntityFormValues): AddClientWizardPayload => {
    const sanitizedContacts = contacts.map((c) => {
      const hasPortalAccess = Boolean(c.hasPortalAccess);
      const portalPassword = hasPortalAccess ? emptyToUndefined(c.portalPassword) : undefined;
      return {
        firstName: c.firstName.trim(),
        lastName: c.lastName.trim(),
        email: c.email.trim(),
        phone: c.phone.trim(),
        role: c.role,
        tfn: emptyToUndefined(c.tfn),
        din: emptyToUndefined(c.din),
        notes: emptyToUndefined(c.notes),
        isPrimaryContact: Boolean(c.isPrimaryContact),
        hasPortalAccess,
        portalPassword,
      };
    });
    return {
      entity: buildEntityPayloadFromForm(entityFormSchema.parse(values)),
      contacts: sanitizedContacts,
      ownerships: ownershipRowsForApi(ownerships),
    };
  };

  const submit = form.handleSubmit(async (values) => {
    try {
      await createEntityWizard.mutateAsync(buildPayload(values));
      const keepOpen = submitModeRef.current === "next";
      setToast({ type: "success", text: keepOpen ? "Entity saved. Add next entity." : "Entity created successfully." });
      setTimeout(() => setToast(null), 2400);
      clearLocalDraft();
      form.reset(defaultFormValues);
      setContacts([{ firstName: "", lastName: "", email: "", phone: "", role: "Director", isPrimaryContact: true }]);
      setOwnerships([{ ownerType: "CONTACT", ownerId: "", ownershipPercentage: undefined, shares: undefined, shareClass: "Ordinary" }]);
      setStep(1);
      props.onCreated?.({ keepOpen });
    } catch (error) {
      setToast({ type: "error", text: apiErrorMessage(error) || "Create failed. Please check required fields and try again." });
      setTimeout(() => setToast(null), 2800);
    }
  }, (errors) => {
    const detail = formatEntityValidationErrors(errors);
    setToast({ type: "error", text: detail });
    setTimeout(() => setToast(null), 8000);
  });

  const goNext = async () => {
    if (step === 1) {
      setStepError(null);
      const values = form.getValues();
      const requiredOk =
        Boolean(values.entityName?.trim()) &&
        Boolean(values.companyCategory?.trim()) &&
        Boolean(values.email?.trim()) &&
        Boolean(values.entityType);
      const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email ?? "");
      if (requiredOk && emailOk) {
        setStep(2);
      } else {
        setStepError(
          "Step 1 incomplete: Entity Name, Company Category, valid Email, and Entity Type are required.",
        );
      }
      return;
    }
    if (step === 2) {
      setStepError(null);
      const hasValidContact = contacts.some(
        (c) =>
          c.firstName.trim() &&
          c.lastName.trim() &&
          c.phone.trim() &&
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email.trim()) &&
          (!c.hasPortalAccess || Boolean(c.portalPassword?.trim())),
      );
      if (hasValidContact) {
        setStep(3);
      } else {
        setStepError(
          "Step 2 incomplete: Add at least one valid contact (first name, last name, email, phone).",
        );
      }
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

  return (
    <form
      onSubmit={submit}
      className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-white/10 dark:bg-slate-950 [&_input]:h-10 [&_input]:rounded-xl [&_input]:border-slate-200 [&_input]:bg-white [&_input]:text-[13px] [&_input]:shadow-none [&_input]:placeholder:text-slate-400 dark:[&_input]:border-white/10 dark:[&_input]:bg-slate-900 dark:[&_input]:text-slate-100 dark:[&_input]:placeholder:text-slate-500 [&_select]:h-10 [&_select]:rounded-xl [&_select]:border-slate-200 [&_select]:bg-white [&_select]:text-[13px] dark:[&_select]:border-white/10 dark:[&_select]:bg-slate-900 dark:[&_select]:text-slate-100 [&_label]:text-[12px] [&_label]:font-medium [&_label]:text-slate-600 dark:[&_label]:text-slate-300"
    >
      <Card className="border-indigo-100 bg-gradient-to-r from-indigo-50/70 to-violet-50/70 shadow-sm dark:border-indigo-500/20 dark:from-indigo-950/30 dark:to-violet-950/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="size-4 text-indigo-600" />
            Add Client
          </CardTitle>
          <p className="text-sm text-slate-600 dark:text-slate-300">Step {step} of 3</p>
          <div className="mt-2 h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-2 rounded-full bg-indigo-600 transition-all"
              style={{ width: `${(step / 3) * 100}%` }}
            />
          </div>
        </CardHeader>
      </Card>
      <div className="grid gap-2 md:grid-cols-3">
        {["Entity Profile", "Contacts", "Ownership"].map((label, idx) => {
          const stepNo = idx + 1;
          const active = stepNo === step;
          const done = stepNo < step;
          return (
            <div
              key={label}
              className={`rounded-lg border px-3 py-2 text-xs ${active
                ? "border-indigo-300 bg-indigo-50 text-indigo-700"
                : done
                  ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                  : "bg-white text-muted-foreground dark:bg-slate-900"
                }`}
            >
              <span className="font-semibold">Step {stepNo}:</span> {label}
            </div>
          );
        })}
      </div>

      {step === 1 && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card className="rounded-2xl border-slate-200 shadow-sm dark:border-white/10 dark:bg-slate-950"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><Building2 className="size-4 text-indigo-600" /> Basic Information</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-2">
            <div>
              <Input placeholder="Entity Name (required)" {...form.register("entityName")} />
              {form.formState.errors.entityName ? <p className="mt-1 text-[11px] text-red-600">Entity name is required.</p> : null}
            </div>
            <Input placeholder="Trading Name (optional)" {...form.register("tradingName")} />
            <div>
              <SelectField {...form.register("entityType")}>
                <option value="Company">Company</option>
                <option value="Individual">Individual</option>
                <option value="Trust">Trust</option>
              </SelectField>
              {form.formState.errors.entityType ? <p className="mt-1 text-[11px] text-red-600">Entity type is required.</p> : null}
            </div>
            {watchedEntityType === "Trust" && (
              <div>
                <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">Trust Sub-Type</label>
                <SelectField {...form.register("trustSubType")}>
                  <option value="">Select sub-type</option>
                  <option value="FAMILY_TRUST">Family Trust</option>
                  <option value="UNIT_TRUST">Unit Trust</option>
                  <option value="DISCRETIONARY_TRUST">Discretionary Trust</option>
                  <option value="HYBRID_TRUST">Hybrid Trust</option>
                  <option value="BARE_TRUST">Bare Trust</option>
                  <option value="TESTAMENTARY_TRUST">Testamentary Trust</option>
                </SelectField>
              </div>
            )}
            <div>
              <Input placeholder="Company Category (e.g. Pty Ltd)" {...form.register("companyCategory")} />
              {form.formState.errors.companyCategory ? <p className="mt-1 text-[11px] text-red-600">Company category is required.</p> : null}
            </div>
            <div>
              <Input placeholder="Email (required)" {...form.register("email")} />
              {form.formState.errors.email ? <p className="mt-1 text-[11px] text-red-600">Valid email is required.</p> : null}
            </div>
            <Input placeholder="Phone (optional)" {...form.register("phone")} />
            <Input placeholder="Currency (default AUD)" {...form.register("currency")} />
            <SelectField {...form.register("status")}><option value="Active">Active</option><option value="Inactive">Inactive</option></SelectField>
            <Input className="md:col-span-2" placeholder="Description" {...form.register("description")} />
          </CardContent></Card>

          <Card className="rounded-2xl border-slate-200 shadow-sm dark:border-white/10 dark:bg-slate-950"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><FileText className="size-4 text-indigo-600" /> Business Numbers</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-2">
            <Input inputMode="numeric" placeholder="ABN" {...form.register("abn")} />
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
            <SelectField {...form.register("parentEntityId")}>
              <option value="">Parent Entity (optional)</option>
              {entityOptions.map((e: { id: string; entityName: string }) => (
                <option key={e.id} value={e.id}>
                  {e.entityName}
                </option>
              ))}
            </SelectField>
          </CardContent></Card>

          <Card className="md:col-span-2 rounded-2xl border-slate-200 shadow-sm dark:border-white/10 dark:bg-slate-950"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><StickyNote className="size-4 text-indigo-600" /> Notes & billing</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-2">
            <div className="md:col-span-2">
            <textarea
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
              rows={3}
              placeholder="Internal notes about this client..."
              {...form.register("notes")}
            />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">Hourly rate (this client)</label>
              <Input
                inputMode="decimal"
                placeholder="e.g. 185.00"
                {...form.register("hourlyRate")}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-muted-foreground uppercase">Client alert</label>
              <Input placeholder="Firm-visible flag / reminder" {...form.register("clientAlert")} />
            </div>
          </CardContent></Card>

          <Card className="rounded-2xl border-slate-200 shadow-sm dark:border-white/10 dark:bg-slate-950"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><MapPin className="size-4 text-indigo-600" /> Address & Financial Year</CardTitle></CardHeader><CardContent className="grid gap-3 md:grid-cols-2">
            <Input placeholder="Street" {...form.register("street")} />
            <Input placeholder="Suburb" {...form.register("suburb")} />
            <Input placeholder="State" {...form.register("state")} />
            <Input inputMode="numeric" placeholder="Postcode" {...form.register("postcode")} />
            <Input placeholder="Country (default Australia)" {...form.register("country")} />
            <Input type="date" placeholder="Financial Year Start" {...form.register("financialYearStart")} />
            <Input type="date" placeholder="Financial Year End" {...form.register("financialYearEnd")} />
            <Input className="md:col-span-2" placeholder="Financial Year Type" {...form.register("financialYearType")} />
          </CardContent></Card>

          <Card className="rounded-2xl border-slate-200 shadow-sm dark:border-white/10 dark:bg-slate-950">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Landmark className="size-4 text-indigo-600" /> Compliance, Bank & Share
              </CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">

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

            </CardContent>
          </Card>
        </div>
      )}

      {step === 2 && (
        <div className="space-y-3">
          {watchedEntityType === "Individual" && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800 dark:border-amber-500/30 dark:bg-amber-900/20 dark:text-amber-300">
              Individual entity — exactly one contact allowed. This contact will be the individual themselves.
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
                <Input placeholder="First Name (required)" value={c.firstName} onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, firstName: e.target.value } : x))} />
                <Input placeholder="Last Name (required)" value={c.lastName} onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, lastName: e.target.value } : x))} />
                <Input placeholder="Email (required)" value={c.email} onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, email: e.target.value } : x))} />
                <Input placeholder="Phone (required)" value={c.phone} onChange={(e) => setContacts((arr) => arr.map((x, idx) => idx === i ? { ...x, phone: e.target.value } : x))} />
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
                  <SelectField
                    value={o.ownerId}
                    onChange={(e) =>
                      setOwnerships((arr) =>
                        arr.map((x, idx) => (idx === i ? { ...x, ownerId: e.target.value } : x)),
                      )
                    }
                  >
                    <option value="">Select Owner Entity</option>
                    {entityOptions.map((e: { id: string; entityName: string }) => (
                      <option key={e.id} value={e.id}>
                        {e.entityName}
                      </option>
                    ))}
                  </SelectField>
                ) : (
                  <SelectField
                    value={o.ownerId}
                    onChange={(e) =>
                      setOwnerships((arr) =>
                        arr.map((x, idx) => (idx === i ? { ...x, ownerId: e.target.value } : x)),
                      )
                    }
                  >
                    <option value="">Select Owner Contact</option>
                    {wizardContactOwnershipOptions.length > 0 ? (
                      <optgroup label="Contacts in this form">
                        {wizardContactOwnershipOptions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                    {contactOptions.length > 0 ? (
                      <optgroup label="Existing contacts">
                        {contactOptions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </optgroup>
                    ) : null}
                  </SelectField>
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
              {createEntityWizard.isPending ? "Saving..." : "Save Entity"}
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
  );
}
