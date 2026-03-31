"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { useCreateCrmContactMutation } from "@/hooks/use-crm-contacts";
import { useCrmLeadsQuery } from "@/hooks/use-crm-leads";
import { apiErrorMessage } from "@/lib/api-client";
import { Loader2 } from "lucide-react";

export function AddContactModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createContact = useCreateCrmContactMutation();
  const { data: leads = [] } = useCrmLeadsQuery();
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [jobTitle, setJobTitle] = React.useState("");
  const [companyName, setCompanyName] = React.useState("");
  const [crmLeadId, setCrmLeadId] = React.useState("");
  const [notes, setNotes] = React.useState("");

  React.useEffect(() => {
    if (!open) return;
    createContact.reset();
    setFirstName("");
    setLastName("");
    setEmail("");
    setPhone("");
    setJobTitle("");
    setCompanyName("");
    setCrmLeadId("");
    setNotes("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const hasName = firstName.trim() || lastName.trim();
    const hasEmail = email.trim();
    const hasPhone = phone.trim();
    if (!hasName && !hasEmail && !hasPhone) return;
    createContact.mutate(
      {
        firstName: firstName.trim() || undefined,
        lastName: lastName.trim() || undefined,
        email: hasEmail ? email.trim().toLowerCase() : undefined,
        phone: phone.trim() || undefined,
        jobTitle: jobTitle.trim() || undefined,
        companyName: companyName.trim() || undefined,
        crmLeadId: crmLeadId || undefined,
        notes: notes.trim() || undefined,
      },
      { onSuccess: () => onClose() },
    );
  };

  const errMsg = createContact.isError ? apiErrorMessage(createContact.error) : null;
  const canSubmit =
    Boolean(firstName.trim() || lastName.trim() || email.trim() || phone.trim());

  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title="Add CRM contact"
      subtitle="People linked to your pipeline (POST /api/crm/contacts). Not the same as workspace login users."
      maxWidth="max-w-lg"
      footer={
        <>
          <Button variant="outline" size="sm" type="button" onClick={onClose} disabled={createContact.isPending}>
            Cancel
          </Button>
          <Button
            size="sm"
            type="submit"
            form="add-crm-contact-form"
            className="bg-[#6366F1] text-white hover:bg-[#5558E3]"
            disabled={createContact.isPending || !canSubmit}
          >
            {createContact.isPending ? (
              <>
                <Loader2 className="mr-1.5 size-4 animate-spin" />
                Saving…
              </>
            ) : (
              "Save contact"
            )}
          </Button>
        </>
      }
    >
      <form id="add-crm-contact-form" className="space-y-3" onSubmit={handleSubmit}>
        {errMsg ? (
          <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {errMsg}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Provide at least one of: <strong>email</strong>, <strong>phone</strong>, or <strong>name</strong>.
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <label className="text-xs font-semibold uppercase text-muted-foreground">First name</label>
            <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} className="h-11" />
          </div>
          <div className="grid gap-2">
            <label className="text-xs font-semibold uppercase text-muted-foreground">Last name</label>
            <Input value={lastName} onChange={(e) => setLastName(e.target.value)} className="h-11" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <label className="text-xs font-semibold uppercase text-muted-foreground">Email</label>
            <Input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@company.com"
              className="h-11"
            />
          </div>
          <div className="grid gap-2">
            <label className="text-xs font-semibold uppercase text-muted-foreground">Phone</label>
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} className="h-11" />
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <label className="text-xs font-semibold uppercase text-muted-foreground">Job title</label>
            <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className="h-11" />
          </div>
          <div className="grid gap-2">
            <label className="text-xs font-semibold uppercase text-muted-foreground">Company</label>
            <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="h-11" />
          </div>
        </div>
        <div className="grid gap-2">
          <label className="text-xs font-semibold uppercase text-muted-foreground">Link to deal / lead</label>
          <select
            className="h-11 w-full rounded-lg border border-border/60 bg-background px-3 text-sm"
            value={crmLeadId}
            onChange={(e) => setCrmLeadId(e.target.value)}
          >
            <option value="">— None —</option>
            {leads.map((l) => (
              <option key={l.id} value={l.id}>
                {l.title}
                {l.companyName ? ` (${l.companyName})` : ""}
              </option>
            ))}
          </select>
        </div>
        <div className="grid gap-2">
          <label className="text-xs font-semibold uppercase text-muted-foreground">Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="min-h-[72px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm"
            placeholder="Context, preferences…"
          />
        </div>
      </form>
    </CrmModalShell>
  );
}

export function ShareInviteModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title="Share invite"
      subtitle="Coming soon — connect to your email provider."
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Close
          </Button>
        </>
      }
      maxWidth="max-w-xl"
    >
      <p className="text-sm text-muted-foreground">
        Invitations will use your org defaults. Use <strong>Add CRM contact</strong> for people in the pipeline.
      </p>
    </CrmModalShell>
  );
}
