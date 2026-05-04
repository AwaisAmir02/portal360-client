"use client";

import { useEffect, useState } from "react";
import { CrmModalShell } from "./CrmModalShell";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { SelectField } from "@/components/ui/select-field";
import { useUpdateCrmLeadMutation } from "@/hooks/use-crm-leads";
import { 
  Building2, 
  User, 
  Briefcase, 
  FileText, 
  ShieldCheck, 
  TrendingUp, 
  Mail, 
  Phone,
  Calendar,
  DollarSign,
  ArrowRightCircle,
  Hash,
  Activity,
  Globe,
  Settings,
  XCircle
} from "lucide-react";

interface LeadDetailModalProps {
  lead: any;
  open: boolean;
  onClose: () => void;
  onConvert?: (leadId: string) => Promise<void>;
  isConverting?: boolean;
}

export function LeadDetailModal({ lead, open, onClose, onConvert, isConverting }: LeadDetailModalProps) {
  const updateLead = useUpdateCrmLeadMutation();
  const [formData, setFormData] = useState({ ...lead });

  useEffect(() => {
    if (open && lead) setFormData({ ...lead });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only re-seed when server-driven fields change, not every parent object reference
  }, [open, lead?.id, lead?.status, lead?.convertedToEntityId, lead?.updatedAt]);

  const handleSave = async () => {
    try {
      await updateLead.mutateAsync({ id: lead.id, patch: formData });
      onClose();
    } catch (err) {
      console.error("Failed to update lead", err);
    }
  };

  const updateField = (key: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [key]: value }));
  };

  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title={lead?.companyName || lead?.title || "Lead Details"}
      subtitle="Comprehensive lead management & qualification"
      maxWidth="max-w-4xl"
    >
      <Tabs defaultValue="identification" className="w-full">
        <TabsList className="grid w-full grid-cols-6 mb-6">
          <TabsTrigger value="identification" className="gap-2"><User className="size-4" /> Identity</TabsTrigger>
          <TabsTrigger value="situation" className="gap-2"><Building2 className="size-4" /> Situation</TabsTrigger>
          <TabsTrigger value="services" className="gap-2"><Briefcase className="size-4" /> Services</TabsTrigger>
          <TabsTrigger value="qualification" className="gap-2"><TrendingUp className="size-4" /> Financial</TabsTrigger>
          <TabsTrigger value="dd" className="gap-2"><ShieldCheck className="size-4" /> DD</TabsTrigger>
          <TabsTrigger value="conversion" className="gap-2"><Calendar className="size-4" /> Closure</TabsTrigger>
        </TabsList>

        <TabsContent value="identification" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Lead Title</Label>
              <Input value={formData.title || ""} onChange={e => updateField("title", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Lead Source</Label>
              <Input value={formData.source || ""} onChange={e => updateField("source", e.target.value)} />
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
              <Label>Referred By</Label>
              <Input value={formData.referredBy || ""} onChange={e => updateField("referredBy", e.target.value)} />
            </div>
            <div className="flex items-center space-x-2 pt-6">
              <Checkbox id="referral" checked={formData.referralFeeApplicable} onCheckedChange={v => updateField("referralFeeApplicable", v)} />
              <Label htmlFor="referral">Referral Fee Applicable</Label>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="situation" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Company Name</Label>
              <Input value={formData.companyName || ""} onChange={e => updateField("companyName", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Industry</Label>
              <Input value={formData.industry || ""} onChange={e => updateField("industry", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Estimated Annual Revenue</Label>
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
              <Label>Current Software</Label>
              <Input value={formData.currentSoftware || ""} onChange={e => updateField("currentSoftware", e.target.value)} />
            </div>
            <div className="col-span-2 space-y-1">
              <Label>Reason for Leaving</Label>
              <Input value={formData.reasonForLeaving || ""} onChange={e => updateField("reasonForLeaving", e.target.value)} />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="services" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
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
              <Label className="flex items-center gap-2"><Briefcase className="size-3.5" /> Priority Service</Label>
              <Input value={formData.priorityService || ""} onChange={e => updateField("priorityService", e.target.value)} />
            </div>
          </div>
        </TabsContent>

        <TabsContent value="qualification" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><DollarSign className="size-3.5" /> Estimated Fee</Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                <Input className="pl-9" type="number" value={formData.estimatedFee || ""} onChange={e => updateField("estimatedFee", Number(e.target.value))} />
              </div>
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><Activity className="size-3.5" /> Fee Sensitivity</Label>
              <SelectField value={formData.feeSensitivity || ""} onChange={e => updateField("feeSensitivity", e.target.value)}>
                <option value="">Select...</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><Hash className="size-3.5" /> Complexity Rating</Label>
              <SelectField value={formData.complexityRating || ""} onChange={e => updateField("complexityRating", e.target.value)}>
                <option value="">Select...</option>
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </SelectField>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="dd" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><ShieldCheck className="size-3.5" /> Due Diligence Status</Label>
              <SelectField value={formData.ddStatus || ""} onChange={e => updateField("ddStatus", e.target.value)}>
                <option value="Pending">Pending</option>
                <option value="In Progress">In Progress</option>
                <option value="Completed">Completed</option>
                <option value="Flagged">Flagged</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><User className="size-3.5" /> ID Verification</Label>
              <SelectField value={formData.idVerificationStatus || ""} onChange={e => updateField("idVerificationStatus", e.target.value)}>
                <option value="Not Started">Not Started</option>
                <option value="Pending">Pending</option>
                <option value="Verified">Verified</option>
                <option value="Failed">Failed</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><Globe className="size-3.5" /> AML Check Status</Label>
              <SelectField value={formData.amlCheckStatus || ""} onChange={e => updateField("amlCheckStatus", e.target.value)}>
                <option value="Not Started">Not Started</option>
                <option value="Pending">Pending</option>
                <option value="Passed">Passed</option>
                <option value="Failed">Failed</option>
              </SelectField>
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><Settings className="size-3.5" /> Conflict Check</Label>
              <SelectField value={formData.conflictCheckStatus || ""} onChange={e => updateField("conflictCheckStatus", e.target.value)}>
                <option value="Not Started">Not Started</option>
                <option value="Clear">Clear</option>
                <option value="Conflicts Found">Conflicts Found</option>
              </SelectField>
            </div>
          </div>
        </TabsContent>

        <TabsContent value="conversion" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><Calendar className="size-3.5" /> Expected Close Date</Label>
              <Input type="date" value={formData.expectedCloseDate?.split('T')[0] || ""} onChange={e => updateField("expectedCloseDate", e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><Activity className="size-3.5" /> Win Probability (%)</Label>
              <Input type="number" min="0" max="100" value={formData.winProbability || ""} onChange={e => updateField("winProbability", Number(e.target.value))} />
            </div>
            <div className="space-y-1">
              <Label className="flex items-center gap-2"><DollarSign className="size-3.5" /> Pipeline Value</Label>
              <Input type="number" value={formData.pipelineValue || ""} onChange={e => updateField("pipelineValue", Number(e.target.value))} />
            </div>
            <div className="col-span-2 space-y-1">
              <Label className="flex items-center gap-2"><XCircle className="size-3.5" /> Lost Reason (if applicable)</Label>
              <Input value={formData.lostReason || ""} onChange={e => updateField("lostReason", e.target.value)} />
            </div>
          </div>
        </TabsContent>

        <div className="mt-8 flex items-center justify-between border-t pt-6">
          <div className="flex gap-2">
            {lead?.status !== "CLOSED_WON" && !lead?.convertedToEntityId && onConvert && (
              <Button 
                variant="outline" 
                className="gap-2 border-emerald-200 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/30 dark:text-emerald-300"
                disabled={isConverting}
                onClick={() => onConvert(lead.id)}
              >
                <ArrowRightCircle className="size-4" /> {isConverting ? "Converting..." : "Convert to Client"}
              </Button>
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
