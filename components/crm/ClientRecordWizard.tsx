"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { Resolver } from "react-hook-form";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { qk } from "@/lib/query-keys";
import { apiErrorMessage } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { createClientRecord, sendClientRecordInvite, submitClientRecordInvite } from "@/lib/crm/api";
import { Badge } from "@/components/ui/badge";
import { useCrmDirectoryContacts, useCrmEntities, useCrmMutations } from "@/hooks/crm/use-crm";
import type { CrmEntityV2ListRow } from "@/lib/crm/types";
import type { CreateCrmClientRecordPayload } from "@/lib/crm/types";
import { motion, AnimatePresence } from "framer-motion";
import { 
  UserRound, 
  Users, 
  Mail, 
  Send, 
  ChevronRight, 
  ChevronLeft, 
  ShieldCheck, 
  Building2, 
  Briefcase, 
  Tags, 
  Info,
  CheckCircle2,
  Settings,
  ShieldAlert,
  ChevronDown,
  UserCheck
} from "lucide-react";
import { cn } from "@/lib/utils";

const clientTypeOptions = [
  "Individual / Couple",
  "Family Group",
  "Business Group",
  "SMSF Only",
  "Corporate Group",
] as const;

const clientStatusOptions = ["Active", "Inactive", "On Hold", "Ceased", "Archived"] as const;
const clientTierOptions = ["Standard", "Premium", "Strategic", "Key"] as const;
const preferredChannelOptions = ["Email", "Phone", "Post", "Portal"] as const;
const kycStatusOptions = ["Not Started", "In Progress", "Verified", "Needs Review", "Failed"] as const;
const amlRiskOptions = ["Low", "Medium", "High"] as const;

function normalizePreferredChannel(v: unknown): unknown {
  if (typeof v !== "string") return v;
  const raw = v.trim();
  if (!raw) return undefined;
  const lower = raw.toLowerCase();
  if (lower === "email") return "Email";
  if (lower === "phone") return "Phone";
  if (lower === "post") return "Post";
  if (lower === "portal") return "Portal";
  return raw;
}

const manualSchema = z.object({
  mode: z.literal("manual"),
  // Invite fields can still exist in the form state, but they are not required in manual mode.
  inviteEmail: z.string().email().optional(),
  inviteFirstName: z.string().optional(),
  inviteLastName: z.string().optional(),
  token: z.string().optional(),

  clientNumber: z.string().optional(),
  clientName: z.string().min(1, "Client name is required"),
  clientType: z.enum(clientTypeOptions),
  clientStatus: z.enum(clientStatusOptions).default("Active"),
  statusChangeDate: z.string().optional(),
  statusChangeReason: z.string().optional(),
  clientSinceDate: z.string().optional(),
  clientTier: z.enum(clientTierOptions).optional(),
  industry: z.string().optional(),
  tagsCsv: z.string().optional(),

  preferredChannel: z.preprocess(
    normalizePreferredChannel,
    z.enum(preferredChannelOptions).optional(),
  ),
  correspondenceName: z.string().optional(),
  correspondenceAddress: z.string().optional(),
  languagePreference: z.string().optional(),
  specialCommunicationNotes: z.string().optional(),
  newsletterOptIn: z.coerce.boolean().optional(),
  doNotMarket: z.coerce.boolean().optional(),

  kycStatus: z.enum(kycStatusOptions).optional(),
  kycLastVerifiedDate: z.string().optional(),
  kycNextReviewDue: z.string().optional(),
  amlRiskRating: z.enum(amlRiskOptions).optional(),
  amlRiskRatingDate: z.string().optional(),
  amlNotes: z.string().optional(),

  clientRiskRating: z.string().optional(),
  riskNotes: z.string().optional(),
  sensitiveClientFlag: z.coerce.boolean().optional(),
  sensitivityReason: z.string().optional(),
  partnerSignOffRequired: z.coerce.boolean().optional(),
  internalNotes: z.string().optional(),

  primaryEntityId: z.string().optional(),
  primaryContactId: z.string().optional(),
  secondaryContactId: z.string().optional(),

  createPrimaryContact: z.boolean().default(false),
  newPrimaryFirstName: z.string().optional(),
  newPrimaryLastName: z.string().optional(),
  newPrimaryEmail: z.string().email().optional(),
  newPrimaryPhone: z.string().optional(),
  newPrimaryHasPortal: z.boolean().default(false),
  newPrimaryPortalPassword: z.string().optional(),
});

const inviteSchema = z.object({
  mode: z.literal("invite"),
  inviteEmail: z.string().email("Enter a valid email address"),
  inviteFirstName: z.string().optional(),
  inviteLastName: z.string().optional(),
  token: z.string().optional(),
});

const schema = z.discriminatedUnion("mode", [manualSchema, inviteSchema]);

type FormValues = z.infer<typeof schema>;
type ManualValues = z.infer<typeof manualSchema>;

function tagsFromCsv(raw?: string): string[] | undefined {
  const t = (raw ?? "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);
  return t.length ? Array.from(new Set(t)) : undefined;
}

function buildPayload(v: ManualValues, resolvedPrimaryContactId?: string): CreateCrmClientRecordPayload {
  return {
    identity: {
      clientNumber: v.clientNumber?.trim() || undefined,
      clientName: v.clientName.trim(),
      clientType: v.clientType,
      clientStatus: v.clientStatus,
      clientSinceDate: v.clientSinceDate?.trim() || undefined,
      clientTier: v.clientTier,
      industry: v.industry?.trim() || undefined,
      tags: tagsFromCsv(v.tagsCsv),
    },
    relationships: {
      primaryEntityId: v.primaryEntityId?.trim() || undefined,
      primaryContactId: (resolvedPrimaryContactId || v.primaryContactId)?.trim() || undefined,
      secondaryContactId: v.secondaryContactId?.trim() || undefined,
    },
    comms: {
      preferredChannel: v.preferredChannel,
      correspondenceName: v.correspondenceName?.trim() || undefined,
      correspondenceAddress: v.correspondenceAddress?.trim() || undefined,
      newsletterOptIn: Boolean(v.newsletterOptIn),
      doNotMarket: Boolean(v.doNotMarket),
      languagePreference: v.languagePreference?.trim() || undefined,
      specialCommunicationNotes: v.specialCommunicationNotes?.trim() || undefined,
    },
    aml: {
      kycStatus: v.kycStatus,
      kycLastVerifiedDate: v.kycLastVerifiedDate?.trim() || undefined,
      kycNextReviewDue: v.kycNextReviewDue?.trim() || undefined,
      amlRiskRating: v.amlRiskRating,
      amlRiskRatingDate: v.amlRiskRatingDate?.trim() || undefined,
      amlNotes: v.amlNotes?.trim() || undefined,
    },
    internal: {
      clientRiskRating: v.clientRiskRating?.trim() || undefined,
      riskNotes: v.riskNotes?.trim() || undefined,
      sensitiveClientFlag: Boolean(v.sensitiveClientFlag),
      sensitivityReason: v.sensitivityReason?.trim() || undefined,
      partnerSignOffRequired: Boolean(v.partnerSignOffRequired),
      internalNotes: v.internalNotes?.trim() || undefined,
    },
  };
}

export function ClientRecordWizard(props: {
  inviteToken?: string;
  onCreated?: (opts?: { keepOpen?: boolean }) => void;
}) {
  const [step, setStep] = useState(props.inviteToken ? 1 : 0); // 0: Mode, 1: Identity, 2: Links, 3: Details
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [createdClientId, setCreatedClientId] = useState<string | null>(null);
  const router = useRouter();
  const qc = useQueryClient();

  const { data: entitiesData } = useCrmEntities(undefined, { pageSize: 100 });
  const entities = (entitiesData?.rows ?? []) as CrmEntityV2ListRow[];
  const { data: directoryContacts } = useCrmDirectoryContacts(!props.inviteToken);

  const contactOptions = useMemo(() => {
    const rows = (directoryContacts ?? []) as Array<{ id: string; firstName?: string; lastName?: string; email?: string }>;
    return rows.map((c) => ({
      id: c.id,
      label: `${(c.firstName ?? "").trim()} ${(c.lastName ?? "").trim()}`.trim() || c.email || c.id,
    }));
  }, [directoryContacts]);

  const { createStandaloneContact, syncPortalLoginFromContact } = useCrmMutations();

  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as unknown as Resolver<FormValues>,
    defaultValues: {
      mode: "manual",
      clientType: "Family Group",
      clientStatus: "Active",
      clientTier: "Standard",
    },
  });

  useEffect(() => {
    form.setValue("tagsCsv", tags.join(","));
  }, [tags, form]);

  const mode = form.watch("mode");
  const inviteToken = useMemo(() => props.inviteToken?.trim() || form.watch("token")?.trim() || "", [props.inviteToken, form]);

  const showToast = (next: { type: "success" | "error"; text: string }, ms = 3500) => {
    setToast(next);
    setTimeout(() => setToast(null), ms);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setBusy(true);
    try {
      if (values.mode === "invite") {
        const email = values.inviteEmail.trim();
        const res = await sendClientRecordInvite({
          email,
          recordId: undefined,
        });
        const token = res.token ?? "";
        if (token) form.setValue("token", token);
        showToast({ type: "success", text: "Invite sent successfully." }, 5000);
        return;
      }

      let primaryContactId = values.primaryContactId;

      // Handle new contact creation
      if (values.createPrimaryContact && values.newPrimaryEmail) {
        const contactRes = await createStandaloneContact.mutateAsync({
          firstName: values.newPrimaryFirstName || "",
          lastName: values.newPrimaryLastName || "",
          email: values.newPrimaryEmail,
          phone: values.newPrimaryPhone,
          hasPortalAccess: values.newPrimaryHasPortal,
          portalPassword: values.newPrimaryPortalPassword,
        });
        if (contactRes?.id) {
          primaryContactId = contactRes.id;
        }
      }

      const payload = buildPayload(values, primaryContactId);
      if (props.inviteToken) {
        await submitClientRecordInvite(props.inviteToken, payload);
        showToast({ type: "success", text: "Submitted successfully." });
        void qc.invalidateQueries({ queryKey: ["crm", "client-records"] });
        void qc.invalidateQueries({ queryKey: ["crm", "client-records-list"] });
        void qc.invalidateQueries({ queryKey: qk.crmHierarchy });
        void qc.invalidateQueries({ queryKey: ["crm", "entities"] });
        props.onCreated?.({ keepOpen: false });
        return;
      }
      const res = await createClientRecord(payload);
      showToast({ type: "success", text: "Client record created." });
      void qc.invalidateQueries({ queryKey: ["crm", "client-records"] });
      void qc.invalidateQueries({ queryKey: ["crm", "client-records-list"] });
      void qc.invalidateQueries({ queryKey: qk.crmHierarchy });
      void qc.invalidateQueries({ queryKey: ["crm", "entities"] });
      setCreatedClientId(res.record.id);
      setStep(4); // Success step
    } catch (e) {
      showToast({ type: "error", text: apiErrorMessage(e) || "Save failed." }, 9000);
    } finally {
      setBusy(false);
    }
  }, (errors) => {
    const firstError = Object.values(errors)[0] as any;
    showToast({ type: "error", text: firstError?.message || "Please fix the validation errors." }, 6000);
  });

  const goNext = async () => {
    let fields: any[] = [];
    if (step === 1) fields = ["clientName", "clientType"];
    
    const valid = await form.trigger(fields);
    if (valid) setStep((s) => s + 1);
  };

  return (
    <form onSubmit={onSubmit} className="relative min-h-[500px] pb-20">
      {/* Header */}
      <div className="mb-6">
        <h2 className="text-lg font-bold tracking-tight text-foreground">Add New Client</h2>
        <p className="text-xs text-muted-foreground">
          {step === 0 ? "Select setup method" : `Step ${step} of 3 · ${step === 1 ? "Identity" : step === 2 ? "Relationships" : "Advanced"}`}
        </p>
      </div>

      <AnimatePresence mode="wait">
        {step === 0 && !props.inviteToken && (
          <motion.div
            key="step0"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="grid gap-4 md:grid-cols-2"
          >
            <button
              type="button"
              onClick={() => {
                form.setValue("mode", "manual");
                setStep(1);
              }}
              className="group relative flex flex-col items-start rounded-2xl border-2 border-border/60 bg-card p-6 text-left transition-all hover:border-indigo-500 hover:shadow-xl hover:shadow-indigo-500/10"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                <Settings className="size-6" />
              </div>
              <h3 className="mb-2 font-bold text-foreground">Manual Setup</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Manually enter client details, classifications, and primary relationships.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                form.setValue("mode", "invite");
                setStep(1);
              }}
              className="group relative flex flex-col items-start rounded-2xl border-2 border-border/60 bg-card p-6 text-left transition-all hover:border-emerald-500 hover:shadow-xl hover:shadow-emerald-500/10"
            >
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <Send className="size-6" />
              </div>
              <h3 className="mb-2 font-bold text-foreground">Invite via Email</h3>
              <p className="text-sm text-muted-foreground leading-relaxed">
                Send a secure link to the client to complete their own record setup.
              </p>
            </button>
          </motion.div>
        )}

        {step === 1 && (
          <motion.div
            key="step1"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            {mode === "invite" ? (
              <Card className="rounded-2xl border-emerald-500/20 bg-emerald-500/5 backdrop-blur-sm">
                <CardContent className="pt-6">
                  <div className="flex items-start gap-4">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                      <Mail className="size-5" />
                    </div>
                    <div className="flex-1 space-y-4">
                      <div>
                        <h4 className="font-bold text-foreground">Send Client Invitation</h4>
                        <p className="text-xs text-muted-foreground">The client will receive an email to securely provide their details.</p>
                      </div>
                      <div className="grid gap-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">First Name</label>
                            <Input placeholder="John" {...form.register("inviteFirstName")} className="h-10 rounded-xl" />
                          </div>
                          <div className="space-y-1.5">
                            <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Last Name</label>
                            <Input placeholder="Smith" {...form.register("inviteLastName")} className="h-10 rounded-xl" />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Client Email Address</label>
                          <div className="flex gap-2">
                            <Input 
                              placeholder="client@example.com" 
                              type="email" 
                              {...form.register("inviteEmail")} 
                              className="h-11 rounded-xl"
                            />
                            <Button 
                              type="submit" 
                              disabled={busy}
                              className="h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 px-6 font-bold text-white shadow-lg shadow-emerald-500/20"
                            >
                              {busy ? "Sending..." : "Send Invite"}
                            </Button>
                          </div>
                        </div>
                      </div>
                      {inviteToken && (
                        <div className="rounded-lg bg-emerald-500/10 p-3 text-[11px] text-emerald-700 dark:text-emerald-400">
                          Invite sent! Token: <code className="font-mono font-bold">{inviteToken}</code>
                        </div>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-6">
                <Card className="overflow-hidden rounded-2xl border-border/60 bg-white/40 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/60">
                  <CardHeader className="px-5 py-4 bg-muted/20 dark:bg-white/5 border-b border-border/40">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                        <UserRound className="size-4" />
                      </div>
                      <CardTitle className="text-sm font-bold">Identity & Classification</CardTitle>
                    </div>
                  </CardHeader>
                  <CardContent className="p-5 grid gap-4 md:grid-cols-2">
                    <div className="md:col-span-2 space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        Client Name <span className="text-red-500 font-bold">*</span>
                      </label>
                      <Input
                        placeholder='e.g. "The Smith Family" or "Jones Business Group"'
                        {...form.register("clientName")}
                        className="h-10 rounded-xl"
                      />
                      {"clientName" in form.formState.errors && (form.formState.errors as any).clientName && (
                        <p className="text-[10px] font-bold text-red-500 ml-1">
                          {(form.formState.errors as any).clientName?.message}
                        </p>
                      )}
                      <p className="text-[10px] text-muted-foreground italic">Use a household or group label. Legal names belong to Entity records.</p>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Client Number</label>
                      <Input placeholder="e.g. SMI001" {...form.register("clientNumber")} className="h-10 rounded-xl" />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Client Type</label>
                      <SelectField {...form.register("clientType")} className="h-10 rounded-xl">
                        {clientTypeOptions.map((x) => <option key={x} value={x}>{x}</option>)}
                      </SelectField>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Status</label>
                      <SelectField {...form.register("clientStatus")} className="h-10 rounded-xl">
                        {clientStatusOptions.map((x) => <option key={x} value={x}>{x}</option>)}
                      </SelectField>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Tier</label>
                      <SelectField {...form.register("clientTier")} className="h-10 rounded-xl">
                        <option value="">(optional)</option>
                        {clientTierOptions.map((x) => <option key={x} value={x}>{x}</option>)}
                      </SelectField>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Client Since</label>
                      <Input type="date" {...form.register("clientSinceDate")} className="h-10 rounded-xl" />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Industry</label>
                      <Input placeholder="e.g. Professional Services" {...form.register("industry")} className="h-10 rounded-xl" />
                    </div>

                    <div className="md:col-span-2 space-y-2 pt-2 border-t dark:border-white/10">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <Tags className="size-3" /> Client Tags
                      </label>
                      <div className="flex flex-wrap gap-2 mb-2">
                        {tags.map((t, idx) => (
                          <Badge key={idx} variant="secondary" className="bg-indigo-500/10 text-indigo-700 border-indigo-200/50 flex items-center gap-1.5 px-2 py-1">
                            {t}
                            <button 
                              type="button" 
                              onClick={() => setTags(prev => prev.filter((_, i) => i !== idx))}
                              className="hover:text-red-500 transition-colors"
                            >
                              ×
                            </button>
                          </Badge>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <Input 
                          value={tagInput}
                          onChange={(e) => setTagInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              const val = tagInput.trim();
                              if (val && !tags.includes(val)) {
                                setTags(prev => [...prev, val]);
                                setTagInput("");
                              }
                            }
                          }}
                          placeholder="Type tag and press Enter..." 
                          className="h-10 rounded-xl" 
                        />
                        <Button 
                          type="button" 
                          variant="outline" 
                          className="h-10 px-3 rounded-xl border-dashed border-indigo-300 text-indigo-600 hover:bg-indigo-50"
                          onClick={() => {
                            const val = tagInput.trim();
                            if (val && !tags.includes(val)) {
                              setTags(prev => [...prev, val]);
                              setTagInput("");
                            }
                          }}
                        >
                          Add
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}
          </motion.div>
        )}

        {step === 2 && (
          <motion.div
            key="step2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-6"
          >
            <Card className="overflow-hidden rounded-2xl border-border/60 bg-white/40 shadow-sm backdrop-blur-md dark:border-white/10 dark:bg-neutral-950/60">
              <CardHeader className="px-5 py-4 bg-muted/20 dark:bg-white/5 border-b border-border/40">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
                    <Users className="size-4" />
                  </div>
                  <CardTitle className="text-sm font-bold">Primary Relationships</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="p-5 grid gap-6">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Building2 className="size-3" /> Primary Entity
                  </label>
                  <SelectField {...form.register("primaryEntityId")} className="h-11 rounded-xl">
                    <option value="">Select primary entity...</option>
                    {entities.map((e) => (
                      <option key={e.id} value={e.id}>{e.entityName}</option>
                    ))}
                  </SelectField>
                  <div className="flex items-start gap-2 rounded-lg bg-indigo-500/5 p-3 text-[11px] text-indigo-600 dark:text-indigo-400">
                    <Info className="size-3.5 mt-0.5 shrink-0" />
                    <p>This entity will be the root for the client’s visual hierarchy.</p>
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                        <UserCheck className="size-3" /> Primary Contact
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          const next = !form.getValues("createPrimaryContact");
                          form.setValue("createPrimaryContact", next);
                          if (next) {
                            form.setValue("primaryContactId", "");
                          } else {
                            form.setValue("newPrimaryFirstName", "");
                            form.setValue("newPrimaryLastName", "");
                            form.setValue("newPrimaryEmail", "");
                            form.setValue("newPrimaryPhone", "");
                            form.setValue("newPrimaryHasPortal", false);
                            form.setValue("newPrimaryPortalPassword", "");
                          }
                        }}
                        className="text-[10px] font-bold text-indigo-600 hover:underline"
                      >
                        {form.watch("createPrimaryContact") ? "Select Existing" : "Create New"}
                      </button>
                    </div>

                    {!form.watch("createPrimaryContact") ? (
                      <SelectField
                        {...form.register("primaryContactId")}
                        className="h-10 rounded-xl"
                        disabled={Boolean(props.inviteToken)}
                      >
                        <option value="">Select primary contact...</option>
                        {contactOptions.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </SelectField>
                    ) : (
                      <div className="space-y-3 rounded-xl border border-indigo-500/20 bg-indigo-500/5 p-3">
                        <div className="grid grid-cols-2 gap-2">
                          <Input
                            placeholder="First Name"
                            {...form.register("newPrimaryFirstName")}
                            className="h-9 text-xs"
                          />
                          <Input
                            placeholder="Last Name"
                            {...form.register("newPrimaryLastName")}
                            className="h-9 text-xs"
                          />
                        </div>
                        <Input
                          placeholder="Email Address"
                          {...form.register("newPrimaryEmail")}
                          className="h-9 text-xs"
                        />
                        <Input
                          placeholder="Phone Number"
                          {...form.register("newPrimaryPhone")}
                          className="h-9 text-xs"
                        />

                        <div className="flex items-center justify-between gap-3 border-t border-indigo-500/10 pt-2">
                          <label className="flex items-center gap-2 cursor-pointer">
                            <input
                              type="checkbox"
                              {...form.register("newPrimaryHasPortal")}
                              className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                            />
                            <span className="text-[10px] font-bold uppercase text-muted-foreground">
                              Grant Portal Access
                            </span>
                          </label>
                          {form.watch("newPrimaryHasPortal") ? (
                            <Input
                              type="password"
                              placeholder="Set Password"
                              {...form.register("newPrimaryPortalPassword")}
                              className="h-8 w-36 text-[10px]"
                            />
                          ) : null}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                      <UserRound className="size-3" /> Secondary Contact
                    </label>
                    <SelectField {...form.register("secondaryContactId")} className="h-10 rounded-xl" disabled={Boolean(props.inviteToken)}>
                      <option value="">Select secondary contact...</option>
                      {contactOptions.map((c) => (
                        <option key={c.id} value={c.id}>{c.label}</option>
                      ))}
                    </SelectField>
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {step === 3 && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="space-y-4"
          >
            <details className="group rounded-xl border border-border/60 bg-card shadow-sm open:ring-1 open:ring-indigo-500/15 dark:border-white/10 dark:bg-neutral-950/60">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2">
                  <Mail className="size-4 text-indigo-600" />
                  Communication Preferences
                  <span className="text-[10px] font-normal text-muted-foreground">(optional)</span>
                </span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="border-t border-border/50 px-4 pb-4 pt-3 dark:border-white/10">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Preferred Channel</label>
                    <SelectField {...form.register("preferredChannel")} className="h-10 rounded-xl">
                      <option value="">(optional)</option>
                      {preferredChannelOptions.map((x) => <option key={x} value={x}>{x}</option>)}
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Correspondence Name</label>
                    <Input placeholder="e.g. The Smith Family" {...form.register("correspondenceName")} className="h-10 rounded-xl" />
                  </div>
                  <div className="md:col-span-2 space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Address Override</label>
                    <Input placeholder="Correspondence address..." {...form.register("correspondenceAddress")} className="h-10 rounded-xl" />
                  </div>
                </div>
              </div>
            </details>

            <details className="group rounded-xl border border-border/60 bg-card shadow-sm open:ring-1 open:ring-indigo-500/15 dark:border-white/10 dark:bg-neutral-950/60">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-indigo-600" />
                  Compliance &amp; AML
                  <span className="text-[10px] font-normal text-muted-foreground">(optional)</span>
                </span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="border-t border-border/50 px-4 pb-4 pt-3 dark:border-white/10">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">KYC Status</label>
                    <SelectField {...form.register("kycStatus")} className="h-10 rounded-xl">
                      <option value="">Select status...</option>
                      {kycStatusOptions.map((x) => <option key={x} value={x}>{x}</option>)}
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">AML Risk Rating</label>
                    <SelectField {...form.register("amlRiskRating")} className="h-10 rounded-xl">
                      <option value="">Select rating...</option>
                      {amlRiskOptions.map((x) => <option key={x} value={x}>{x}</option>)}
                    </SelectField>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Last Verified</label>
                    <Input type="date" {...form.register("kycLastVerifiedDate")} className="h-10 rounded-xl" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Next Review Due</label>
                    <Input type="date" {...form.register("kycNextReviewDue")} className="h-10 rounded-xl" />
                  </div>
                </div>
              </div>
            </details>

            <details className="group rounded-xl border border-border/60 bg-card shadow-sm open:ring-1 open:ring-indigo-500/15 dark:border-white/10 dark:bg-neutral-950/60">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
                <span className="flex items-center gap-2">
                  <ShieldAlert className="size-4 text-indigo-600" />
                  Internal Risk &amp; Notes
                  <span className="text-[10px] font-normal text-muted-foreground">(optional)</span>
                </span>
                <ChevronDown className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
              </summary>
              <div className="border-t border-border/50 px-4 pb-4 pt-3 dark:border-white/10">
                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Risk Rating</label>
                    <Input placeholder="Low/Med/High" {...form.register("clientRiskRating")} className="h-10 rounded-xl" />
                  </div>
                  <div className="space-y-1.5 flex items-center gap-2 pt-6">
                    <input type="checkbox" id="sensitive" {...form.register("sensitiveClientFlag")} className="size-4 rounded border-border" />
                    <label htmlFor="sensitive" className="text-xs font-bold text-foreground cursor-pointer">Sensitive Client Flag</label>
                  </div>
                  <div className="md:col-span-2 space-y-1.5">
                    <label className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Internal Notes</label>
                    <Input placeholder="Private practice notes..." {...form.register("internalNotes")} className="h-10 rounded-xl" />
                  </div>
                </div>
              </div>
            </details>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center justify-center py-12 text-center"
            >
              <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600 shadow-xl shadow-emerald-500/10">
                <CheckCircle2 className="size-10" />
              </div>
              <h2 className="text-2xl font-bold tracking-tight text-foreground">Client Record Created!</h2>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                <strong>{form.getValues("clientName")}</strong> has been added to your CRM. What would you like to do next?
              </p>
              
              <div className="mt-8 grid w-full max-w-sm gap-3">
                <Button 
                  type="button"
                  className="h-12 rounded-xl bg-indigo-600 font-bold text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-700"
                  onClick={() => {
                    // Navigate to worksheet creation for this client
                    if (createdClientId) {
                      router.push(`/crm/worksheets/new?clientId=${createdClientId}`);
                    }
                    props.onCreated?.({ keepOpen: false });
                  }}
                >
                  <Briefcase className="mr-2 size-4" /> Create Worksheets
                </Button>
                <Button 
                  type="button"
                  variant="outline"
                  className="h-12 rounded-xl border-border/60 font-semibold"
                  onClick={() => props.onCreated?.({ keepOpen: false })}
                >
                  Return to Dashboard
                </Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      {/* Footer Controls */}
      {step < 4 && (
        <div className="fixed bottom-0 left-0 right-0 z-20 flex flex-wrap items-center justify-between gap-3 bg-white/80 p-4 backdrop-blur-md dark:bg-neutral-950/80 border-t border-border/40">
          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((s) => s - 1)}
                className="h-10 rounded-xl border-border/60"
              >
                <ChevronLeft className="mr-2 size-4" /> Back
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 && step < 3 && mode === "manual" && (
              <Button
                type="button"
                onClick={goNext}
                className="h-11 rounded-xl bg-indigo-600 px-8 font-bold text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-700 transition-all"
              >
                Next <ChevronRight className="ml-2 size-4" />
              </Button>
            )}

            {((step === 3 && mode === "manual") || (mode === "invite" && step === 1) || props.inviteToken) && (
              <Button
                type="submit"
                disabled={busy}
                className="h-11 rounded-xl bg-indigo-600 px-10 font-bold text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-700 transition-all"
              >
                {busy ? "Saving..." : props.inviteToken ? "Submit Profile" : mode === "invite" ? "Send Invitation" : "Create Client"}
              </Button>
            )}
          </div>
        </div>
      )}

      {toast && (
        <div
          className={cn(
            "fixed bottom-20 right-4 z-[250] flex items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-bold shadow-2xl animate-in slide-in-from-right-full",
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-950/40 dark:text-emerald-400"
              : "border-red-200 bg-red-50 text-red-700 dark:border-red-500/20 dark:bg-red-950/40 dark:text-red-400"
          )}
        >
          {toast.type === "success" ? <CheckCircle2 className="size-4" /> : <ShieldAlert className="size-4" />}
          {toast.text}
        </div>
      )}
    </form>
  );
}
