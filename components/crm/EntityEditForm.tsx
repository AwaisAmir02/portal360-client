"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Resolver } from "react-hook-form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, FileText, Landmark, MapPin, User, Plus, Upload } from "lucide-react";
import { useCrmEntities, useCrmDirectoryContacts, useCrmEntityDetail } from "@/hooks/crm/use-crm";
import { useCrmMutations } from "@/hooks/crm/use-crm";
import { TagDropdownSelector } from "@/components/tags/TagDropdownSelector";
import { TagPill } from "@/components/tags/TagPill";
import { useTags } from "@/hooks/use-tags";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { apiErrorMessage } from "@/lib/api-client";
import {
  basFrequencyFromApi,
  buildEntityPayloadFromForm,
  entityFormSchema,
  formatEntityValidationErrors,
  isoDateToInput,
  entityTypeFromApi,
  statusFromApi,
  TRUST_SUBTYPE_LABELS,
  trustSubTypeFromApi,
  type EntityFormValues,
} from "@/components/crm/entity-form-schema";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ContactEditModal } from "@/components/crm/modals/ContactEditModal";
import { crmContactLabel, crmEntityLabel } from "@/lib/crm/display-labels";

type DetailRow = {
  id: string;
  entityName?: string;
  tradingName?: string | null;
  imageUrl?: string | null;
  entityType?: string;
  companyCategory?: string | null;
  email?: string | null;
  phone?: string | null;
  currency?: string | null;
  description?: string | null;
  status?: string;
  abn?: string | null;
  acn?: string | null;
  tfn?: string | null;
  payg?: string | null;
  incorporationDate?: string | null;
  street?: string | null;
  suburb?: string | null;
  state?: string | null;
  postcode?: string | null;
  country?: string | null;
  financialYearStart?: string | null;
  financialYearEnd?: string | null;
  financialYearType?: string | null;
  bankName?: string | null;
  accountName?: string | null;
  bsb?: string | null;
  accountNumber?: string | null;
  basEnabled?: boolean;
  basFrequency?: string | null;
  basRegistrationDate?: string | null;
  asicRegistrationDate?: string | null;
  asicLastRenewalDate?: string | null;
  asicNextRenewalDate?: string | null;
  payrollEnabled?: boolean;
  payrollState?: string | null;
  payrollNumber?: string | null;
  workcoverEnabled?: boolean;
  workcoverState?: string | null;
  workcoverPolicyNumber?: string | null;
  shareClass?: string | null;
  totalShares?: number | null;
  paidUpValue?: unknown;
  parentEntityId?: string | null;
  hourlyRate?: unknown;
  clientAlert?: string | null;
  trustSubType?: string | null;
  ausKey?: string | null;
  notes?: string | null;
};

function detailToFormValues(d: DetailRow): EntityFormValues {
  const paid =
    d.paidUpValue !== undefined && d.paidUpValue !== null
      ? Number(d.paidUpValue)
      : 1;
  const hr =
    d.hourlyRate !== undefined && d.hourlyRate !== null && d.hourlyRate !== ""
      ? String(d.hourlyRate)
      : "";
  return {
    entityName: d.entityName ?? "",
    tradingName: d.tradingName ?? "",
    imageUrl: d.imageUrl ?? "",
    entityType: entityTypeFromApi(d.entityType),
    companyCategory: (d.companyCategory ?? "").trim() || "Pty Ltd",
    email: (d.email ?? "").trim(),
    phone: d.phone ?? "",
    currency: d.currency ?? "AUD",
    description: d.description ?? "",
    status: statusFromApi(d.status),
    abn: d.abn ?? "",
    acn: d.acn ?? "",
    tfn: d.tfn ?? "",
    payg: d.payg ?? "",
    incorporationDate: isoDateToInput(d.incorporationDate ?? undefined),
    street: d.street ?? "",
    suburb: d.suburb ?? "",
    state: d.state ?? "",
    postcode: d.postcode ?? "",
    country: d.country ?? "Australia",
    financialYearStart: isoDateToInput(d.financialYearStart ?? undefined),
    financialYearEnd: isoDateToInput(d.financialYearEnd ?? undefined),
    financialYearType: d.financialYearType ?? "Standard (1 Jul – 30 Jun)",
    bankName: d.bankName ?? "",
    accountName: d.accountName ?? "",
    bsb: d.bsb ?? "",
    accountNumber: d.accountNumber ?? "",
    basEnabled: Boolean(d.basEnabled),
    basRegistrationDate: isoDateToInput(d.basRegistrationDate ?? undefined),
    basFrequency: basFrequencyFromApi(d.basFrequency ?? undefined),
    asicRegistrationDate: isoDateToInput(d.asicRegistrationDate ?? undefined),
    asicLastRenewalDate: isoDateToInput(d.asicLastRenewalDate ?? undefined),
    asicNextRenewalDate: isoDateToInput(d.asicNextRenewalDate ?? undefined),
    payrollEnabled: Boolean(d.payrollEnabled),
    payrollState: d.payrollState ?? "",
    payrollNumber: d.payrollNumber ?? "",
    workcoverEnabled: Boolean(d.workcoverEnabled),
    workcoverState: d.workcoverState ?? "",
    workcoverPolicyNumber: d.workcoverPolicyNumber ?? "",
    shareClass: d.shareClass ?? "Ordinary",
    totalShares: d.totalShares ?? 100,
    paidUpValue: Number.isFinite(paid) ? paid : 1,
    parentEntityId: d.parentEntityId ?? "",
    hourlyRate: hr,
    clientAlert: d.clientAlert ?? "",
    trustSubType: trustSubTypeFromApi(d.trustSubType),
    ausKey: (d.ausKey ?? "").trim(),
    notes: d.notes ?? "",
    // New Australian accounting fields
    gstRegistered: Boolean((d as any).gstRegistered),
    paygInstalmentRegistered: Boolean((d as any).paygInstalmentRegistered),
    fbtRegistered: Boolean((d as any).fbtRegistered),
    fuelTaxCreditsRegistered: Boolean((d as any).fuelTaxCreditsRegistered),
    exciseRegistered: Boolean((d as any).exciseRegistered),
    tparIndustry: Boolean((d as any).tparIndustry),
    div7aExposure: Boolean((d as any).div7aExposure),
    atoPaymentPlanActive: Boolean((d as any).atoPaymentPlanActive),
    atoDebtFlag: Boolean((d as any).atoDebtFlag),
    fteMade: Boolean((d as any).fteMade),
    interposedEntityElection: Boolean((d as any).interposedEntityElection),
    shareholderAgreementsFlag: Boolean((d as any).shareholderAgreementsFlag),
    corporateTrusteeFlag: Boolean((d as any).corporateTrusteeFlag),
    pensionPhaseFlag: Boolean((d as any).pensionPhaseFlag),
    tbaCapTrackingFlag: Boolean((d as any).tbaCapTrackingFlag),
    doubleTaxTreatyFlag: Boolean((d as any).doubleTaxTreatyFlag),
  };
}

export function EntityEditForm(props: {
  entityId: string;
  onClose: () => void;
  onSaved?: () => void;
  onError?: (msg: string) => void;
}) {
  const { data: raw, isLoading } = useCrmEntityDetail(props.entityId);
  const { data: entitiesData } = useCrmEntities();
  const entityOptions = entitiesData?.rows ?? [];
  const {
    updateEntity,
    updateEntityContact,
    createEntityContact,
    deleteEntityContact,
    addEntityOwnership,
    deleteEntityOwnership,
    uploadEntityImage,
  } = useCrmMutations();
  const { data: directoryContacts = [] } = useCrmDirectoryContacts();
  // `raw` actually includes contacts and ownerships from API
  const detailRaw = raw as any;
  const detail = raw as DetailRow | undefined;

  const [editContactId, setEditContactId] = useState<string | null>(null);
  const [openAddContact, setOpenAddContact] = useState(false);
  const [addFirstName, setAddFirstName] = useState("");
  const [addLastName, setAddLastName] = useState("");
  const [addEmail, setAddEmail] = useState("");
  const [addPhone, setAddPhone] = useState("");
  const [addRole, setAddRole] = useState("Director");
  const [openAddOwnership, setOpenAddOwnership] = useState(false);
  const [ownType, setOwnType] = useState<"CONTACT" | "ENTITY">("CONTACT");
  const [ownContactId, setOwnContactId] = useState("");
  const [ownEntityId, setOwnEntityId] = useState("");
  const [ownPct, setOwnPct] = useState("");
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);

  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  useEffect(() => {
    if (detailRaw?.tags) {
      setSelectedTagIds(detailRaw.tags.map((t: any) => t.tagId || t.tag?.id).filter(Boolean));
    }
  }, [detailRaw]);

  const { data: allTags = [] } = useTags("CRM_ENTITY");
  const selectedTags = allTags.filter((t) => selectedTagIds.includes(t.id));

  const entityTypeUpper = String(
    (detail as { entityType?: string } | undefined)?.entityType ??
      (detailRaw as { entityType?: string } | undefined)?.entityType ??
      "",
  )
    .toUpperCase();
  const isIndividualEntity = entityTypeUpper === "INDIVIDUAL";
  const atContactLimit = isIndividualEntity && (detailRaw?.contacts?.length ?? 0) >= 1;

  const [linkDirectoryId, setLinkDirectoryId] = useState("");

  const ownershipContactOptions = useMemo(() => {
    const seen = new Set<string>();
    const out: { id: string; label: string }[] = [];
    for (const c of detailRaw?.contacts ?? []) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      const name = crmContactLabel(c);
      out.push({ id: c.id, label: `${name} (on this entity)` });
    }
    for (const c of directoryContacts) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      const name = crmContactLabel(c);
      out.push({ id: c.id, label: `${name} (directory)` });
    }
    return out;
  }, [detailRaw?.contacts, directoryContacts]);

  const form = useForm<EntityFormValues>({
    resolver: zodResolver(entityFormSchema) as Resolver<EntityFormValues>,
    defaultValues: undefined,
  });
  const entityTypeWatched = form.watch("entityType");
  const imageUrlWatched = String(form.watch("imageUrl") ?? "").trim();

  useEffect(() => {
    if (!detail?.id) return;
    form.reset(detailToFormValues(detail));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset when server detail changes
  }, [detail]);

  const parentOptions = entityOptions.filter((e) => e.id !== props.entityId);

  const submit = form.handleSubmit(
    async (values) => {
      try {
        await updateEntity.mutateAsync({
          entityId: props.entityId,
          payload: buildEntityPayloadFromForm(values),
        });
        props.onSaved?.();
        props.onClose();
      } catch (e) {
        props.onError?.(apiErrorMessage(e));
      }
    },
    (errors) => {
      props.onError?.(formatEntityValidationErrors(errors));
    },
  );

  async function handleImageUpload(file: File | null | undefined) {
    if (!file) return;
    setImageUploadError(null);
    try {
      const result = await uploadEntityImage.mutateAsync({ entityId: props.entityId, file });
      const nextUrl = result.imageUrl || result.entity?.imageUrl || "";
      form.setValue("imageUrl", nextUrl, { shouldDirty: true, shouldValidate: true });
    } catch (e) {
      setImageUploadError(apiErrorMessage(e));
    } finally {
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  }

  if (isLoading || !detail) {
    return (
      <div className="space-y-3 p-2">
        <div className="h-10 w-2/3 animate-pulse rounded-lg bg-slate-100" />
        <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
        <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="max-h-[78vh] space-y-4 overflow-y-auto pr-1 [&_input]:h-10 [&_input]:rounded-xl [&_input]:border-slate-200 [&_input]:bg-white [&_input]:text-[13px] [&_select]:h-10 [&_select]:rounded-xl [&_select]:border-slate-200 [&_select]:bg-white [&_select]:text-[13px] dark:[&_input]:border-white/10 dark:[&_input]:bg-slate-900 dark:[&_input]:text-slate-100 dark:[&_select]:border-white/10 dark:[&_select]:bg-slate-900 dark:[&_select]:text-slate-100"
    >
      <p className="text-xs text-muted-foreground">
        Edit all registration, address, banking, and compliance fields for this client. Matches the Add
        Entity wizard.
      </p>
      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="rounded-2xl border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4 text-indigo-600" /> Basic Information
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <div className="md:col-span-2 rounded-xl border border-indigo-500/20 bg-indigo-500/[0.04] p-3">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                    Entity image
                  </p>
                  <p className="text-xs text-muted-foreground">Upload logo/photo. It updates the avatar on the entity page.</p>
                </div>
                <div className="flex h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-bold text-white">
                  {imageUrlWatched ? (
                    // eslint-disable-next-line @next/next/no-img-element -- user-provided CRM image URL preview
                    <img src={imageUrlWatched} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="m-auto">{(form.watch("entityName") || "EN").slice(0, 2).toUpperCase()}</span>
                  )}
                </div>
              </div>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => void handleImageUpload(e.target.files?.[0])}
              />
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 rounded-xl border-indigo-500/30 bg-white px-4 text-xs font-bold text-indigo-700 hover:bg-indigo-50 dark:bg-slate-950 dark:text-indigo-300"
                  disabled={uploadEntityImage.isPending}
                  onClick={() => imageInputRef.current?.click()}
                >
                  <Upload className="mr-2 size-4" />
                  {uploadEntityImage.isPending ? "Uploading..." : "Upload image"}
                </Button>
                {imageUrlWatched ? (
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-10 rounded-xl px-3 text-xs font-semibold text-muted-foreground"
                    disabled={uploadEntityImage.isPending}
                    onClick={() => form.setValue("imageUrl", "", { shouldDirty: true, shouldValidate: true })}
                  >
                    Remove
                  </Button>
                ) : null}
              </div>
              {imageUploadError ? <p className="mt-2 text-xs font-medium text-red-600">{imageUploadError}</p> : null}
              <input type="hidden" {...form.register("imageUrl")} />
            </div>
            <div>
              <Input placeholder="Entity Name (required)" {...form.register("entityName")} />
              {form.formState.errors.entityName ? (
                <p className="mt-1 text-[11px] text-red-600">Entity name is required.</p>
              ) : null}
            </div>
            <Input placeholder="Trading Name (optional)" {...form.register("tradingName")} />
            <div>
              <SelectField {...form.register("entityType")}>
                <option value="Company">Company</option>
                <option value="Individual">Individual</option>
                <option value="SoleTrader">Sole Trader</option>
                <option value="Partnership">Partnership</option>
                <option value="Trust">Trust</option>
                <option value="SuperannuationFund">Superannuation Fund</option>
                <option value="Association">Association</option>
                <option value="GovernmentEntity">Government Entity</option>
                <option value="JointVenture">Joint Venture</option>
              </SelectField>
            </div>
            {entityTypeWatched === "Trust" ? (
              <div>
                <SelectField {...form.register("trustSubType")}>
                  <option value="">Trust subtype</option>
                  {Object.entries(TRUST_SUBTYPE_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </SelectField>
              </div>
            ) : null}
            <div>
              <Input placeholder="Company Category (e.g. Pty Ltd)" {...form.register("companyCategory")} />
            </div>
            <div>
              <Input placeholder="Email (required)" {...form.register("email")} />
              {form.formState.errors.email ? (
                <p className="mt-1 text-[11px] text-red-600">Valid email is required.</p>
              ) : null}
            </div>
            <Input placeholder="Phone (optional)" {...form.register("phone")} />
            <Input placeholder="Currency (default AUD)" {...form.register("currency")} />
            <SelectField {...form.register("status")}>
              <option value="Active">Active</option>
              <option value="Inactive">Inactive</option>
            </SelectField>
            <Input className="md:col-span-2" placeholder="Description" {...form.register("description")} />
            <label className="md:col-span-2 block">
              <span className="mb-1 block text-[11px] font-medium text-muted-foreground">Internal notes <span className="text-amber-600">(staff only — not visible to client)</span></span>
              <textarea
                className="flex min-h-[88px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                placeholder="Internal notes for this entity (staff only)"
                {...form.register("notes")}
              />
            </label>
            <div className="md:col-span-2 mt-2">
              <span className="mb-1.5 block text-[11px] font-bold text-muted-foreground uppercase tracking-wide">Entity Tags</span>
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-background/30 p-2 dark:border-white/10">
                <TagDropdownSelector
                  recordId={props.entityId}
                  selectedTagIds={selectedTagIds}
                  onChange={setSelectedTagIds}
                  module="CRM_ENTITY"
                />
                {selectedTagIds.length === 0 && (
                  <span className="text-xs text-muted-foreground/60 italic ml-1">No tags assigned to this entity.</span>
                )}
                <div className="flex flex-wrap gap-1.5 ml-2">
                  {selectedTags.map((tag) => (
                    <TagPill key={tag.id} name={tag.name} color={tag.color} />
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="size-4 text-indigo-600" /> Company information
            </CardTitle>
            <p className="text-xs text-muted-foreground">
              ABN / ACN / TFN / AUSkey. Sensitive fields follow your CRM mask settings on the overview;
              edits here save new values.
            </p>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <Input inputMode="numeric" placeholder="ABN" {...form.register("abn")} />
            <Input inputMode="numeric" placeholder="ACN" {...form.register("acn")} />
            <Input inputMode="numeric" placeholder="TFN (masked on overview when protected)" {...form.register("tfn")} />
            <Input
              autoComplete="off"
              placeholder="AUSkey (masked / reveal with password on overview)"
              {...form.register("ausKey")}
            />
            <Input inputMode="decimal" placeholder="Hourly rate (this client)" {...form.register("hourlyRate")} />
            <div className="md:col-span-2">
              <label className="mb-1 block text-[11px] font-medium uppercase text-amber-700 dark:text-amber-400">
                Alert <span className="font-normal normal-case text-muted-foreground">(shown as a banner to all staff viewing this client)</span>
              </label>
              <Input placeholder="e.g. ATO audit in progress — do not contact directly" {...form.register("clientAlert")} className="border-amber-300/60 focus-visible:ring-amber-500/30 dark:border-amber-500/30" />
            </div>
            <Input inputMode="numeric" placeholder="PAYG" {...form.register("payg")} />
            <Input type="date" placeholder="Incorporation Date" {...form.register("incorporationDate")} />
            <SelectField {...form.register("parentEntityId")}>
              <option value="">Assign to Client Group / Parent (optional)</option>
              {parentOptions.map((e) => (
                <option key={e.id} value={e.id}>
                  {crmEntityLabel(e)}
                </option>
              ))}
            </SelectField>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="size-4 text-indigo-600" /> Address & Financial Year
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <Input placeholder="Street" {...form.register("street")} />
            <Input placeholder="Suburb" {...form.register("suburb")} />
            <Input placeholder="State" {...form.register("state")} />
            <Input inputMode="numeric" placeholder="Postcode" {...form.register("postcode")} />
            <Input placeholder="Country (default Australia)" {...form.register("country")} />
            <Input type="date" placeholder="Financial Year Start" {...form.register("financialYearStart")} />
            <Input type="date" placeholder="Financial Year End" {...form.register("financialYearEnd")} />
            <Input className="md:col-span-2" placeholder="Financial Year Type" {...form.register("financialYearType")} />
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Landmark className="size-4 text-indigo-600" /> Compliance, Bank & Share
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <Input placeholder="Bank Name" {...form.register("bankName")} />
            <Input placeholder="Account Name" {...form.register("accountName")} />
            <Input inputMode="numeric" placeholder="BSB" {...form.register("bsb")} />
            <Input inputMode="numeric" placeholder="Account Number" {...form.register("accountNumber")} />
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("basEnabled")} /> BAS Enabled
            </label>
            <SelectField {...form.register("basFrequency")}>
              <option value="">BAS Frequency</option>
              <option value="Monthly">Monthly</option>
              <option value="Quarterly">Quarterly</option>
              <option value="Yearly">Yearly</option>
            </SelectField>
            <Input type="date" placeholder="BAS Registration Date" {...form.register("basRegistrationDate")} />
            <Input type="date" placeholder="ASIC Registration Date" {...form.register("asicRegistrationDate")} />
            <Input type="date" placeholder="ASIC Last Renewal Date" {...form.register("asicLastRenewalDate")} />
            <Input type="date" placeholder="ASIC Next Renewal Date" {...form.register("asicNextRenewalDate")} />
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("payrollEnabled")} /> Payroll Enabled
            </label>
            <Input placeholder="Payroll State" {...form.register("payrollState")} />
            <Input placeholder="Payroll Number" {...form.register("payrollNumber")} />
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("workcoverEnabled")} /> WorkCover Enabled
            </label>
            <Input placeholder="WorkCover State" {...form.register("workcoverState")} />
            <Input placeholder="WorkCover Policy Number" {...form.register("workcoverPolicyNumber")} />
            <Input placeholder="Share Class" {...form.register("shareClass")} />
            <Input type="number" placeholder="Total Shares" {...form.register("totalShares")} />
            <Input type="number" placeholder="Paid Up Value" {...form.register("paidUpValue")} />
          </CardContent>
        </Card>
      
        <Card className="rounded-2xl border-slate-200 shadow-sm md:col-span-2 xl:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="size-4 text-indigo-600" /> Tax & Regulatory
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("gstRegistered")} /> GST Registered
            </label>
            <Input type="date" placeholder="GST Effective Date" {...form.register("gstEffectiveDate")} />
            <Input placeholder="Accounting Method" {...form.register("gstAccountingMethod")} />
            <Input type="date" placeholder="PAYGW Reg Date" {...form.register("paygWithholdingRegDate")} />
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("paygInstalmentRegistered")} /> PAYG Instalment
            </label>
            <Input placeholder="Instalment Amount" {...form.register("paygInstalmentAmount")} />
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("fbtRegistered")} /> FBT Registered
            </label>
            <Input placeholder="FBT Year End" {...form.register("fbtYearEnd")} />
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("fuelTaxCreditsRegistered")} /> Fuel Tax Credits
            </label>
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("exciseRegistered")} /> Excise Registered
            </label>
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("tparIndustry")} /> TPAR Industry
            </label>
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("div7aExposure")} /> Div7a Exposure
            </label>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 shadow-sm md:col-span-2 xl:col-span-1">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="size-4 text-indigo-600" /> Compliance & Practice Management
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-2">
            <Input placeholder="Tax Return Type" {...form.register("taxReturnType")} />
            <Input type="date" placeholder="Lodgement Due Date" {...form.register("lodgementDueDate")} />
            <Input placeholder="Tax Agent Status" {...form.register("taxAgentLodgementStatus")} />
            <Input placeholder="Tax Year End" {...form.register("taxYearEnd")} />
            <Input placeholder="Prior Year Return Status" {...form.register("priorYearReturnStatus")} />
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("atoPaymentPlanActive")} /> ATO Payment Plan Active
            </label>
            <Input placeholder="ATO Payment Plan Amount" {...form.register("atoPaymentPlanAmount")} />
            <Input placeholder="ATO Payment Plan Freq" {...form.register("atoPaymentPlanFrequency")} />
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("atoDebtFlag")} /> ATO Debt Flag
            </label>
            <Input type="date" placeholder="Client Since Date" {...form.register("clientSinceDate")} />
            <Input type="date" placeholder="KYC Verified Date" {...form.register("kycVerifiedDate")} />
            <Input placeholder="KYC Method" {...form.register("kycMethod")} />
            <Input type="date" placeholder="Source of Funds Date" {...form.register("sourceOfFundsDate")} />
            <Input placeholder="Risk Rating" {...form.register("riskRating")} />
            <Input placeholder="Country of Tax Residence" {...form.register("countryOfTaxResidence")} />
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("doubleTaxTreatyFlag")} /> Double Tax Treaty
            </label>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-slate-200 shadow-sm md:col-span-2 xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileText className="size-4 text-indigo-600" /> Trust & SMSF Specific
            </CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 md:grid-cols-4">
            <Input placeholder="Trustee Type" {...form.register("trusteeType")} />
            <Input type="date" placeholder="Trust Deed Date" {...form.register("trustDeedDate")} />
            <Input type="date" placeholder="Vesting Date" {...form.register("vestingDate")} />
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("fteMade")} /> FTE Made
            </label>
            <Input placeholder="FTE Year Made" {...form.register("fteYearMade")} />
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("interposedEntityElection")} /> Interposed Entity Election
            </label>
            <Input placeholder="SMSF Trustee Structure" {...form.register("smsfTrusteeStructure")} />
            <Input placeholder="Auditor Name" {...form.register("auditorName")} />
            <Input placeholder="Auditor Reg Number" {...form.register("auditorRegNumber")} />
            <Input type="date" placeholder="Investment Strategy Date" {...form.register("investmentStrategyDate")} />
            <Input type="date" placeholder="SMSF Annual Return Due" {...form.register("smsfAnnualReturnDueDate")} />
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("pensionPhaseFlag")} /> Pension Phase
            </label>
            <label className="flex items-center gap-2 rounded-md border p-2 text-xs">
              <input type="checkbox" {...form.register("tbaCapTrackingFlag")} /> TBA Cap Tracking
            </label>
          </CardContent>
        </Card>
        
        {/* Contacts Section */}
        <Card className="rounded-2xl border-slate-200 shadow-sm md:col-span-2 xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <User className="size-4 text-indigo-600" /> Linked Contacts
            </CardTitle>
            <CardDescription>
              Link people from the firm directory, add new, or move back to directory-only.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {directoryContacts.length > 0 ? (
              <div className="mb-4 flex flex-col gap-2 rounded-xl border border-dashed border-slate-200/90 bg-slate-50/40 p-3 dark:border-white/10 dark:bg-slate-900/30 sm:flex-row sm:items-end sm:gap-3">
                <div className="min-w-0 flex-1">
                  <label className="text-xs font-medium text-muted-foreground">Link from firm directory</label>
                  <SelectField
                    className="mt-1"
                    value={linkDirectoryId}
                    onChange={(e) => setLinkDirectoryId(e.target.value)}
                    disabled={atContactLimit}
                  >
                    <option value="">Choose directory contact…</option>
                    {directoryContacts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {`${c.firstName} ${c.lastName ?? ""}`.trim() || c.email} — {c.email}
                      </option>
                    ))}
                  </SelectField>
                  {atContactLimit ? (
                    <p className="mt-1 text-[11px] text-amber-800 dark:text-amber-200/90">
                      This entity type already has its contact. Move one to the directory or remove it before linking another.
                    </p>
                  ) : null}
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  className="shrink-0"
                  disabled={!linkDirectoryId || updateEntityContact.isPending || atContactLimit}
                  onClick={async () => {
                    if (!linkDirectoryId) return;
                    try {
                      await updateEntityContact.mutateAsync({
                        contactId: linkDirectoryId,
                        payload: { entityId: props.entityId },
                      });
                      setLinkDirectoryId("");
                    } catch (e) {
                      props.onError?.(apiErrorMessage(e) || "Could not link contact.");
                    }
                  }}
                >
                  {updateEntityContact.isPending ? "Linking…" : "Link to entity"}
                </Button>
              </div>
            ) : null}
            {detailRaw?.contacts?.length > 0 ? (
              <div className="space-y-3">
                {detailRaw.contacts.map((c: any) => (
                  <div key={c.id} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/50 p-3 dark:border-white/10 dark:bg-slate-900/50">
                    <div className="flex items-center gap-3">
                      <div className="flex size-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700 dark:bg-indigo-900 dark:text-indigo-300">
                        {c.firstName?.charAt(0) || "U"}
                      </div>
                      <div>
                        <p className="text-sm font-medium">
                          {c.firstName} {c.lastName}
                          {c.isPrimaryContact ? <Badge variant="secondary" className="ml-2 text-[10px]">Primary</Badge> : null}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {c.role || "No role"} • {c.email || "No email"} • {c.phone || "No phone"}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-end gap-1">
                      <Button variant="outline" size="sm" onClick={() => setEditContactId(c.id)}>
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        title="Unlink from this entity and keep the person in the firm directory"
                        disabled={updateEntityContact.isPending}
                        onClick={async () => {
                          if (
                            !window.confirm(
                              "Move this contact to firm directory only (unlink from this entity)? Their CRM row stays; ownership rows may need review.",
                            )
                          )
                            return;
                          try {
                            await updateEntityContact.mutateAsync({
                              contactId: c.id,
                              payload: { entityId: null },
                            });
                          } catch (e) {
                            props.onError?.(apiErrorMessage(e) || "Could not update contact.");
                          }
                        }}
                      >
                        To directory
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-destructive hover:bg-destructive/10"
                        disabled={deleteEntityContact.isPending}
                        onClick={() => {
                          if (
                            !window.confirm(
                              "Permanently delete this contact record from CRM? This cannot be undone. Same email may exist on other entities.",
                            )
                          )
                            return;
                          void deleteEntityContact.mutateAsync(c.id).catch(() => {});
                        }}
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground p-4 text-center border rounded-xl border-dashed">
                No contacts linked yet.
              </p>
            )}
            <Button
              variant="outline"
              className="mt-4 w-full"
              disabled={atContactLimit || createEntityContact.isPending}
              title={
                atContactLimit
                  ? "Individual entities support only one contact — edit or remove the existing one."
                  : undefined
              }
              onClick={() => {
                setAddFirstName("");
                setAddLastName("");
                setAddEmail("");
                setAddPhone("");
                setAddRole("Director");
                setOpenAddContact(true);
              }}
            >
              <Plus className="mr-2 size-4" /> Add new contact
            </Button>
          </CardContent>
        </Card>

        {/* Ownership Section */}
        <Card className="rounded-2xl border-slate-200 shadow-sm md:col-span-2 xl:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Landmark className="size-4 text-indigo-600" /> Ownership Structure
            </CardTitle>
            <CardDescription>Manage who owns shares or interests in this entity</CardDescription>
          </CardHeader>
          <CardContent>
            {detailRaw?.ownerships?.length > 0 ? (
              <div className="space-y-3">
                {detailRaw.ownerships.map((o: any) => (
                  <div key={o.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3 dark:border-white/10 dark:bg-slate-900/50">
                    <div>
                      <p className="text-sm font-medium">
                        {o.ownerContact ? `${o.ownerContact.firstName} ${o.ownerContact.lastName || ""}` : o.ownerEntity?.entityName}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {o.ownerContact ? "Individual Owner" : "Entity Owner"}
                      </p>
                    </div>
                    <div className="flex gap-4 text-xs tabular-nums text-muted-foreground">
                      <div>
                        <span className="font-medium text-foreground">
                          {o.percentage != null || o.ownershipPercentage != null
                            ? String(o.percentage ?? o.ownershipPercentage)
                            : "—"}
                          %
                        </span>{" "}
                        Ownership
                      </div>
                      {o.sharesHeld != null ? (
                        <div>
                          <span className="font-medium text-foreground">{o.sharesHeld}</span> Shares
                        </div>
                      ) : null}
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive hover:bg-destructive/10"
                      disabled={deleteEntityOwnership.isPending}
                      onClick={() => {
                        if (!window.confirm("Remove this ownership record?")) return;
                        void deleteEntityOwnership.mutateAsync(o.id).catch(() => {});
                      }}
                    >
                      Remove
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground p-4 text-center border rounded-xl border-dashed">
                No ownership records.
              </p>
            )}
            <Button
              variant="outline"
              className="mt-4 w-full"
              onClick={() => {
                setOwnType("CONTACT");
                setOwnContactId("");
                setOwnEntityId("");
                setOwnPct("");
                setOpenAddOwnership(true);
              }}
            >
              <Plus className="mr-2 size-4" /> Add owner
            </Button>
          </CardContent>
        </Card>

</div>

      <Dialog open={openAddContact} onOpenChange={setOpenAddContact}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add contact to this entity</DialogTitle>
            <DialogDescription>
              Creates a contact row linked to this entity. For directory-only people, use the CRM Contacts tab.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">First name *</label>
              <Input
                className="mt-1"
                value={addFirstName}
                onChange={(e) => setAddFirstName(e.target.value)}
                placeholder="First name"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Last name</label>
              <Input
                className="mt-1"
                value={addLastName}
                onChange={(e) => setAddLastName(e.target.value)}
                placeholder="Last name"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Email</label>
              <Input
                className="mt-1"
                type="email"
                value={addEmail}
                onChange={(e) => setAddEmail(e.target.value)}
                placeholder="email@example.com"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Phone</label>
              <Input
                className="mt-1"
                value={addPhone}
                onChange={(e) => setAddPhone(e.target.value)}
                placeholder="Phone"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Role</label>
              <SelectField className="mt-1" value={addRole} onChange={(e) => setAddRole(e.target.value)}>
                <option value="Director">Director</option>
                <option value="Shareholder">Shareholder</option>
                <option value="Secretary">Secretary</option>
                <option value="Public Officer">Public Officer</option>
                <option value="Trustee">Trustee</option>
                <option value="Beneficiary">Beneficiary</option>
                <option value="Employee">Employee</option>
                <option value="Accountant">Accountant</option>
                <option value="Other">Other</option>
              </SelectField>
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => setOpenAddContact(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={!addFirstName.trim() || createEntityContact.isPending}
              onClick={async () => {
                try {
                  await createEntityContact.mutateAsync({
                    entityId: props.entityId,
                    payload: {
                      firstName: addFirstName.trim(),
                      lastName: addLastName.trim() || undefined,
                      email: addEmail.trim() || undefined,
                      phone: addPhone.trim() || undefined,
                      role: addRole,
                    },
                  });
                  setOpenAddContact(false);
                } catch {
                  props.onError?.("Could not add contact. For individual entities, only one contact is allowed.");
                }
              }}
            >
              {createEntityContact.isPending ? "Adding…" : "Add contact"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={openAddOwnership} onOpenChange={setOpenAddOwnership}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add ownership</DialogTitle>
            <DialogDescription>Link a contact or another entity as an owner of this entity.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 py-2">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Owner type</label>
              <SelectField
                className="mt-1"
                value={ownType}
                onChange={(e) => setOwnType(e.target.value as "CONTACT" | "ENTITY")}
              >
                <option value="CONTACT">Contact (person)</option>
                <option value="ENTITY">Entity (company / trust)</option>
              </SelectField>
            </div>
            {ownType === "CONTACT" ? (
              <div>
                <label className="text-xs font-medium text-muted-foreground">
                  Contact (this entity or firm directory)
                </label>
                <SelectField
                  className="mt-1"
                  value={ownContactId}
                  onChange={(e) => setOwnContactId(e.target.value)}
                >
                  <option value="">Select contact…</option>
                  {ownershipContactOptions.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.label}
                    </option>
                  ))}
                </SelectField>
                {ownershipContactOptions.length === 0 ? (
                  <p className="mt-1 text-xs text-amber-700 dark:text-amber-300">
                    Add a contact to this entity or the firm directory first.
                  </p>
                ) : null}
              </div>
            ) : (
              <div>
                <label className="text-xs font-medium text-muted-foreground">Entity</label>
                <SelectField
                  className="mt-1"
                  value={ownEntityId}
                  onChange={(e) => setOwnEntityId(e.target.value)}
                >
                  <option value="">Select entity…</option>
                  {entityOptions
                    .filter((e: { id: string }) => e.id !== props.entityId)
                    .map((e: { id: string; entityName?: string }) => (
                      <option key={e.id} value={e.id}>
                        {crmEntityLabel(e)}
                      </option>
                    ))}
                </SelectField>
              </div>
            )}
            <div>
              <label className="text-xs font-medium text-muted-foreground">Ownership % (optional)</label>
              <Input
                className="mt-1"
                inputMode="decimal"
                value={ownPct}
                onChange={(e) => setOwnPct(e.target.value)}
                placeholder="e.g. 50"
              />
            </div>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" onClick={() => setOpenAddOwnership(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              disabled={
                addEntityOwnership.isPending ||
                (ownType === "CONTACT" && !ownContactId) ||
                (ownType === "ENTITY" && !ownEntityId)
              }
              onClick={async () => {
                const pct = ownPct.trim() ? Number.parseFloat(ownPct.replace(",", ".")) : undefined;
                try {
                  await addEntityOwnership.mutateAsync({
                    entityId: props.entityId,
                    body: {
                      ownerType: ownType,
                      ...(ownType === "CONTACT"
                        ? { ownerContactId: ownContactId }
                        : { ownerEntityId: ownEntityId }),
                      ...(pct != null && !Number.isNaN(pct) ? { percentage: pct } : {}),
                    },
                  });
                  setOpenAddOwnership(false);
                } catch {
                  props.onError?.("Could not add ownership.");
                }
              }}
            >
              {addEntityOwnership.isPending ? "Saving…" : "Add ownership"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ContactEditModal
        open={Boolean(editContactId)}
        onClose={() => setEditContactId(null)}
        contactId={editContactId}
        entityContextId={props.entityId}
      />

      <div className="flex flex-wrap justify-end gap-2 border-t pt-3">
        <Button type="button" variant="outline" onClick={props.onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={updateEntity.isPending}>
          {updateEntity.isPending ? "Saving…" : "Save all changes"}
        </Button>
      </div>
    </form>
  );
}
