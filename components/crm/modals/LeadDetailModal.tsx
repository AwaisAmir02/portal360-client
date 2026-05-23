"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { useEffect, useMemo, useState } from "react";
import { CrmModalShell } from "./CrmModalShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { SelectField } from "@/components/ui/select-field";
import { CrmSearchableSelect } from "@/components/crm/CrmSearchableSelect";
import { useUpdateCrmLeadMutation } from "@/hooks/use-crm-leads";
import { useCustomFields } from "@/hooks/crm/use-custom-fields";
import { CustomFieldInjector } from "@/components/crm/CustomFieldInjector";
import {
  Building2,
  User,
  Briefcase,
  FileText,
  ShieldCheck,
  TrendingUp,
  DollarSign,
  ArrowRightCircle,
  Activity,
  Globe,
  Settings,
} from "lucide-react";

interface LeadDetailModalProps {
  lead: any;
  open: boolean;
  onClose: () => void;
  onConvert?: (leadId: string) => Promise<void>;
  isConverting?: boolean;
}

const PROVISIONAL_ENTITY_TYPES = [
  "Individual",
  "Sole Trader",
  "Partnership",
  "Company (Pty Ltd)",
  "Company (Public)",
  "Trust (Family)",
  "Trust (Unit)",
  "Trust (Discretionary)",
  "SMSF",
  "Association",
];

const SERVICES_LIST = [
  "Tax Return — Individual",
  "Tax Return — Business",
  "BAS / GST",
  "Bookkeeping",
  "Payroll",
  "SMSF Administration",
  "SMSF Audit",
  "Company Secretary / ASIC",
  "Financial Statements",
  "Management Accounts",
  "Tax Planning",
  "Business Advisory",
  "Fringe Benefits Tax (FBT)",
  "Div 7A Loans",
  "Capital Gains Tax (CGT)",
  "R&D Tax Incentive",
  "Financial Planning",
  "Other",
];

const LEAD_SOURCE_OPTIONS = [
  "Email Campaign",
  "Marketing Campaign",
  "Trade Show",
  "Networking",
  "Referral",
  "Website",
  "Google",
  "Social media",
  "Walk-in",
  "Cold call",
  "Existing client",
  "Other",
];

function getJsonArray(val: any): string[] {
  if (Array.isArray(val)) return val;
  if (typeof val === "string") {
    try { return JSON.parse(val); } catch { return []; }
  }
  return [];
}

export function LeadDetailModal({ lead, open, onClose, onConvert, isConverting }: LeadDetailModalProps) {
  const updateLead = useUpdateCrmLeadMutation();
  const [formData, setFormData] = useState({ ...lead });
  const { fields: leadCustomFields } = useCustomFields("LEAD");

  const savedCustomValues = useMemo(() => {
    const profile = (lead?.extendedProfile ?? {}) as Record<string, unknown>;
    return (profile.customFields ?? {}) as Record<string, unknown>;
  }, [lead?.extendedProfile]);

  const [detailCustomValues, setDetailCustomValues] = useState<Record<string, unknown>>(savedCustomValues);

  useEffect(() => {
    if (open) setDetailCustomValues(savedCustomValues);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lead?.id]);

  useEffect(() => {
    if (open && lead) setFormData({ ...lead });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, lead?.id, lead?.status, lead?.convertedToEntityId, lead?.convertedToClientRecord, lead?.updatedAt]);

  const handleSave = async () => {
    try {
      const existingProfile = (lead?.extendedProfile ?? {}) as Record<string, unknown>;
      const patch: Record<string, unknown> = {
        ...formData,
        ...(leadCustomFields.length
          ? { extendedProfile: { ...existingProfile, customFields: detailCustomValues } }
          : {}),
      };
      await updateLead.mutateAsync({ id: lead.id, patch });
      onClose();
    } catch (err) {
      console.error("Failed to update lead", err);
    }
  };

  const updateField = (key: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [key]: value }));
  };

  const toggleArrayItem = (key: string, item: string) => {
    const arr = getJsonArray(formData[key]);
    updateField(key, arr.includes(item) ? arr.filter((x: string) => x !== item) : [...arr, item]);
  };

  const isConverted =
    Boolean(formData.convertedToEntityId) ||
    Boolean((formData as { convertedToClientRecord?: unknown[] }).convertedToClientRecord?.length);

  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title={formData.companyName || formData.title || "Lead Details"}
      subtitle="Comprehensive lead management & qualification"
      maxWidth="max-w-4xl"
    >
      <Tabs defaultValue="identification" className="w-full">
        <TabsList className="grid w-full grid-cols-6 mb-6">
          <TabsTrigger value="identification" className="gap-1.5"><User className="size-3.5" /> Identity</TabsTrigger>
          <TabsTrigger value="situation" className="gap-1.5"><Building2 className="size-3.5" /> Situation</TabsTrigger>
          <TabsTrigger value="services" className="gap-1.5"><Briefcase className="size-3.5" /> Services</TabsTrigger>
          <TabsTrigger value="qualification" className="gap-1.5"><TrendingUp className="size-3.5" /> Financial</TabsTrigger>
          <TabsTrigger value="dd" className="gap-1.5"><ShieldCheck className="size-3.5" /> DD</TabsTrigger>
          <TabsTrigger value="conversion" className="gap-1.5"><FileText className="size-3.5" /> Closure</TabsTrigger>
        </TabsList>

        {/* ── IDENTITY ── */}
        <TabsContent value="identification" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Lead Status</Label>
              <SelectField value={formData.status || ""} onChange={e => updateField("status", e.target.value)}>
                <option value="NEW">New</option>
                <option value="CONTACTED">Contacted</option>
                <option value="QUALIFIED">Qualified</option>
                <option value="NURTURING">Nurturing</option>
                <option value="MEETING_BOOKED">Meeting Booked</option>
                <option value="PROPOSAL_SENT">Proposal Sent</option>
                <option value="CLOSED_WON">Closed — Won</option>
                <option value="CLOSED_LOST">Closed — Lost</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label>Lead Score</Label>
              <Input
                type="number"
                min="0"
                max="100"
                value={formData.leadScore || ""}
                onChange={e => updateField("leadScore", Number(e.target.value))}
                placeholder="0 – 100"
              />
            </div>
            <div className="space-y-1">
              <Label>Lead Title</Label>
              <Input value={formData.title || ""} onChange={e => updateField("title", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Lead Source</Label>
              <CrmSearchableSelect
                value={formData.source || ""}
                onValueChange={(value) => updateField("source", value)}
                placeholder="Select lead source..."
                searchPlaceholder="Search lead source..."
                allowCreate
                options={[
                  ...(formData.source && !LEAD_SOURCE_OPTIONS.includes(formData.source)
                    ? [{ value: formData.source, label: `${formData.source} (custom)` }]
                    : []),
                  ...LEAD_SOURCE_OPTIONS.map((x) => ({ value: x, label: x })),
                ]}
              />
            </div>
            <div className="space-y-1">
              <Label>First Name</Label>
              <Input value={formData.firstName || ""} onChange={e => updateField("firstName", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Last Name</Label>
              <Input value={formData.lastName || ""} onChange={e => updateField("lastName", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Email</Label>
              <Input value={formData.email || ""} onChange={e => updateField("email", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Phone</Label>
              <Input value={formData.phone || ""} onChange={e => updateField("phone", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Lead Source Detail</Label>
              <Input value={formData.referredBy || ""} onChange={e => updateField("referredBy", e.target.value)} placeholder="Optional detail or referrer name" />
            </div>
            <div className="flex items-center gap-2 pt-6">
              <Switch
                checked={Boolean(formData.referralFeeApplicable)}
                onCheckedChange={v => updateField("referralFeeApplicable", v)}
              />
              <Label>Referral Fee Applicable</Label>
            </div>
            <div className="space-y-1">
              <Label>Next Follow-up</Label>
              <Input
                type="date"
                value={formData.nextFollowUpAt?.split("T")[0] || ""}
                onChange={e => updateField("nextFollowUpAt", e.target.value || null)}
              />
            </div>
            <div className="space-y-1">
              <Label>Last Contacted</Label>
              <Input
                type="date"
                value={formData.lastContactedAt?.split("T")[0] || ""}
                onChange={e => updateField("lastContactedAt", e.target.value || null)}
              />
            </div>
            <div className="col-span-2 space-y-1">
              <Label>Tags <span className="text-[10px] text-muted-foreground">(comma-separated)</span></Label>
              <Input
                value={getJsonArray(formData.tags).join(", ")}
                onChange={e => updateField("tags", e.target.value.split(",").map((t: string) => t.trim()).filter(Boolean))}
                placeholder="e.g. VIP, High priority, Referral"
              />
            </div>
          </div>
          {leadCustomFields.length > 0 && (
            <CustomFieldInjector
              fields={leadCustomFields}
              values={detailCustomValues}
              onChange={(k, v) => setDetailCustomValues((prev) => ({ ...prev, [k]: v }))}
              className="pt-2"
            />
          )}
        </TabsContent>

        {/* ── SITUATION ── */}
        <TabsContent value="situation" className="space-y-5">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Company / Entity Name</Label>
              <Input value={formData.companyName || ""} onChange={e => updateField("companyName", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Industry</Label>
              <Input value={formData.industry || ""} onChange={e => updateField("industry", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Estimated Annual Revenue ($)</Label>
              <Input type="number" value={formData.estimatedAnnualRevenue || ""} onChange={e => updateField("estimatedAnnualRevenue", Number(e.target.value))} />
            </div>
            <div className="space-y-1">
              <Label>Number of Employees</Label>
              <Input type="number" value={formData.numberOfEmployees || ""} onChange={e => updateField("numberOfEmployees", Number(e.target.value))} />
            </div>
            <div className="space-y-1">
              <Label>Current Accountant</Label>
              <Input value={formData.currentAccountant || ""} onChange={e => updateField("currentAccountant", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Current Accounting Software</Label>
              <SelectField value={formData.currentSoftware || ""} onChange={e => updateField("currentSoftware", e.target.value)}>
                <option value="">Select...</option>
                <option value="Xero">Xero</option>
                <option value="MYOB">MYOB</option>
                <option value="QuickBooks">QuickBooks</option>
                <option value="Reckon">Reckon</option>
                <option value="Sage">Sage</option>
                <option value="Spreadsheet">Spreadsheet only</option>
                <option value="None">None / Paper</option>
                <option value="Other">Other</option>
              </SelectField>
            </div>
            <div className="col-span-2 space-y-1">
              <Label>Reason for Leaving Current Accountant</Label>
              <Input value={formData.reasonForLeaving || ""} onChange={e => updateField("reasonForLeaving", e.target.value)} />
            </div>
            <div className="flex items-center gap-2 pt-2">
              <Switch
                checked={Boolean(formData.outstandingLodgements)}
                onCheckedChange={v => updateField("outstandingLodgements", v)}
              />
              <Label>Outstanding Lodgements</Label>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <Switch
                checked={Boolean(formData.outstandingDebt)}
                onCheckedChange={v => updateField("outstandingDebt", v)}
              />
              <Label>Outstanding ATO Debt</Label>
            </div>
          </div>

          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Provisional Entity Types
            </p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2">
              {PROVISIONAL_ENTITY_TYPES.map(type => {
                const arr = getJsonArray(formData.provisionalEntityTypes);
                return (
                  <label key={type} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="rounded border-muted-foreground/40 accent-indigo-600"
                      checked={arr.includes(type)}
                      onChange={() => toggleArrayItem("provisionalEntityTypes", type)}
                    />
                    {type}
                  </label>
                );
              })}
            </div>
          </div>
        </TabsContent>

        {/* ── SERVICES ── */}
        <TabsContent value="services" className="space-y-5">
          <div>
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              Services Interested In
            </p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2">
              {SERVICES_LIST.map(svc => {
                const arr = getJsonArray(formData.servicesRequested);
                return (
                  <label key={svc} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="rounded border-muted-foreground/40 accent-indigo-600"
                      checked={arr.includes(svc)}
                      onChange={() => toggleArrayItem("servicesRequested", svc)}
                    />
                    {svc}
                  </label>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="space-y-1">
              <Label>Engagement Frequency</Label>
              <SelectField value={formData.engagementFrequency || ""} onChange={e => updateField("engagementFrequency", e.target.value)}>
                <option value="">Select...</option>
                <option value="Monthly">Monthly</option>
                <option value="Quarterly">Quarterly</option>
                <option value="Annual">Annual</option>
                <option value="AdHoc">Ad-Hoc</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label>Urgency</Label>
              <SelectField value={formData.urgency || ""} onChange={e => updateField("urgency", e.target.value)}>
                <option value="">Select...</option>
                <option value="Low">Low</option>
                <option value="Normal">Normal</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </SelectField>
            </div>
            <div className="col-span-2 space-y-1">
              <Label>Priority / Notes on Services</Label>
              <Input value={formData.priorityService || ""} onChange={e => updateField("priorityService", e.target.value)} placeholder="e.g. Urgent tax return needed" />
            </div>
          </div>
        </TabsContent>

        {/* ── FINANCIAL ── */}
        <TabsContent value="qualification" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><DollarSign className="size-3.5" /> Estimated Fee ($/yr)</Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  className="pl-9"
                  type="number"
                  value={formData.estimatedFee || ""}
                  onChange={e => updateField("estimatedFee", Number(e.target.value))}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><Activity className="size-3.5" /> Fee Sensitivity</Label>
              <SelectField value={formData.feeSensitivity || ""} onChange={e => updateField("feeSensitivity", e.target.value)}>
                <option value="">Select...</option>
                <option value="Low">Low — price not a concern</option>
                <option value="Medium">Medium</option>
                <option value="High">High — very price sensitive</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><Globe className="size-3.5" /> Complexity Rating</Label>
              <SelectField value={formData.complexityRating || ""} onChange={e => updateField("complexityRating", e.target.value)}>
                <option value="">Select...</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><TrendingUp className="size-3.5" /> Win Probability (%)</Label>
              <Input
                type="number"
                min="0"
                max="100"
                value={formData.winProbability || ""}
                onChange={e => updateField("winProbability", Number(e.target.value))}
              />
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><DollarSign className="size-3.5" /> Pipeline Value ($)</Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input
                  className="pl-9"
                  type="number"
                  value={formData.pipelineValue || ""}
                  onChange={e => updateField("pipelineValue", Number(e.target.value))}
                />
              </div>
            </div>
          </div>
        </TabsContent>

        {/* ── DUE DILIGENCE ── */}
        <TabsContent value="dd" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><ShieldCheck className="size-3.5" /> Due Diligence Status</Label>
              <SelectField value={formData.ddStatus || ""} onChange={e => updateField("ddStatus", e.target.value)}>
                <option value="">Select...</option>
                <option value="Not Required">Not Required</option>
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Flagged">Flagged</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><User className="size-3.5" /> ID Verification</Label>
              <SelectField value={formData.idVerificationStatus || ""} onChange={e => updateField("idVerificationStatus", e.target.value)}>
                <option value="">Not Started</option>
                <option value="Not Started">Not Started</option>
                <option value="Pending">Pending</option>
                <option value="Verified">Verified</option>
                <option value="Failed">Failed</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><Globe className="size-3.5" /> AML Check Status</Label>
              <SelectField value={formData.amlCheckStatus || ""} onChange={e => updateField("amlCheckStatus", e.target.value)}>
                <option value="">Not Started</option>
                <option value="Not Started">Not Started</option>
                <option value="Pending">Pending</option>
                <option value="Passed">Passed</option>
                <option value="Failed">Failed</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><Settings className="size-3.5" /> Conflict of Interest Check</Label>
              <SelectField value={formData.conflictCheckStatus || ""} onChange={e => updateField("conflictCheckStatus", e.target.value)}>
                <option value="">Not Started</option>
                <option value="Not Started">Not Started</option>
                <option value="Clear">Clear</option>
                <option value="Conflicts Found">Conflicts Found</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label>Professional Clearance Status</Label>
              <SelectField value={formData.professionalClearanceStatus || ""} onChange={e => updateField("professionalClearanceStatus", e.target.value)}>
                <option value="">Not Required</option>
                <option value="Pending">Pending — awaiting from prev. accountant</option>
                <option value="Received">Received</option>
                <option value="Refused">Refused</option>
                <option value="Not Required">Not Required</option>
              </SelectField>
            </div>
          </div>
          <div className="space-y-1">
            <Label>DD Notes</Label>
            <Textarea
              value={formData.notes || ""}
              onChange={e => updateField("notes", e.target.value)}
              rows={4}
              placeholder="Due diligence notes, red flags, clarifications..."
            />
          </div>
        </TabsContent>

        {/* ── CLOSURE ── */}
        <TabsContent value="conversion" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Expected Close Date</Label>
              <Input
                type="date"
                value={formData.expectedCloseDate?.split("T")[0] || ""}
                onChange={e => updateField("expectedCloseDate", e.target.value || null)}
              />
            </div>
            <div className="space-y-1">
              <Label>Proposal Status</Label>
              <SelectField value={formData.proposalStatus || ""} onChange={e => updateField("proposalStatus", e.target.value)}>
                <option value="">Not Started</option>
                <option value="Draft">Draft</option>
                <option value="Sent">Sent to Prospect</option>
                <option value="Accepted">Accepted</option>
                <option value="Declined">Declined</option>
                <option value="Revised">Revised &amp; Resent</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label>Engagement Letter Status</Label>
              <SelectField value={formData.engagementLetterStatus || ""} onChange={e => updateField("engagementLetterStatus", e.target.value)}>
                <option value="">Not Sent</option>
                <option value="Draft">Draft</option>
                <option value="Sent">Sent</option>
                <option value="Signed">Signed</option>
                <option value="Declined">Declined</option>
              </SelectField>
            </div>
            <div className="col-span-2 space-y-1">
              <Label>Lost Reason <span className="text-[10px] text-muted-foreground">(if applicable)</span></Label>
              <Input value={formData.lostReason || ""} onChange={e => updateField("lostReason", e.target.value)} />
            </div>
          </div>

          <div className="rounded-lg border border-amber-200/60 bg-amber-50/40 p-4 dark:border-amber-500/20 dark:bg-amber-500/5">
            <p className="mb-3 text-[11px] font-bold uppercase tracking-wide text-amber-700 dark:text-amber-400">
              Internal — Staff Only
            </p>
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <Switch
                  checked={Boolean(formData.sensitivityFlag)}
                  onCheckedChange={v => updateField("sensitivityFlag", v)}
                />
                <Label className="text-amber-700 dark:text-amber-400">Sensitivity Flag</Label>
              </div>
              <div className="space-y-1">
                <Label>Internal Notes <span className="text-[10px] font-normal text-muted-foreground">(not visible to prospect)</span></Label>
                <Textarea
                  value={formData.internalNotes || ""}
                  onChange={e => updateField("internalNotes", e.target.value)}
                  rows={3}
                  placeholder="Internal notes for staff..."
                />
              </div>
            </div>
          </div>
        </TabsContent>

        <div className="mt-8 flex items-center justify-between border-t pt-6">
          <div className="flex gap-2">
            {!isConverted && onConvert && (
              <Button
                variant="outline"
                className="gap-2 border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/30 dark:text-emerald-300"
                disabled={isConverting}
                onClick={() => onConvert(lead.id)}
              >
                <ArrowRightCircle className="size-4" />
                {isConverting ? "Converting..." : "Convert to Client"}
              </Button>
            )}
            {isConverted && (
              <span className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                ✓ Converted to client
              </span>
            )}
          </div>
          <div className="flex gap-3">
            <Button variant="ghost" onClick={onClose}>Cancel</Button>
            <Button onClick={handleSave} disabled={updateLead.isPending} className="bg-indigo-600 hover:bg-indigo-700">
              {updateLead.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </div>
        </div>
      </Tabs>
    </CrmModalShell>
  );
}
