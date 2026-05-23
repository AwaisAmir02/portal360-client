import * as React from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { SelectField } from "@/components/ui/select-field";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { useQueryClient } from "@tanstack/react-query";
import { useCrmDirectoryContacts, useCrmEntities, useCrmContactProfile, useCrmMutations } from "@/hooks/crm/use-crm";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { TagDropdownSelector } from "@/components/tags/TagDropdownSelector";
import { TagPill } from "@/components/tags/TagPill";
import { useTags } from "@/hooks/use-tags";
import { qk } from "@/lib/query-keys";
import {
  Loader2, ShieldCheck, User2, MapPin, Briefcase, FileBadge,
  LockKeyhole, Heart, Globe, Settings, FileCheck,
} from "lucide-react";
import { type CrmContactV2 } from "@/lib/crm/types";
import {
  buildContactUpdatePayload,
  portalPasswordRequired,
} from "@/lib/crm/contact-update-payload";
import { apiErrorMessage } from "@/lib/api-client";
import { isPlanLimitError } from "@/lib/limit-errors";
import { usePlanUpgradeModal } from "@/hooks/use-plan-upgrade-modal";
import { VerifimeContactKycPanel } from "@/components/crm/verifime/VerifimeContactKycPanel";

interface ContactEditModalProps {
  open: boolean;
  onClose: () => void;
  contactId: string | null;
  /** When editing from an entity screen, refetch that entity after save. */
  entityContextId?: string | null;
}

export function ContactEditModal({ open, onClose, contactId, entityContextId }: ContactEditModalProps) {
  const qc = useQueryClient();
  const { data: session } = usePortalSession();
  const { role } = derivePortalLabels(session);
  const isStaff = role === "USER" || role === "ADMIN";
  const { data: directoryRows = [] } = useCrmDirectoryContacts(isStaff);
  const [activeTab, setActiveTab] = React.useState("identity");
  React.useEffect(() => {
    if (open) setActiveTab("identity");
  }, [open, contactId]);
  const { data: entitiesData } = useCrmEntities();
  const entities = entitiesData?.rows ?? [];
  const { updateEntityContact } = useCrmMutations();
  const { handlePlanLimitError, PlanUpgradeModal: planUpgradeModal } = usePlanUpgradeModal();
  const needProfile =
    Boolean(open && contactId) &&
    !entities.some((e: any) => e.contacts?.some((x: any) => x.id === contactId));
  const { data: profileData, isLoading: profileLoading } = useCrmContactProfile(
    needProfile ? contactId ?? undefined : undefined,
  );

  const contactFromList = React.useMemo(() => {
    if (!contactId) return null;
    for (const e of entities as any[]) {
      const c = e.contacts?.find((x: any) => x.id === contactId);
      if (c) return c as Partial<CrmContactV2>;
    }
    return null;
  }, [entities, contactId]);

  const contactFromProfile = React.useMemo(() => {
    if (!contactId || !profileData?.memberships?.length) return null;
    const row = profileData.memberships.find((m) => m.id === contactId);
    if (!row) return null;
    return {
      id: row.id,
      firstName: row.firstName,
      lastName: row.lastName,
      email: row.email,
      phone: row.phone,
      role: row.role,
      notes: row.notes,
      tfn: row.tfn,
      din: row.din,
      isPrimaryContact: row.isPrimaryContact,
      hasPortalAccess: row.hasPortalAccess,
    } as Partial<CrmContactV2>;
  }, [contactId, profileData]);

  const contact = contactFromList ?? contactFromProfile;

  const [formData, setFormData] = React.useState<Partial<CrmContactV2>>({});
  /** Never loaded from API — only sent on save when portal access is enabled. */
  const [portalPasswordDraft, setPortalPasswordDraft] = React.useState("");
  const [hadPortalAccess, setHadPortalAccess] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  const [selectedTagIds, setSelectedTagIds] = React.useState<string[]>([]);
  React.useEffect(() => {
    const contactTags = (contact as any)?.tags;
    if (contactTags) {
      setSelectedTagIds(contactTags.map((t: any) => t.tagId || t.tag?.id).filter(Boolean));
    } else {
      setSelectedTagIds([]);
    }
  }, [contact]);

  const { data: allTags = [] } = useTags("CRM_CONTACT");
  const selectedTags = allTags.filter((t) => selectedTagIds.includes(t.id));

  React.useEffect(() => {
    if (contact) {
      setFormData(contact);
      setHadPortalAccess(Boolean(contact.hasPortalAccess));
    } else {
      setFormData({});
      setHadPortalAccess(false);
    }
  }, [contact]);

  React.useEffect(() => {
    if (!open) {
      setPortalPasswordDraft("");
      setSaveError(null);
    }
  }, [open]);

  const handleChange = (field: keyof CrmContactV2, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const spouseContactOptions = React.useMemo(() => {
    const out: { id: string; label: string }[] = [];
    const seen = new Set<string>();
    for (const e of entities as any[]) {
      for (const c of e.contacts ?? []) {
        if (!c?.id || c.id === contactId || seen.has(c.id)) continue;
        seen.add(c.id);
        const name = `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || c.email || "Contact";
        out.push({
          id: c.id,
          label: `${name} · ${String(e.entityName ?? "Entity").trim() || "Entity"}`,
        });
      }
    }
    if (isStaff) {
      for (const c of directoryRows as any[]) {
        if (!c?.id || c.id === contactId || seen.has(c.id)) continue;
        seen.add(c.id);
        const name = `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || c.email || "Contact";
        out.push({ id: c.id, label: `${name} · Directory` });
      }
    }
    const cur = formData.spouseContactId;
    if (cur && !seen.has(cur)) {
      out.push({
        id: cur,
        label: "Currently linked contact (not in directory — link kept on save)",
      });
    }
    return out.sort((a, b) => a.label.localeCompare(b.label));
  }, [entities, directoryRows, contactId, isStaff, formData.spouseContactId]);

  const handleSave = async () => {
    if (!contactId) return;
    setSaveError(null);
    if (formData.hasPortalAccess && !String(formData.email ?? "").trim()) {
      setSaveError("Portal access needs a login email. Enter it below under “Portal login”, or on the Contact tab.");
      setActiveTab("practice");
      return;
    }
    if (
      portalPasswordRequired(
        Boolean(formData.hasPortalAccess),
        hadPortalAccess,
        portalPasswordDraft,
      )
    ) {
      setSaveError(
        "Enter a portal password the first time you enable access (or turn off portal access and save).",
      );
      setActiveTab("practice");
      return;
    }
    try {
      const payload = buildContactUpdatePayload(formData, {
        portalPasswordDraft,
        hadPortalAccess,
      });
      await updateEntityContact.mutateAsync({ contactId, payload });
      setPortalPasswordDraft("");
      if (entityContextId) {
        await qc.invalidateQueries({ queryKey: qk.crmEntityDetail(entityContextId) });
      }
      onClose();
    } catch (err) {
      if (handlePlanLimitError(err)) return;
      setSaveError(apiErrorMessage(err) || "Could not save contact.");
    }
  };

  const triggerCls =
    "data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-indigo-500 rounded-none h-12 gap-1.5 shrink-0 px-3 text-sm";

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="flex h-[92vh] w-full max-w-[calc(100%-1rem)] flex-col gap-0 overflow-hidden bg-background p-0 sm:max-w-7xl xl:max-w-[90rem] 2xl:max-w-[min(96rem,96vw)]">
        <DialogHeader className="px-6 py-4 border-b border-border/60 bg-muted/20">
          <DialogTitle className="text-xl">
            {profileLoading && needProfile
              ? "Loading contact…"
              : contact
                ? `Edit Contact: ${contact.firstName} ${contact.lastName || ""}`
                : "Edit Contact"}
          </DialogTitle>
          <DialogDescription>
            Manage full identity, tax, employment, residency, family, KYC, and engagement records.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="flex flex-col h-full">
            <div className="px-6 border-b border-border/60 bg-muted/10">
              <TabsList className="bg-transparent border-none p-0 h-12 w-full justify-start gap-0 overflow-x-auto">
                <TabsTrigger value="identity" className={triggerCls}>
                  <User2 className="size-4" /> Identity
                </TabsTrigger>
                <TabsTrigger value="tax" className={triggerCls}>
                  <FileBadge className="size-4" /> Tax &amp; Govt
                </TabsTrigger>
                <TabsTrigger value="contact" className={triggerCls}>
                  <MapPin className="size-4" /> Contact
                </TabsTrigger>
                <TabsTrigger value="employment" className={triggerCls}>
                  <Briefcase className="size-4" /> Employment
                </TabsTrigger>
                <TabsTrigger value="residency" className={triggerCls}>
                  <Globe className="size-4" /> Residency
                </TabsTrigger>
                <TabsTrigger value="family" className={triggerCls}>
                  <Heart className="size-4" /> Family
                </TabsTrigger>
                <TabsTrigger value="kyc" className={triggerCls}>
                  <ShieldCheck className="size-4" /> KYC / AML
                </TabsTrigger>
                <TabsTrigger value="practice" className={triggerCls}>
                  <Settings className="size-4" /> Practice
                  <span className="ml-1 rounded bg-amber-100 px-1 py-0.5 text-[9px] font-bold uppercase text-amber-700 dark:bg-amber-500/20 dark:text-amber-300">
                    Staff
                  </span>
                </TabsTrigger>
                <TabsTrigger value="engagement" className={triggerCls}>
                  <FileCheck className="size-4" /> Engagement
                </TabsTrigger>
              </TabsList>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-muted/5 dark:bg-transparent">

              {/* ── IDENTITY ── */}
              <TabsContent value="identity" className="mt-0 space-y-6">
                <div className="rounded-lg border border-indigo-200/60 bg-indigo-50/60 px-4 py-3 text-sm dark:border-indigo-500/25 dark:bg-indigo-950/40">
                  <p className="font-medium text-foreground">Client portal login</p>
                  <p className="mt-1 text-muted-foreground">
                    Open{" "}
                    <button
                      type="button"
                      className="font-semibold text-indigo-600 underline underline-offset-2 hover:text-indigo-700 dark:text-indigo-400"
                      onClick={() => setActiveTab("practice")}
                    >
                      Practice
                    </button>{" "}
                    → enable <strong>Client Portal Access</strong> → <strong>Save Changes</strong>. Email lives on the{" "}
                    <button
                      type="button"
                      className="font-semibold text-indigo-600 underline underline-offset-2 hover:text-indigo-700 dark:text-indigo-400"
                      onClick={() => setActiveTab("contact")}
                    >
                      Contact
                    </button>{" "}
                    tab. If login still fails, open this entity in CRM and press <strong>Sync portal</strong> next to the contact.
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-x-6 gap-y-4">
                  <div className="space-y-1.5">
                    <Label>Title</Label>
                    <SelectField value={formData.title || ""} onChange={(e) => handleChange("title", e.target.value)}>
                      <option value="">None</option>
                      <option value="Mr">Mr</option>
                      <option value="Mrs">Mrs</option>
                      <option value="Ms">Ms</option>
                      <option value="Miss">Miss</option>
                      <option value="Dr">Dr</option>
                      <option value="Prof">Prof</option>
                      <option value="Rev">Rev</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label>First Name <span className="text-red-500">*</span></Label>
                    <Input value={formData.firstName || ""} onChange={(e) => handleChange("firstName", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Middle Name</Label>
                    <Input value={formData.middleName || ""} onChange={(e) => handleChange("middleName", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Last Name <span className="text-red-500">*</span></Label>
                    <Input value={formData.lastName || ""} onChange={(e) => handleChange("lastName", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Preferred Name</Label>
                    <Input value={formData.preferredName || ""} onChange={(e) => handleChange("preferredName", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Former / Maiden Name</Label>
                    <Input value={formData.formerName || ""} onChange={(e) => handleChange("formerName", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Suffix</Label>
                    <SelectField value={formData.suffix || ""} onChange={(e) => handleChange("suffix", e.target.value)}>
                      <option value="">None</option>
                      <option value="Jr">Jr</option>
                      <option value="Sr">Sr</option>
                      <option value="II">II</option>
                      <option value="III">III</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Gender</Label>
                    <SelectField value={formData.gender || ""} onChange={(e) => handleChange("gender", e.target.value)}>
                      <option value="">Select...</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Non-binary">Non-binary</option>
                      <option value="Prefer not to say">Prefer not to say</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Date of Birth</Label>
                    <Input
                      type="date"
                      value={formData.dateOfBirth?.split("T")[0] || ""}
                      onChange={(e) => handleChange("dateOfBirth", e.target.value ? new Date(e.target.value).toISOString() : null)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Place of Birth</Label>
                    <Input value={formData.placeOfBirth || ""} onChange={(e) => handleChange("placeOfBirth", e.target.value)} />
                  </div>
                </div>
                <div className="rounded-lg border border-rose-200/60 bg-rose-50/40 p-4 dark:border-rose-500/20 dark:bg-rose-500/5">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-400">Deceased</p>
                  <div className="flex flex-wrap items-center gap-6">
                    <div className="flex items-center gap-3">
                      <Switch
                        checked={formData.deceasedFlag || false}
                        onCheckedChange={(v) => handleChange("deceasedFlag", v)}
                      />
                      <Label>Mark as Deceased</Label>
                    </div>
                    {formData.deceasedFlag && (
                      <div className="space-y-1.5">
                        <Label>Date of Death</Label>
                        <Input
                          type="date"
                          className="w-44"
                          value={formData.dateOfDeath?.split("T")[0] || ""}
                          onChange={(e) => handleChange("dateOfDeath", e.target.value ? new Date(e.target.value).toISOString() : null)}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>

              {/* ── TAX & GOVT ── */}
              <TabsContent value="tax" className="mt-0 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-2">
                      TFN <LockKeyhole className="size-3 text-muted-foreground" />
                      <span className="text-[10px] font-normal text-muted-foreground">(Tax File Number — masked)</span>
                    </Label>
                    <Input
                      type="password"
                      value={formData.tfn || ""}
                      onChange={(e) => handleChange("tfn", e.target.value)}
                      placeholder="••••••••"
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-2">
                      DIN <LockKeyhole className="size-3 text-muted-foreground" />
                      <span className="text-[10px] font-normal text-muted-foreground">(Director ID — masked)</span>
                    </Label>
                    <Input
                      type="password"
                      value={formData.din || ""}
                      onChange={(e) => handleChange("din", e.target.value)}
                      placeholder="••••••••"
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>ABN</Label>
                    <Input
                      value={formData.abn || ""}
                      onChange={(e) => handleChange("abn", e.target.value)}
                      placeholder="11 digit ABN"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Tax Residency Status</Label>
                    <SelectField value={formData.taxResidencyStatus || ""} onChange={(e) => handleChange("taxResidencyStatus", e.target.value)}>
                      <option value="">Select...</option>
                      <option value="Australian Resident">Australian Resident</option>
                      <option value="Foreign Resident">Foreign Resident</option>
                      <option value="Working Holiday Maker">Working Holiday Maker</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Country of Tax Residency</Label>
                    <Input
                      value={formData.countryOfTaxResidency || ""}
                      onChange={(e) => handleChange("countryOfTaxResidency", e.target.value)}
                      placeholder="e.g. Australia"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Foreign Tax ID Number</Label>
                    <Input value={formData.foreignTaxIdNumber || ""} onChange={(e) => handleChange("foreignTaxIdNumber", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Medicare Levy Exemption</Label>
                    <SelectField value={formData.medicareLevyExemption || ""} onChange={(e) => handleChange("medicareLevyExemption", e.target.value)}>
                      <option value="">None</option>
                      <option value="Full">Full Exemption</option>
                      <option value="Half">Half Exemption</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Medicare Exemption Reason</Label>
                    <Input
                      value={formData.medicareLevyExemptionReason || ""}
                      onChange={(e) => handleChange("medicareLevyExemptionReason", e.target.value)}
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-4">
                    <Switch checked={formData.helpHecsFlag || false} onCheckedChange={(v) => handleChange("helpHecsFlag", v)} />
                    <Label>HELP / HECS Debt</Label>
                  </div>
                  <div className="flex items-center gap-3 pt-4">
                    <Switch
                      checked={formData.financialSupplementDebt || false}
                      onCheckedChange={(v) => handleChange("financialSupplementDebt", v)}
                    />
                    <Label>Financial Supplement Debt</Label>
                  </div>
                </div>
              </TabsContent>

              {/* ── CONTACT & ADDRESS ── */}
              <TabsContent value="contact" className="mt-0 space-y-8">
                <div>
                  <h4 className="mb-3 border-b pb-2 text-sm font-semibold">Contact Details</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    <div className="space-y-1.5">
                      <Label>Primary Email <span className="text-red-500">*</span></Label>
                      <Input value={formData.email || ""} onChange={(e) => handleChange("email", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Secondary Email</Label>
                      <Input value={formData.emailSecondary || ""} onChange={(e) => handleChange("emailSecondary", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Mobile</Label>
                      <Input value={formData.phone || ""} onChange={(e) => handleChange("phone", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Home Phone</Label>
                      <Input value={formData.phoneHome || ""} onChange={(e) => handleChange("phoneHome", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Work Phone</Label>
                      <Input value={formData.phoneWork || ""} onChange={(e) => handleChange("phoneWork", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Preferred Contact Method</Label>
                      <SelectField value={formData.preferredContactMethod || ""} onChange={(e) => handleChange("preferredContactMethod", e.target.value)}>
                        <option value="">Any</option>
                        <option value="Email">Email</option>
                        <option value="Mobile">Mobile</option>
                        <option value="Phone">Phone</option>
                        <option value="Post">Post</option>
                      </SelectField>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Preferred Contact Time</Label>
                      <SelectField value={formData.preferredContactTime || ""} onChange={(e) => handleChange("preferredContactTime", e.target.value)}>
                        <option value="">Any time</option>
                        <option value="Morning">Morning (8am – 12pm)</option>
                        <option value="Business hours">Business hours (9am – 5pm)</option>
                        <option value="Afternoon">Afternoon (12pm – 5pm)</option>
                        <option value="Evening">Evening (after 5pm)</option>
                      </SelectField>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap items-center gap-6">
                    <div className="flex items-center gap-3">
                      <Switch
                        checked={formData.doNotContact || false}
                        onCheckedChange={(v) => handleChange("doNotContact", v)}
                      />
                      <Label className="text-rose-700 dark:text-rose-400">Do Not Contact</Label>
                    </div>
                    {formData.doNotContact && (
                      <div className="min-w-[220px] flex-1 space-y-1.5">
                        <Label>Reason</Label>
                        <Input
                          value={formData.doNotContactReason || ""}
                          onChange={(e) => handleChange("doNotContactReason", e.target.value)}
                          placeholder="e.g. Deceased — do not contact"
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h4 className="mb-3 border-b pb-2 text-sm font-semibold">Residential Address</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    <div className="col-span-full space-y-1.5">
                      <Label>Street</Label>
                      <Input value={formData.residentialStreet || ""} onChange={(e) => handleChange("residentialStreet", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Suburb</Label>
                      <Input value={formData.residentialSuburb || ""} onChange={(e) => handleChange("residentialSuburb", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>State</Label>
                      <SelectField value={formData.residentialState || ""} onChange={(e) => handleChange("residentialState", e.target.value)}>
                        <option value="">Select...</option>
                        {["NSW","VIC","QLD","WA","SA","TAS","ACT","NT"].map(s => <option key={s} value={s}>{s}</option>)}
                      </SelectField>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Postcode</Label>
                      <Input value={formData.residentialPostcode || ""} onChange={(e) => handleChange("residentialPostcode", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Country</Label>
                      <Input value={formData.residentialCountry || ""} onChange={(e) => handleChange("residentialCountry", e.target.value)} placeholder="Australia" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Address Valid From</Label>
                      <Input
                        type="date"
                        value={formData.addressValidFrom?.split("T")[0] || ""}
                        onChange={(e) => handleChange("addressValidFrom", e.target.value ? new Date(e.target.value).toISOString() : null)}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="mb-3 border-b pb-2 text-sm font-semibold">
                    Postal Address{" "}
                    <span className="text-xs font-normal text-muted-foreground">(if different from residential)</span>
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    <div className="col-span-full space-y-1.5">
                      <Label>Street</Label>
                      <Input value={formData.postalStreet || ""} onChange={(e) => handleChange("postalStreet", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Suburb</Label>
                      <Input value={formData.postalSuburb || ""} onChange={(e) => handleChange("postalSuburb", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>State</Label>
                      <SelectField value={formData.postalState || ""} onChange={(e) => handleChange("postalState", e.target.value)}>
                        <option value="">Select...</option>
                        {["NSW","VIC","QLD","WA","SA","TAS","ACT","NT"].map(s => <option key={s} value={s}>{s}</option>)}
                      </SelectField>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Postcode</Label>
                      <Input value={formData.postalPostcode || ""} onChange={(e) => handleChange("postalPostcode", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Country</Label>
                      <Input value={formData.postalCountry || ""} onChange={(e) => handleChange("postalCountry", e.target.value)} placeholder="Australia" />
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="mb-3 border-b pb-2 text-sm font-semibold">
                    Overseas Address{" "}
                    <span className="text-xs font-normal text-muted-foreground">(if applicable)</span>
                  </h4>
                  <Textarea
                    value={formData.overseasAddress || ""}
                    onChange={(e) => handleChange("overseasAddress", e.target.value)}
                    placeholder="Full overseas address..."
                    rows={3}
                  />
                </div>
              </TabsContent>

              {/* ── EMPLOYMENT ── */}
              <TabsContent value="employment" className="mt-0 space-y-8">
                <div>
                  <h4 className="mb-3 border-b pb-2 text-sm font-semibold">Employment Details</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    <div className="space-y-1.5">
                      <Label>Employment Status</Label>
                      <SelectField value={formData.employmentStatus || ""} onChange={(e) => handleChange("employmentStatus", e.target.value)}>
                        <option value="">Select...</option>
                        <option value="Employed">Employed (PAYG)</option>
                        <option value="Self-Employed">Self-Employed</option>
                        <option value="Casual">Casual</option>
                        <option value="Part-time">Part-time</option>
                        <option value="Contractor">Contractor</option>
                        <option value="Retired">Retired</option>
                        <option value="Unemployed">Unemployed</option>
                        <option value="Student">Student</option>
                      </SelectField>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Employer Name</Label>
                      <Input value={formData.employerName || ""} onChange={(e) => handleChange("employerName", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Employer ABN</Label>
                      <Input value={formData.employerAbn || ""} onChange={(e) => handleChange("employerAbn", e.target.value)} placeholder="11 digits" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Occupation</Label>
                      <Input value={formData.occupation || ""} onChange={(e) => handleChange("occupation", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>ANZSCO Code</Label>
                      <Input value={formData.anzscoCode || ""} onChange={(e) => handleChange("anzscoCode", e.target.value)} placeholder="e.g. 221111" />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Industry</Label>
                      <Input value={formData.industry || ""} onChange={(e) => handleChange("industry", e.target.value)} placeholder="e.g. Construction, Healthcare" />
                    </div>
                    <div className="flex items-center gap-3 pt-4">
                      <Switch checked={formData.salarySacrifice || false} onCheckedChange={(v) => handleChange("salarySacrifice", v)} />
                      <Label>Salary Sacrifice Arrangement</Label>
                    </div>
                    <div className="flex items-center gap-3 pt-4">
                      <Switch checked={formData.closelyHeldEmployee || false} onCheckedChange={(v) => handleChange("closelyHeldEmployee", v)} />
                      <Label>Closely Held Employee</Label>
                    </div>
                  </div>
                </div>

                <div>
                  <h4 className="mb-3 border-b pb-2 text-sm font-semibold">Superannuation</h4>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    <div className="flex items-center gap-3 pt-2">
                      <Switch checked={formData.smsfMember || false} onCheckedChange={(v) => handleChange("smsfMember", v)} />
                      <Label>SMSF Member</Label>
                    </div>
                    <div className="flex items-center gap-3 pt-2">
                      <Switch checked={formData.pensionPhase || false} onCheckedChange={(v) => handleChange("pensionPhase", v)} />
                      <Label>Pension Phase</Label>
                    </div>
                    <div className="space-y-1.5">
                      <Label>APRA Fund Name</Label>
                      <Input value={formData.apraFundName || ""} onChange={(e) => handleChange("apraFundName", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>APRA Fund USI</Label>
                      <Input value={formData.apraFundUsi || ""} onChange={(e) => handleChange("apraFundUsi", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Member Account Number</Label>
                      <Input value={formData.memberAccountNumber || ""} onChange={(e) => handleChange("memberAccountNumber", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Transfer Balance Cap Status</Label>
                      <SelectField value={formData.transferBalanceCapStatus || ""} onChange={(e) => handleChange("transferBalanceCapStatus", e.target.value)}>
                        <option value="">Select...</option>
                        <option value="Not reached">Not reached</option>
                        <option value="Near cap">Near cap</option>
                        <option value="At cap">At cap</option>
                        <option value="Exceeded">Exceeded</option>
                      </SelectField>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Death Benefit Nomination</Label>
                      <SelectField value={formData.deathBenefitNomination || ""} onChange={(e) => handleChange("deathBenefitNomination", e.target.value)}>
                        <option value="">Select...</option>
                        <option value="Binding">Binding</option>
                        <option value="Non-binding">Non-binding</option>
                        <option value="None">None</option>
                      </SelectField>
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* ── RESIDENCY / VISA ── */}
              <TabsContent value="residency" className="mt-0 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="space-y-1.5">
                    <Label>Citizenship</Label>
                    <Input value={formData.citizenship || ""} onChange={(e) => handleChange("citizenship", e.target.value)} placeholder="e.g. Australian, British" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Country of Birth</Label>
                    <Input value={formData.countryOfBirth || ""} onChange={(e) => handleChange("countryOfBirth", e.target.value)} />
                  </div>
                  <div className="flex items-center gap-3 pt-4">
                    <Switch
                      checked={formData.australianResidentForTax || false}
                      onCheckedChange={(v) => handleChange("australianResidentForTax", v)}
                    />
                    <Label>Australian Resident for Tax Purposes</Label>
                  </div>
                  <div className="flex items-center gap-3 pt-4">
                    <Switch
                      checked={formData.workingHolidayMaker || false}
                      onCheckedChange={(v) => handleChange("workingHolidayMaker", v)}
                    />
                    <Label>Working Holiday Maker (417 / 462)</Label>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Visa Type</Label>
                    <Input value={formData.visaType || ""} onChange={(e) => handleChange("visaType", e.target.value)} placeholder="e.g. Temporary Skilled" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Visa Subclass</Label>
                    <Input value={formData.visaSubclass || ""} onChange={(e) => handleChange("visaSubclass", e.target.value)} placeholder="e.g. 482, 186, 417" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Visa Expiry Date</Label>
                    <Input
                      type="date"
                      value={formData.visaExpiryDate?.split("T")[0] || ""}
                      onChange={(e) => handleChange("visaExpiryDate", e.target.value ? new Date(e.target.value).toISOString() : null)}
                    />
                  </div>
                </div>
              </TabsContent>

              {/* ── FAMILY / SPOUSE ── */}
              <TabsContent value="family" className="mt-0 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="space-y-1.5">
                    <Label>Relationship Type</Label>
                    <SelectField value={formData.relationshipType || ""} onChange={(e) => handleChange("relationshipType", e.target.value)}>
                      <option value="">None / Not Specified</option>
                      <option value="Married">Married</option>
                      <option value="De Facto">De Facto</option>
                      <option value="Separated">Separated</option>
                      <option value="Divorced">Divorced</option>
                      <option value="Widowed">Widowed</option>
                      <option value="Single">Single</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label>
                      Linked spouse / partner
                      <span className="block text-[10px] font-normal text-muted-foreground">
                        Chooses another CRM contact; saved with{" "}
                        <span className="font-mono text-[10px]">PATCH /crm-v2/contacts</span> as{" "}
                        <span className="font-mono">spouseContactId</span>.
                      </span>
                    </Label>
                    <SelectField
                      value={formData.spouseContactId || ""}
                      onChange={(e) =>
                        handleChange("spouseContactId", e.target.value.trim() ? e.target.value : undefined)
                      }
                      aria-label="Linked spouse contact"
                    >
                      <option value="">No linked spouse contact</option>
                      {spouseContactOptions.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Relationship From Date</Label>
                    <Input
                      type="date"
                      value={formData.relationshipFromDate?.split("T")[0] || ""}
                      onChange={(e) => handleChange("relationshipFromDate", e.target.value ? new Date(e.target.value).toISOString() : null)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>
                      Relationship To Date{" "}
                      <span className="text-[10px] font-normal text-muted-foreground">(leave blank if current)</span>
                    </Label>
                    <Input
                      type="date"
                      value={formData.relationshipToDate?.split("T")[0] || ""}
                      onChange={(e) => handleChange("relationshipToDate", e.target.value ? new Date(e.target.value).toISOString() : null)}
                    />
                  </div>
                </div>
              </TabsContent>

              {/* ── KYC / AML ── */}
              <TabsContent value="kyc" className="mt-0 space-y-6">
                {/* VeriFime digital verification panel */}
                <div className="rounded-xl border border-indigo-500/20 bg-indigo-500/[0.03] p-4 dark:border-indigo-500/20 dark:bg-indigo-500/[0.06]">
                  <VerifimeContactKycPanel
                    crmEntityId={entityContextId}
                    contactId={contactId ?? ""}
                    contactEmail={formData.email}
                    clientRecordId={undefined}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="flex items-center gap-3 pt-2">
                    <Switch checked={formData.idVerified || false} onCheckedChange={(v) => handleChange("idVerified", v)} />
                    <Label>ID Verified</Label>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Verification Date</Label>
                    <Input
                      type="date"
                      value={formData.verificationDate?.split("T")[0] || ""}
                      onChange={(e) => handleChange("verificationDate", e.target.value ? new Date(e.target.value).toISOString() : null)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Verification Method</Label>
                    <SelectField value={formData.verificationMethod || ""} onChange={(e) => handleChange("verificationMethod", e.target.value)}>
                      <option value="">Select...</option>
                      <option value="In-person">In-person</option>
                      <option value="Digital">Digital (online)</option>
                      <option value="Certified copy">Certified copy</option>
                      <option value="Third party">Third party</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label>ID Document Type</Label>
                    <SelectField value={formData.idDocumentType || ""} onChange={(e) => handleChange("idDocumentType", e.target.value)}>
                      <option value="">Select...</option>
                      <option value="Passport">Passport</option>
                      <option value="Driver Licence">Driver's Licence</option>
                      <option value="Medicare">Medicare Card</option>
                      <option value="Birth Certificate">Birth Certificate</option>
                      <option value="ImmiCard">ImmiCard</option>
                      <option value="Proof of Age">Proof of Age Card</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-2">
                      ID Document Number <LockKeyhole className="size-3 text-muted-foreground" />
                    </Label>
                    <Input
                      type="password"
                      value={formData.idDocumentNumber || ""}
                      onChange={(e) => handleChange("idDocumentNumber", e.target.value)}
                      placeholder="••••••••"
                      autoComplete="off"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>ID Document Expiry</Label>
                    <Input
                      type="date"
                      value={formData.idDocumentExpiry?.split("T")[0] || ""}
                      onChange={(e) => handleChange("idDocumentExpiry", e.target.value ? new Date(e.target.value).toISOString() : null)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>ID Issuing Country / State</Label>
                    <Input
                      value={formData.idIssuingCountryState || ""}
                      onChange={(e) => handleChange("idIssuingCountryState", e.target.value)}
                      placeholder="e.g. NSW, Australia"
                    />
                  </div>
                </div>

                <div className="rounded-lg border border-rose-200/60 bg-rose-50/40 p-4 dark:border-rose-500/20 dark:bg-rose-500/5">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-rose-700 dark:text-rose-400">
                    AML / CTF Compliance
                  </p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                    <div className="flex items-center gap-3">
                      <Switch checked={formData.pepFlag || false} onCheckedChange={(v) => handleChange("pepFlag", v)} />
                      <Label>PEP — Politically Exposed Person</Label>
                    </div>
                    <div className="flex items-center gap-3">
                      <Switch checked={formData.sanctionsCheck || false} onCheckedChange={(v) => handleChange("sanctionsCheck", v)} />
                      <Label>Sanctions Check Completed</Label>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Sanctions Check Date</Label>
                      <Input
                        type="date"
                        value={formData.sanctionsCheckDate?.split("T")[0] || ""}
                        onChange={(e) => handleChange("sanctionsCheckDate", e.target.value ? new Date(e.target.value).toISOString() : null)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Source of Wealth</Label>
                      <Input
                        value={formData.sourceOfWealth || ""}
                        onChange={(e) => handleChange("sourceOfWealth", e.target.value)}
                        placeholder="e.g. Employment, Inheritance, Business income"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Risk Rating</Label>
                      <SelectField value={formData.riskRating || ""} onChange={(e) => handleChange("riskRating", e.target.value)}>
                        <option value="">Select...</option>
                        <option value="Low">Low Risk</option>
                        <option value="Medium">Medium Risk</option>
                        <option value="High">High Risk</option>
                      </SelectField>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Risk Rating Review Date</Label>
                      <Input
                        type="date"
                        value={formData.riskRatingReviewDate?.split("T")[0] || ""}
                        onChange={(e) => handleChange("riskRatingReviewDate", e.target.value ? new Date(e.target.value).toISOString() : null)}
                      />
                    </div>
                  </div>
                </div>
              </TabsContent>

              {/* ── PRACTICE MANAGEMENT ── */}
              <TabsContent value="practice" className="mt-0 space-y-6">
                <div className="flex items-center gap-3 rounded-lg border border-amber-200/60 bg-amber-50/40 px-4 py-2.5 dark:border-amber-500/20 dark:bg-amber-500/5">
                  <span className="text-[10px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
                    Staff Only
                  </span>
                  <span className="text-xs text-muted-foreground">
                    These fields are internal and never visible to the client or their portal.
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="space-y-1.5">
                    <Label>Contact Status</Label>
                    <SelectField value={formData.contactStatus || ""} onChange={(e) => handleChange("contactStatus", e.target.value)}>
                      <option value="">Select...</option>
                      <option value="Active">Active</option>
                      <option value="Inactive">Inactive</option>
                      <option value="Deceased">Deceased</option>
                      <option value="Archived">Archived</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Contact Source</Label>
                    <SelectField value={formData.contactSource || ""} onChange={(e) => handleChange("contactSource", e.target.value)}>
                      <option value="">Select...</option>
                      <option value="Referral">Referral</option>
                      <option value="Website">Website</option>
                      <option value="Walk-in">Walk-in</option>
                      <option value="Social media">Social media</option>
                      <option value="Google">Google</option>
                      <option value="Existing client">Existing client</option>
                      <option value="Other">Other</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Referred By</Label>
                    <Input
                      value={formData.referredBy || ""}
                      onChange={(e) => handleChange("referredBy", e.target.value)}
                      placeholder="Name or entity"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Role on Entity</Label>
                    <Input
                      value={formData.role || ""}
                      onChange={(e) => handleChange("role", e.target.value)}
                      placeholder="Director, Trustee, Partner, Beneficiary..."
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <Switch checked={formData.isPrimaryContact || false} onCheckedChange={(v) => handleChange("isPrimaryContact", v)} />
                    <Label>Primary Contact</Label>
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <Switch checked={formData.hasPortalAccess || false} onCheckedChange={(v) => handleChange("hasPortalAccess", v)} />
                    <Label>Client Portal Access</Label>
                  </div>

                  {formData.hasPortalAccess ? (
                    <div className="col-span-full rounded-xl border border-emerald-500/35 bg-emerald-500/[0.06] p-4 dark:bg-emerald-500/10">
                      <p className="text-sm font-semibold text-foreground">Portal login</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Same email is used for CRM contact mail — required for the client portal user.
                      </p>
                      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="space-y-1.5">
                          <Label>
                            Email for portal <span className="text-red-500">*</span>
                          </Label>
                          <Input
                            type="email"
                            autoComplete="email"
                            value={formData.email || ""}
                            onChange={(e) => handleChange("email", e.target.value)}
                            placeholder="name@company.com"
                          />
                          {!String(formData.email ?? "").trim() ? (
                            <p className="text-xs text-destructive">Required when portal access is on.</p>
                          ) : null}
                        </div>
                        <div className="space-y-1.5">
                          <Label>Portal password (optional)</Label>
                          <Input
                            type="password"
                            autoComplete="new-password"
                            value={portalPasswordDraft}
                            onChange={(e) => setPortalPasswordDraft(e.target.value)}
                            placeholder="Set now or reset later / invite flow"
                          />
                          <p className="text-[11px] text-muted-foreground">
                            Sent only when you save; leave blank if you use invite or sync from the entity screen.
                          </p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <p className="col-span-full text-xs text-muted-foreground">
                      Turn on <strong className="text-foreground">Client Portal Access</strong> to set email and optional password here.
                    </p>
                  )}

                  <div className="flex items-center gap-3 pt-2">
                    <Switch checked={formData.sensitivityFlag || false} onCheckedChange={(v) => handleChange("sensitivityFlag", v)} />
                    <Label className="text-amber-700 dark:text-amber-400">Sensitivity Flag</Label>
                  </div>
                  <div className="col-span-full space-y-1.5 pt-2">
                    <Label className="flex items-center gap-1.5 font-bold uppercase tracking-wide text-xs">Contact Tags</Label>
                    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/70 bg-background/30 p-2 dark:border-white/10">
                      <TagDropdownSelector
                        recordId={contactId || undefined}
                        selectedTagIds={selectedTagIds}
                        onChange={setSelectedTagIds}
                        module="CRM_CONTACT"
                      />
                      {selectedTagIds.length === 0 && (
                        <span className="text-xs text-muted-foreground/60 italic ml-1">No tags assigned to this contact.</span>
                      )}
                      <div className="flex flex-wrap gap-1.5 ml-2">
                        {selectedTags.map((tag) => (
                          <TagPill key={tag.id} name={tag.name} color={tag.color} />
                        ))}
                      </div>
                    </div>
                  </div>
                  <div className="col-span-full space-y-1.5 pt-2">
                    <Label>
                      Internal Notes{" "}
                      <span className="text-[10px] font-normal text-muted-foreground">(staff only — never visible to client)</span>
                    </Label>
                    <Textarea
                      value={formData.internalNotes || ""}
                      onChange={(e) => handleChange("internalNotes", e.target.value)}
                      rows={4}
                      placeholder="Internal notes about this contact..."
                    />
                  </div>
                  <div className="col-span-full space-y-1.5">
                    <Label>General Notes</Label>
                    <Textarea
                      value={formData.notes || ""}
                      onChange={(e) => handleChange("notes", e.target.value)}
                      rows={3}
                      placeholder="General notes..."
                    />
                  </div>
                </div>
              </TabsContent>

              {/* ── ENGAGEMENT ── */}
              <TabsContent value="engagement" className="mt-0 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="flex items-center gap-3 pt-2">
                    <Switch
                      checked={formData.engagementLetterSigned || false}
                      onCheckedChange={(v) => handleChange("engagementLetterSigned", v)}
                    />
                    <Label>Engagement Letter Signed</Label>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Engagement Letter Date</Label>
                    <Input
                      type="date"
                      value={formData.engagementLetterDate?.split("T")[0] || ""}
                      onChange={(e) => handleChange("engagementLetterDate", e.target.value ? new Date(e.target.value).toISOString() : null)}
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <Switch
                      checked={formData.privacyConsentGiven || false}
                      onCheckedChange={(v) => handleChange("privacyConsentGiven", v)}
                    />
                    <Label>Privacy Consent Given</Label>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Privacy Consent Date</Label>
                    <Input
                      type="date"
                      value={formData.privacyConsentDate?.split("T")[0] || ""}
                      onChange={(e) => handleChange("privacyConsentDate", e.target.value ? new Date(e.target.value).toISOString() : null)}
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <Switch checked={formData.marketingOptIn || false} onCheckedChange={(v) => handleChange("marketingOptIn", v)} />
                    <Label>Marketing Opt-In</Label>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Preferred Language</Label>
                    <Input
                      value={formData.preferredLanguage || ""}
                      onChange={(e) => handleChange("preferredLanguage", e.target.value)}
                      placeholder="e.g. English, Mandarin, Arabic"
                    />
                  </div>
                  <div className="flex items-center gap-3 pt-2">
                    <Switch
                      checked={formData.interpreterRequired || false}
                      onCheckedChange={(v) => handleChange("interpreterRequired", v)}
                    />
                    <Label>Interpreter Required</Label>
                  </div>
                </div>
              </TabsContent>

            </div>
          </Tabs>
        </div>

        <div className="flex flex-col gap-2 px-6 py-4 border-t border-border/60 bg-background mt-auto">
          {saveError ? (
            <p className="text-sm text-destructive" role="alert">
              {saveError}
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-3">
          <Button variant="outline" onClick={onClose} disabled={updateEntityContact.isPending}>
            Cancel
          </Button>
          <Button
            className="bg-indigo-600 text-white hover:bg-indigo-700 min-w-[100px]"
            onClick={handleSave}
            disabled={
              updateEntityContact.isPending ||
              (needProfile && profileLoading) ||
              !contact
            }
          >
            {updateEntityContact.isPending ? <Loader2 className="size-4 animate-spin" /> : "Save Changes"}
          </Button>
          </div>
        </div>
      </DialogContent>
      {planUpgradeModal}
    </Dialog>
  );
}
