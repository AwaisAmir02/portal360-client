"use client";

import { useEffect } from "react";
import type { Resolver } from "react-hook-form";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Building2, FileText, Landmark, MapPin } from "lucide-react";
import { useCrmEntities, useCrmEntityDetail } from "@/hooks/crm/use-crm";
import { useCrmMutations } from "@/hooks/crm/use-crm";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Button } from "@/components/ui/button";

type DetailRow = {
  id: string;
  entityName?: string;
  tradingName?: string | null;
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
  const { updateEntity } = useCrmMutations();
  const detail = raw as DetailRow | undefined;

  const form = useForm<EntityFormValues>({
    resolver: zodResolver(entityFormSchema) as Resolver<EntityFormValues>,
    defaultValues: undefined,
  });
  const entityTypeWatched = form.watch("entityType");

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
                <option value="Trust">Trust</option>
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
              <span className="mb-1 block text-[11px] font-medium text-muted-foreground">Notes</span>
              <textarea
                className="flex min-h-[88px] w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-[13px] text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30 dark:border-white/10 dark:bg-slate-900 dark:text-slate-100"
                placeholder="Internal notes for this entity"
                {...form.register("notes")}
              />
            </label>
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
            <Input className="md:col-span-2" placeholder="Client alert" {...form.register("clientAlert")} />
            <Input inputMode="numeric" placeholder="PAYG" {...form.register("payg")} />
            <Input type="date" placeholder="Incorporation Date" {...form.register("incorporationDate")} />
            <SelectField {...form.register("parentEntityId")}>
              <option value="">Parent Entity (optional)</option>
              {parentOptions.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.entityName}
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
      </div>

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
