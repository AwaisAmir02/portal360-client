"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PhoneInput } from "@/components/ui/phone-input";
import { CountrySelect } from "@/components/ui/country-select";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import {
  createEmptyEntityProfile,
  type EntityExtendedProfileV1,
} from "@/components/crm/modals/entity-client-form.types";
import { useCreateCrmLeadMutation, useUpdateCrmLeadMutation } from "@/hooks/use-crm-leads";
import { useCrmCustomFieldsQuery } from "@/hooks/use-crm-custom-fields";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { ChevronDown, Copy, Loader2, Plus } from "lucide-react";

const AU_STATES = ["", "NSW", "VIC", "QLD", "SA", "WA", "TAS", "NT", "ACT"] as const;

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-muted/10 p-4 dark:border-white/10">
      <h3 className="mb-3 text-base font-bold tracking-tight text-foreground">{title}</h3>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Labeled({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium text-foreground">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </label>
      {children}
    </div>
  );
}

function SelectField({
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className="relative">
      <select
        {...props}
        className={cn(
          "h-11 w-full appearance-none rounded-lg border border-border/60 bg-background px-3 pr-9 text-sm outline-none transition focus-visible:border-[#6366F1]/70 focus-visible:ring-2 focus-visible:ring-[#6366F1]/20",
          className,
        )}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
    </div>
  );
}

export function AddClientEntityWizard({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createLead = useCreateCrmLeadMutation();
  const updateLead = useUpdateCrmLeadMutation();
  const { data: leadCustomFields = [] } = useCrmCustomFieldsQuery("LEAD");
  const [mode, setMode] = React.useState<"invite" | "manual">("manual");
  const [manualTab, setManualTab] = React.useState<"entity" | "contacts" | "ownership">("entity");
  const [profile, setProfile] = React.useState<EntityExtendedProfileV1>(createEmptyEntityProfile);
  const [draftLeadId, setDraftLeadId] = React.useState<string | null>(null);
  const [lastDraftSavedAt, setLastDraftSavedAt] = React.useState<string | null>(null);
  const [customFieldValues, setCustomFieldValues] = React.useState<Record<string, string>>({});

  const [inviteEmail, setInviteEmail] = React.useState("");
  const [inviteCompany, setInviteCompany] = React.useState("");
  const [inviteNote, setInviteNote] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    createLead.reset();
    setMode("manual");
    setManualTab("entity");
    setProfile(createEmptyEntityProfile());
    setDraftLeadId(null);
    setLastDraftSavedAt(null);
    setCustomFieldValues({});
    setInviteEmail("");
    setInviteCompany("");
    setInviteNote("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const addEntitySlot = () => {
    setProfile((p) => {
      const n = (p.entitySlots?.length ?? 0) + 1;
      return {
        ...p,
        entitySlots: [
          ...(p.entitySlots ?? []),
          { id: crypto.randomUUID(), label: `Entity ${n}`, isPrimary: false },
        ],
      };
    });
  };

  /** Adds a slot whose label reflects the current entity name (UI-only until per-slot payloads exist). */
  const duplicateEntitySlot = () => {
    setProfile((p) => {
      const n = (p.entitySlots?.length ?? 0) + 1;
      const base = p.basic.entityName.trim() || "Entity";
      return {
        ...p,
        entitySlots: [
          ...(p.entitySlots ?? []),
          {
            id: crypto.randomUUID(),
            label: `${base} (copy ${n})`,
            isPrimary: false,
          },
        ],
      };
    });
  };

  const submitInvite = (e: React.FormEvent) => {
    e.preventDefault();
    const co = inviteCompany.trim();
    const em = inviteEmail.trim();
    if (!co || !em) return;
    createLead.mutate(
      {
        title: co,
        companyName: co,
        email: em,
        source: "Email invite",
        notes: inviteNote.trim() || undefined,
      },
      { onSuccess: () => onClose() },
    );
  };

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    const name = profile.basic.entityName.trim();
    const em = profile.basic.email.trim();
    if (!name || !em) return;
    const notes = [
      profile.basic.description.trim(),
      profile.ownership.notes.trim(),
    ]
      .filter(Boolean)
      .join("\n\n");
    const customFieldPayload = leadCustomFields
      .map((field) => {
        const raw = customFieldValues[field.id];
        if (raw == null || raw === "") return null;
        if (field.type === "NUMBER") {
          const num = Number(raw);
          return Number.isFinite(num) ? { fieldId: field.id, valueNumber: num } : null;
        }
        if (field.type === "BOOLEAN") {
          if (raw !== "true" && raw !== "false") return null;
          return { fieldId: field.id, valueBoolean: raw === "true" };
        }
        return { fieldId: field.id, valueString: raw };
      })
      .filter(Boolean) as Array<{
      fieldId: string;
      valueString?: string;
      valueNumber?: number;
      valueBoolean?: boolean;
    }>;

    const payload = {
      title: name,
      companyName: name,
      email: em,
      phone: profile.basic.phone.trim() || undefined,
      source: "Manual entity",
      notes: notes || undefined,
      extendedProfile: profile as Record<string, unknown>,
      customFieldValues: customFieldPayload,
      isDraft: false,
    };

    if (draftLeadId) {
      updateLead.mutate({ id: draftLeadId, patch: payload }, { onSuccess: () => onClose() });
      return;
    }
    createLead.mutate(payload, { onSuccess: () => onClose() });
  };

  React.useEffect(() => {
    if (!open || mode !== "manual") return;
    const name = profile.basic.entityName.trim();
    const em = profile.basic.email.trim();
    if (!name || !em) return;

    const notes = [profile.basic.description.trim(), profile.ownership.notes.trim()]
      .filter(Boolean)
      .join("\n\n");

    const customFieldPayload = leadCustomFields
      .map((field) => {
        const raw = customFieldValues[field.id];
        if (raw == null || raw === "") return null;
        if (field.type === "NUMBER") {
          const num = Number(raw);
          return Number.isFinite(num) ? { fieldId: field.id, valueNumber: num } : null;
        }
        if (field.type === "BOOLEAN") {
          if (raw !== "true" && raw !== "false") return null;
          return { fieldId: field.id, valueBoolean: raw === "true" };
        }
        return { fieldId: field.id, valueString: raw };
      })
      .filter(Boolean) as Array<{
      fieldId: string;
      valueString?: string;
      valueNumber?: number;
      valueBoolean?: boolean;
    }>;

    const timer = window.setTimeout(() => {
      if (!draftLeadId && !createLead.isPending) {
        createLead.mutate(
          {
            title: name,
            companyName: name,
            email: em,
            phone: profile.basic.phone.trim() || undefined,
            source: "Manual entity",
            notes: notes || undefined,
            extendedProfile: profile as Record<string, unknown>,
            customFieldValues: customFieldPayload,
            isDraft: true,
          },
          {
            onSuccess: (lead) => {
              setDraftLeadId(lead.id);
              setLastDraftSavedAt(new Date().toLocaleTimeString());
            },
          },
        );
        return;
      }
      if (draftLeadId && !updateLead.isPending) {
        updateLead.mutate(
          {
            id: draftLeadId,
            patch: {
              title: name,
              companyName: name,
              email: em,
              phone: profile.basic.phone.trim() || undefined,
              source: "Manual entity",
              notes: notes || undefined,
              extendedProfile: profile as Record<string, unknown>,
              customFieldValues: customFieldPayload,
              isDraft: true,
            },
          },
          { onSuccess: () => setLastDraftSavedAt(new Date().toLocaleTimeString()) },
        );
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [
    open,
    mode,
    profile,
    draftLeadId,
    leadCustomFields,
    customFieldValues,
    createLead,
    updateLead,
  ]);

  const errMsg = createLead.isError
    ? apiErrorMessage(createLead.error)
    : updateLead.isError
      ? apiErrorMessage(updateLead.error)
      : null;
  const isSaving = createLead.isPending || updateLead.isPending;
  const stepLabel =
    mode === "manual"
      ? manualTab === "entity"
        ? "Step 1 of 3 · Entity & registrations"
        : manualTab === "contacts"
          ? "Step 2 of 3 · Contacts"
          : "Step 3 of 3 · Ownership & review"
      : "Invite by email";

  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title="Add New Client"
      subtitle={stepLabel}
      maxWidth="max-w-5xl"
      bodyClassName="max-h-[78vh]"
      footer={
        mode === "invite" ? (
          <>
            <Button variant="outline" type="button" onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="invite-client-form"
              className="bg-[#6366F1] text-white hover:bg-[#5558E3]"
              disabled={isSaving || !inviteCompany.trim() || !inviteEmail.trim()}
            >
              {isSaving ? <Loader2 className="size-4 animate-spin" /> : "Send invitation"}
            </Button>
          </>
        ) : (
          <>
            <Button variant="outline" type="button" onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
            {manualTab !== "entity" ? (
              <Button
                type="button"
                variant="outline"
                onClick={() =>
                  setManualTab((t) => (t === "ownership" ? "contacts" : "entity"))
                }
              >
                Back
              </Button>
            ) : null}
            {manualTab !== "ownership" ? (
              <Button
                type="button"
                className="bg-[#6366F1] text-white hover:bg-[#5558E3]"
                onClick={() =>
                  setManualTab((t) => (t === "entity" ? "contacts" : "ownership"))
                }
              >
                Next
              </Button>
            ) : (
              <Button
                type="submit"
                form="manual-client-form"
                className="bg-[#6366F1] text-white hover:bg-[#5558E3]"
                disabled={
                  isSaving ||
                  !profile.basic.entityName.trim() ||
                  !profile.basic.email.trim()
                }
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    Saving…
                  </>
                ) : (
                  "Save client"
                )}
              </Button>
            )}
          </>
        )
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl border border-border/60 bg-muted/25 p-1 dark:border-white/10">
        <button
          type="button"
          className={cn(
            "rounded-lg px-3 py-2.5 text-sm font-medium transition",
            mode === "invite"
              ? "bg-white text-[#6366F1] shadow dark:bg-neutral-900"
              : "text-muted-foreground",
          )}
          onClick={() => setMode("invite")}
        >
          Invite by Email
        </button>
        <button
          type="button"
          className={cn(
            "rounded-lg px-3 py-2.5 text-sm font-medium transition",
            mode === "manual"
              ? "bg-white text-[#6366F1] shadow dark:bg-neutral-900"
              : "text-muted-foreground",
          )}
          onClick={() => setMode("manual")}
        >
          Manual Entity
        </button>
      </div>

      {errMsg ? (
        <p className="mb-4 rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {errMsg}
        </p>
      ) : null}

      {mode === "invite" ? (
        <form id="invite-client-form" className="space-y-4" onSubmit={submitInvite}>
          <Labeled label="Company / entity name" required>
            <Input
              value={inviteCompany}
              onChange={(e) => setInviteCompany(e.target.value)}
              placeholder="ABC Consulting Pty Ltd"
              required
            />
          </Labeled>
          <Labeled label="Email address" required>
            <Input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              required
            />
          </Labeled>
          <Labeled label="Message">
            <textarea
              value={inviteNote}
              onChange={(e) => setInviteNote(e.target.value)}
              rows={4}
              className="min-h-[100px] w-full rounded-lg border border-input bg-transparent px-3 py-2.5 text-sm dark:bg-input/30"
              placeholder="Invitation note…"
            />
          </Labeled>
        </form>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3 dark:border-white/10">
            <div>
              <p className="text-sm font-semibold text-foreground">Entity structure</p>
              <p className="text-xs text-muted-foreground">
                Managing {(profile.entitySlots?.length ?? 1)} entit{profile.entitySlots?.length === 1 ? "y" : "ies"}
              </p>
              {draftLeadId ? (
                <p className="mt-1 text-[11px] text-emerald-600">
                  Draft saved {lastDraftSavedAt ? `at ${lastDraftSavedAt}` : ""}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline" className="h-10" onClick={duplicateEntitySlot}>
                <Copy className="mr-1 size-3.5" /> Duplicate
              </Button>
              <Button type="button" size="sm" className="h-10 bg-[#6366F1] text-white" onClick={addEntitySlot}>
                <Plus className="mr-1 size-3.5" /> Add Entity
              </Button>
            </div>
          </div>
          <div className="mb-4 flex flex-wrap gap-2">
            {(profile.entitySlots ?? [{ id: "1", label: "Entity 1", isPrimary: true }]).map((s) => (
              <span
                key={s.id}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm",
                  s.isPrimary
                    ? "border-[#6366F1] bg-[#6366F1]/10 font-medium text-[#6366F1]"
                    : "border-border/60 bg-muted/30",
                )}
              >
                {s.label}
                {s.isPrimary ? (
                  <span className="rounded bg-[#6366F1]/20 px-1.5 text-[10px] font-bold uppercase">Primary</span>
                ) : null}
              </span>
            ))}
          </div>

          <div className="mb-4 flex flex-wrap gap-1 rounded-lg border border-border/60 bg-muted/15 p-1 dark:border-white/10">
            {(
              [
                ["entity", "Entity data"],
                ["contacts", "Contacts"],
                ["ownership", "Ownership"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={cn(
                  "rounded-md px-3 py-2 text-sm font-medium transition",
                  manualTab === id ? "bg-[#6366F1] text-white shadow" : "text-muted-foreground hover:bg-background/80",
                )}
                onClick={() => setManualTab(id)}
              >
                {label}
              </button>
            ))}
          </div>

          <form id="manual-client-form" className="space-y-4" onSubmit={submitManual}>
            {manualTab === "entity" ? (
              <>
                <Section title="Basic information">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Labeled label="Entity Name" required>
                      <Input
                        value={profile.basic.entityName}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            basic: { ...p.basic, entityName: e.target.value },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="Trading Name">
                      <Input
                        placeholder="e.g., ABC Consulting"
                        value={profile.basic.tradingName}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            basic: { ...p.basic, tradingName: e.target.value },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="Entity Type" required>
                      <SelectField
                        value={profile.basic.entityType}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            basic: { ...p.basic, entityType: e.target.value },
                          }))
                        }
                      >
                        <option value="Company">Company</option>
                        <option value="Trust">Trust</option>
                        <option value="Partnership">Partnership</option>
                        <option value="Sole trader">Sole trader</option>
                      </SelectField>
                    </Labeled>
                    <Labeled label="Company Category" required>
                      <SelectField
                        value={profile.basic.companyCategory}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            basic: { ...p.basic, companyCategory: e.target.value },
                          }))
                        }
                      >
                        <option>Pty Ltd (Proprietary Limited)</option>
                        <option>Public company</option>
                        <option>Incorporated association</option>
                        <option>Other</option>
                      </SelectField>
                    </Labeled>
                    <Labeled label="Email" required>
                      <Input
                        type="email"
                        value={profile.basic.email}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            basic: { ...p.basic, email: e.target.value },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="Phone">
                      <PhoneInput
                        value={profile.basic.phone}
                        onChange={(val) =>
                          setProfile((p) => ({
                            ...p,
                            basic: { ...p.basic, phone: val },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="Currency">
                      <SelectField
                        value={profile.basic.currency}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            basic: { ...p.basic, currency: e.target.value },
                          }))
                        }
                      >
                        <option>AUD</option>
                        <option>USD</option>
                        <option>NZD</option>
                        <option>GBP</option>
                      </SelectField>
                    </Labeled>
                  </div>
                  <Labeled label="Description">
                    <textarea
                      rows={3}
                      placeholder="Description of the entity…"
                      value={profile.basic.description}
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          basic: { ...p.basic, description: e.target.value },
                        }))
                      }
                      className="min-h-[88px] w-full rounded-lg border border-input bg-transparent px-3 py-2.5 text-sm dark:bg-input/30"
                    />
                  </Labeled>
                </Section>

                <Section title="Business numbers">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Labeled label="ABN">
                      <Input
                        value={profile.businessNumbers.abn}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            businessNumbers: { ...p.businessNumbers, abn: e.target.value },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="ACN">
                      <Input
                        value={profile.businessNumbers.acn}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            businessNumbers: { ...p.businessNumbers, acn: e.target.value },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="TFN">
                      <Input
                        value={profile.businessNumbers.tfn}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            businessNumbers: { ...p.businessNumbers, tfn: e.target.value },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="PAYG">
                      <Input
                        value={profile.businessNumbers.payg}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            businessNumbers: { ...p.businessNumbers, payg: e.target.value },
                          }))
                        }
                      />
                    </Labeled>
                  </div>
                </Section>

                <Section title="Company details & share structure">
                  <Labeled label="Incorporation Date">
                    <Input
                      type="date"
                      value={profile.companyDetails.incorporationDate}
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          companyDetails: {
                            ...p.companyDetails,
                            incorporationDate: e.target.value,
                          },
                        }))
                      }
                    />
                  </Labeled>
                  <p className="text-sm font-medium text-foreground">Share classes</p>
                  {profile.companyDetails.shareClasses.map((row, idx) => (
                    <div
                      key={idx}
                      className="grid gap-2 rounded-lg border border-border/40 p-3 sm:grid-cols-3 dark:border-white/10"
                    >
                      <Labeled label="Share class">
                        <Input
                          value={row.shareClass}
                          onChange={(e) => {
                            const next = [...profile.companyDetails.shareClasses];
                            next[idx] = { ...next[idx], shareClass: e.target.value };
                            setProfile((p) => ({
                              ...p,
                              companyDetails: { ...p.companyDetails, shareClasses: next },
                            }));
                          }}
                        />
                      </Labeled>
                      <Labeled label="Total shares">
                        <Input
                          value={row.totalShares}
                          onChange={(e) => {
                            const next = [...profile.companyDetails.shareClasses];
                            next[idx] = { ...next[idx], totalShares: e.target.value };
                            setProfile((p) => ({
                              ...p,
                              companyDetails: { ...p.companyDetails, shareClasses: next },
                            }));
                          }}
                        />
                      </Labeled>
                      <Labeled label="Paid-up value ($)">
                        <Input
                          value={row.paidUpValue}
                          onChange={(e) => {
                            const next = [...profile.companyDetails.shareClasses];
                            next[idx] = { ...next[idx], paidUpValue: e.target.value };
                            setProfile((p) => ({
                              ...p,
                              companyDetails: { ...p.companyDetails, shareClasses: next },
                            }));
                          }}
                        />
                      </Labeled>
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      setProfile((p) => ({
                        ...p,
                        companyDetails: {
                          ...p.companyDetails,
                          shareClasses: [
                            ...p.companyDetails.shareClasses,
                            { shareClass: "", totalShares: "", paidUpValue: "" },
                          ],
                        },
                      }))
                    }
                  >
                    <Plus className="mr-1 size-3.5" /> Add share class
                  </Button>
                </Section>

                <Section title="Registered address">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Labeled label="Street address">
                      <Input
                        value={profile.registeredAddress.street}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            registeredAddress: {
                              ...p.registeredAddress,
                              street: e.target.value,
                            },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="Suburb">
                      <Input
                        value={profile.registeredAddress.suburb}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            registeredAddress: {
                              ...p.registeredAddress,
                              suburb: e.target.value,
                            },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="State">
                      <SelectField
                        value={profile.registeredAddress.state}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            registeredAddress: {
                              ...p.registeredAddress,
                              state: e.target.value,
                            },
                          }))
                        }
                      >
                        {AU_STATES.map((s) => (
                          <option key={s || "—"} value={s}>
                            {s || "Select state"}
                          </option>
                        ))}
                      </SelectField>
                    </Labeled>
                    <Labeled label="Postcode">
                      <Input
                        value={profile.registeredAddress.postcode}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            registeredAddress: {
                              ...p.registeredAddress,
                              postcode: e.target.value,
                            },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="Country">
                      <CountrySelect
                        value={profile.registeredAddress.country}
                        onChange={(val) =>
                          setProfile((p) => ({
                            ...p,
                            registeredAddress: {
                              ...p.registeredAddress,
                              country: val,
                            },
                          }))
                        }
                      />
                    </Labeled>
                  </div>
                </Section>

                <Section title="Financial year">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Labeled label="Start date">
                      <Input
                        type="date"
                        value={profile.financialYear.start}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            financialYear: { ...p.financialYear, start: e.target.value },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="End date">
                      <Input
                        type="date"
                        value={profile.financialYear.end}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            financialYear: { ...p.financialYear, end: e.target.value },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="Type">
                      <SelectField
                        className="sm:col-span-2"
                        value={profile.financialYear.type}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            financialYear: { ...p.financialYear, type: e.target.value },
                          }))
                        }
                      >
                        <option>Standard (1 Jul – 30 Jun)</option>
                        <option>Calendar year</option>
                        <option>Custom</option>
                      </SelectField>
                    </Labeled>
                  </div>
                </Section>

                <Section title="Bank details">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Labeled label="Bank name">
                      <Input
                        value={profile.bank.bankName}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            bank: { ...p.bank, bankName: e.target.value },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="Account name">
                      <Input
                        value={profile.bank.accountName}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            bank: { ...p.bank, accountName: e.target.value },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="BSB">
                      <Input
                        value={profile.bank.bsb}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            bank: { ...p.bank, bsb: e.target.value },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="Account number">
                      <Input
                        value={profile.bank.accountNumber}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            bank: { ...p.bank, accountNumber: e.target.value },
                          }))
                        }
                      />
                    </Labeled>
                  </div>
                </Section>

                <Section title="Registrations">
                  <div className="flex flex-wrap gap-4">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-4 accent-[#6366F1]"
                        checked={profile.registrations.bas}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            registrations: { ...p.registrations, bas: e.target.checked },
                          }))
                        }
                      />
                      BAS registration
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-4 accent-[#6366F1]"
                        checked={profile.registrations.payrollTax}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            registrations: {
                              ...p.registrations,
                              payrollTax: e.target.checked,
                            },
                          }))
                        }
                      />
                      Payroll tax registration
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-4 accent-[#6366F1]"
                        checked={profile.registrations.workCover}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            registrations: {
                              ...p.registrations,
                              workCover: e.target.checked,
                            },
                          }))
                        }
                      />
                      WorkCover registration
                    </label>
                  </div>
                  <p className="text-sm font-medium">ASIC registration</p>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <Labeled label="Registration date">
                      <Input
                        type="date"
                        value={profile.registrations.asic.registrationDate}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            registrations: {
                              ...p.registrations,
                              asic: {
                                ...p.registrations.asic,
                                registrationDate: e.target.value,
                              },
                            },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="Last renewal">
                      <Input
                        type="date"
                        value={profile.registrations.asic.lastRenewal}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            registrations: {
                              ...p.registrations,
                              asic: {
                                ...p.registrations.asic,
                                lastRenewal: e.target.value,
                              },
                            },
                          }))
                        }
                      />
                    </Labeled>
                    <Labeled label="Next renewal">
                      <Input
                        type="date"
                        value={profile.registrations.asic.nextRenewal}
                        onChange={(e) =>
                          setProfile((p) => ({
                            ...p,
                            registrations: {
                              ...p.registrations,
                              asic: {
                                ...p.registrations.asic,
                                nextRenewal: e.target.value,
                              },
                            },
                          }))
                        }
                      />
                    </Labeled>
                  </div>
                </Section>

                <Section title="Custom fields">
                  <p className="text-sm text-muted-foreground">
                    Dynamic lead properties for this workspace.
                  </p>
                  {leadCustomFields.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      No dynamic custom fields configured yet.
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {leadCustomFields.map((field) => (
                        <Labeled key={field.id} label={field.label}>
                          {field.type === "BOOLEAN" ? (
                            <SelectField
                              value={customFieldValues[field.id] ?? ""}
                              onChange={(e) =>
                                setCustomFieldValues((prev) => ({
                                  ...prev,
                                  [field.id]: e.target.value,
                                }))
                              }
                            >
                              <option value="">Select</option>
                              <option value="true">Yes</option>
                              <option value="false">No</option>
                            </SelectField>
                          ) : field.type === "DROPDOWN" ? (
                            <SelectField
                              value={customFieldValues[field.id] ?? ""}
                              onChange={(e) =>
                                setCustomFieldValues((prev) => ({
                                  ...prev,
                                  [field.id]: e.target.value,
                                }))
                              }
                            >
                              <option value="">Select</option>
                              {Array.isArray((field.options as { options?: Array<{ label?: string; value?: string }> } | null)?.options)
                                ? ((field.options as { options?: Array<{ label?: string; value?: string }> }).options ?? []).map((opt) => {
                                    const val = opt.value ?? "";
                                    const lbl = opt.label ?? val;
                                    return (
                                      <option key={val || lbl} value={val}>
                                        {lbl}
                                      </option>
                                    );
                                  })
                                : null}
                            </SelectField>
                          ) : (
                            <Input
                              type={field.type === "NUMBER" ? "number" : "text"}
                              value={customFieldValues[field.id] ?? ""}
                              onChange={(e) =>
                                setCustomFieldValues((prev) => ({
                                  ...prev,
                                  [field.id]: e.target.value,
                                }))
                              }
                              placeholder={field.type === "NUMBER" ? "0" : "Enter value"}
                            />
                          )}
                        </Labeled>
                      ))}
                    </div>
                  )}
                </Section>
              </>
            ) : null}

            {manualTab === "contacts" ? (
              <Section title="Contact persons">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Labeled label="Primary contact name">
                    <Input
                      value={profile.contacts.primaryName}
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          contacts: { ...p.contacts, primaryName: e.target.value },
                        }))
                      }
                    />
                  </Labeled>
                  <Labeled label="Primary email">
                    <Input
                      type="email"
                      value={profile.contacts.primaryEmail}
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          contacts: { ...p.contacts, primaryEmail: e.target.value },
                        }))
                      }
                    />
                  </Labeled>
                  <Labeled label="Primary phone">
                    <Input
                      value={profile.contacts.primaryPhone}
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          contacts: { ...p.contacts, primaryPhone: e.target.value },
                        }))
                      }
                    />
                  </Labeled>
                  <Labeled label="Billing email">
                    <Input
                      type="email"
                      value={profile.contacts.billingEmail}
                      onChange={(e) =>
                        setProfile((p) => ({
                          ...p,
                          contacts: { ...p.contacts, billingEmail: e.target.value },
                        }))
                      }
                    />
                  </Labeled>
                </div>
              </Section>
            ) : null}

            {manualTab === "ownership" ? (
              <Section title="Ownership & internal notes">
                <Labeled label="Notes for your team">
                  <textarea
                    rows={5}
                    value={profile.ownership.notes}
                    onChange={(e) =>
                      setProfile((p) => ({
                        ...p,
                        ownership: { ...p.ownership, notes: e.target.value },
                      }))
                    }
                    className="min-h-[120px] w-full rounded-lg border border-input bg-transparent px-3 py-2.5 text-sm dark:bg-input/30"
                    placeholder="Access, billing owner, handover…"
                  />
                </Labeled>
                <p className="text-sm text-muted-foreground">
                  Saving stores the full profile (including ABN, bank, custom fields) on the CRM lead as{" "}
                  <code className="rounded bg-muted px-1 text-xs">extendedProfile</code>.
                </p>
              </Section>
            ) : null}
          </form>
        </>
      )}
    </CrmModalShell>
  );
}
