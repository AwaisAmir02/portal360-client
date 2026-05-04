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
import { useCrmEntities, useCrmContactProfile, useCrmMutations } from "@/hooks/crm/use-crm";
import { qk } from "@/lib/query-keys";
import { Loader2, ShieldCheck, User2, MapPin, Briefcase, FileBadge, LockKeyhole } from "lucide-react";
import { type CrmContactV2 } from "@/lib/crm/types";

interface ContactEditModalProps {
  open: boolean;
  onClose: () => void;
  contactId: string | null;
  /** When editing from an entity screen, refetch that entity after save. */
  entityContextId?: string | null;
}

export function ContactEditModal({ open, onClose, contactId, entityContextId }: ContactEditModalProps) {
  const qc = useQueryClient();
  const { data: entitiesData } = useCrmEntities();
  const entities = entitiesData?.rows ?? [];
  const { updateEntityContact } = useCrmMutations();
  const needProfile =
    Boolean(open && contactId) &&
    !entities.some((e: any) => e.contacts?.some((x: any) => x.id === contactId));
  const { data: profileData, isLoading: profileLoading } = useCrmContactProfile(
    needProfile ? contactId ?? undefined : undefined,
  );

  // Prefer list cache; fallback to GET profile so edit works from entity detail alone.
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

  React.useEffect(() => {
    if (contact) {
      setFormData(contact);
    } else {
      setFormData({});
    }
  }, [contact]);

  const handleChange = (field: keyof CrmContactV2, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    if (!contactId) return;
    try {
      await updateEntityContact.mutateAsync({
        contactId,
        payload: formData as any,
      });
      if (entityContextId) {
        await qc.invalidateQueries({ queryKey: qk.crmEntityDetail(entityContextId) });
      }
      onClose();
    } catch (err) {
      console.error("Failed to update contact", err);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-4xl h-[85vh] flex flex-col p-0 gap-0 overflow-hidden bg-background">
        <DialogHeader className="px-6 py-4 border-b border-border/60 bg-muted/20">
          <DialogTitle className="text-xl">
            {profileLoading && needProfile
              ? "Loading contact…"
              : contact
                ? `Edit Contact: ${contact.firstName} ${contact.lastName || ""}`
                : "Edit Contact"}
          </DialogTitle>
          <DialogDescription>
            Manage full identity, tax, employment, and KYC compliance records.
          </DialogDescription>
        </DialogHeader>

        <div className="flex-1 overflow-hidden flex flex-col">
          <Tabs defaultValue="identity" className="flex flex-col h-full">
            <div className="px-6 border-b border-border/60 bg-muted/10">
              <TabsList className="bg-transparent border-none p-0 h-12 w-full justify-start gap-4 overflow-x-auto">
                <TabsTrigger value="identity" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-indigo-500 rounded-none h-12 gap-2">
                  <User2 className="size-4" /> Identity
                </TabsTrigger>
                <TabsTrigger value="tax" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-indigo-500 rounded-none h-12 gap-2">
                  <FileBadge className="size-4" /> Tax & Govt
                </TabsTrigger>
                <TabsTrigger value="contact" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-indigo-500 rounded-none h-12 gap-2">
                  <MapPin className="size-4" /> Contact & Address
                </TabsTrigger>
                <TabsTrigger value="employment" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-indigo-500 rounded-none h-12 gap-2">
                  <Briefcase className="size-4" /> Employment
                </TabsTrigger>
                <TabsTrigger value="kyc" className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-indigo-500 rounded-none h-12 gap-2">
                  <ShieldCheck className="size-4" /> KYC / AML
                </TabsTrigger>
              </TabsList>
            </div>

            <div className="flex-1 overflow-y-auto p-6 bg-muted/5 dark:bg-transparent">
              <TabsContent value="identity" className="mt-0 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="space-y-1.5">
                    <Label>First Name</Label>
                    <Input value={formData.firstName || ""} onChange={(e) => handleChange("firstName", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Middle Name</Label>
                    <Input value={formData.middleName || ""} onChange={(e) => handleChange("middleName", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Last Name</Label>
                    <Input value={formData.lastName || ""} onChange={(e) => handleChange("lastName", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Preferred Name</Label>
                    <Input value={formData.preferredName || ""} onChange={(e) => handleChange("preferredName", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Title</Label>
                    <SelectField value={formData.title || ""} onChange={(e) => handleChange("title", e.target.value)}>
                      <option value="">None</option>
                      <option value="Mr">Mr</option>
                      <option value="Mrs">Mrs</option>
                      <option value="Ms">Ms</option>
                      <option value="Dr">Dr</option>
                      <option value="Prof">Prof</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Gender</Label>
                    <SelectField value={formData.gender || ""} onChange={(e) => handleChange("gender", e.target.value)}>
                      <option value="">Select...</option>
                      <option value="Male">Male</option>
                      <option value="Female">Female</option>
                      <option value="Other">Other</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Date of Birth</Label>
                    <Input type="date" value={formData.dateOfBirth?.split("T")[0] || ""} onChange={(e) => handleChange("dateOfBirth", e.target.value ? new Date(e.target.value).toISOString() : null)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Place of Birth</Label>
                    <Input value={formData.placeOfBirth || ""} onChange={(e) => handleChange("placeOfBirth", e.target.value)} />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="tax" className="mt-0 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-2">TFN (Tax File Number) <LockKeyhole className="size-3 text-muted-foreground" /></Label>
                    <Input type="password" value={formData.tfn || ""} onChange={(e) => handleChange("tfn", e.target.value)} placeholder="••••••••" />
                  </div>
                  <div className="space-y-1.5">
                    <Label>ABN</Label>
                    <Input value={formData.abn || ""} onChange={(e) => handleChange("abn", e.target.value)} />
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
                    <Label>Medicare Levy Exemption</Label>
                    <SelectField value={formData.medicareLevyExemption || ""} onChange={(e) => handleChange("medicareLevyExemption", e.target.value)}>
                      <option value="">None</option>
                      <option value="Full">Full Exemption</option>
                      <option value="Half">Half Exemption</option>
                    </SelectField>
                  </div>
                  <div className="flex items-center gap-3 pt-6">
                    <Switch checked={formData.helpHecsFlag || false} onCheckedChange={(v) => handleChange("helpHecsFlag", v)} />
                    <Label>HELP / HECS Debt</Label>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="contact" className="mt-0 space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="space-y-1.5">
                    <Label>Primary Email</Label>
                    <Input value={formData.email || ""} onChange={(e) => handleChange("email", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Secondary Email</Label>
                    <Input value={formData.emailSecondary || ""} onChange={(e) => handleChange("emailSecondary", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Mobile Phone</Label>
                    <Input value={formData.phone || ""} onChange={(e) => handleChange("phone", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Home Phone</Label>
                    <Input value={formData.phoneHome || ""} onChange={(e) => handleChange("phoneHome", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Preferred Contact Method</Label>
                    <SelectField value={formData.preferredContactMethod || ""} onChange={(e) => handleChange("preferredContactMethod", e.target.value)}>
                      <option value="">Any</option>
                      <option value="Email">Email</option>
                      <option value="Mobile">Mobile</option>
                      <option value="Phone">Phone</option>
                    </SelectField>
                  </div>
                </div>
                <div>
                  <h4 className="text-sm font-semibold mb-3 border-b pb-2">Residential Address</h4>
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
                      <Input value={formData.residentialState || ""} onChange={(e) => handleChange("residentialState", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Postcode</Label>
                      <Input value={formData.residentialPostcode || ""} onChange={(e) => handleChange("residentialPostcode", e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Country</Label>
                      <Input value={formData.residentialCountry || ""} onChange={(e) => handleChange("residentialCountry", e.target.value)} />
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="employment" className="mt-0 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="space-y-1.5">
                    <Label>Employment Status</Label>
                    <SelectField value={formData.employmentStatus || ""} onChange={(e) => handleChange("employmentStatus", e.target.value)}>
                      <option value="">Select...</option>
                      <option value="Employed">Employed</option>
                      <option value="Self-Employed">Self-Employed</option>
                      <option value="Retired">Retired</option>
                      <option value="Unemployed">Unemployed</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Employer Name</Label>
                    <Input value={formData.employerName || ""} onChange={(e) => handleChange("employerName", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Occupation</Label>
                    <Input value={formData.occupation || ""} onChange={(e) => handleChange("occupation", e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>ANZSCO Code</Label>
                    <Input value={formData.anzscoCode || ""} onChange={(e) => handleChange("anzscoCode", e.target.value)} />
                  </div>
                </div>
                <h4 className="text-sm font-semibold mb-3 border-b pb-2 pt-4">Superannuation</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="flex items-center gap-3 pt-4">
                    <Switch checked={formData.smsfMember || false} onCheckedChange={(v) => handleChange("smsfMember", v)} />
                    <Label>SMSF Member</Label>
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
                </div>
              </TabsContent>

              <TabsContent value="kyc" className="mt-0 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4">
                  <div className="flex items-center gap-3 pt-6">
                    <Switch checked={formData.idVerified || false} onCheckedChange={(v) => handleChange("idVerified", v)} />
                    <Label>ID Verified</Label>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Verification Date</Label>
                    <Input type="date" value={formData.verificationDate?.split("T")[0] || ""} onChange={(e) => handleChange("verificationDate", e.target.value ? new Date(e.target.value).toISOString() : null)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>ID Document Type</Label>
                    <SelectField value={formData.idDocumentType || ""} onChange={(e) => handleChange("idDocumentType", e.target.value)}>
                      <option value="">Select...</option>
                      <option value="Passport">Passport</option>
                      <option value="Driver Licence">Driver's Licence</option>
                      <option value="Medicare">Medicare Card</option>
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="flex items-center gap-2">ID Document Number <LockKeyhole className="size-3 text-muted-foreground" /></Label>
                    <Input type="password" value={formData.idDocumentNumber || ""} onChange={(e) => handleChange("idDocumentNumber", e.target.value)} placeholder="••••••••" />
                  </div>
                  <div className="flex items-center gap-3 pt-6">
                    <Switch checked={formData.pepFlag || false} onCheckedChange={(v) => handleChange("pepFlag", v)} />
                    <Label>PEP (Politically Exposed Person)</Label>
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
                </div>
              </TabsContent>

            </div>
          </Tabs>
        </div>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-border/60 bg-background mt-auto">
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
      </DialogContent>
    </Dialog>
  );
}
