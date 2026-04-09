"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { PhoneInput } from "@/components/ui/phone-input";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { useCreateCrmContactMutation } from "@/hooks/use-crm-contacts";
import { useCrmLeadsQuery } from "@/hooks/use-crm-leads";
import { apiErrorMessage } from "@/lib/api-client";
import { Loader2 } from "lucide-react";

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border/60 bg-muted/10 p-4 dark:border-white/10">
      <div className="mb-3 space-y-0.5">
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
        {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      </div>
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
    <div className="space-y-1">
      <label className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </label>
      {children}
    </div>
  );
}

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
      title="Add New Contact"
      subtitle="People at the client or lead that your team works with. Separate from workspace login users."
      maxWidth="max-w-2xl"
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
      <form id="add-crm-contact-form" className="space-y-4" onSubmit={handleSubmit}>
        {errMsg ? (
          <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {errMsg}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Provide at least one of: <strong>email</strong>, <strong>phone</strong>, or <strong>name</strong>. This
          contact can be linked to a specific deal so your team always knows the right person.
        </p>

        <Section title="Contact details" description="Who is this person and how do we reach them?">
          <div className="grid gap-3 sm:grid-cols-2">
            <Labeled label="First name">
              <Input value={firstName} onChange={(e) => setFirstName(e.target.value)} className="h-11" />
            </Labeled>
            <Labeled label="Last name">
              <Input value={lastName} onChange={(e) => setLastName(e.target.value)} className="h-11" />
            </Labeled>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Labeled label="Email">
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@company.com"
                className="h-11"
              />
            </Labeled>
            <Labeled label="Phone">
              <PhoneInput value={phone} onChange={setPhone} />
            </Labeled>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Labeled label="Job title">
              <Input value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} className="h-11" />
            </Labeled>
            <Labeled label="Company">
              <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="h-11" />
            </Labeled>
          </div>
        </Section>

        <Section
          title="CRM linking"
          description="Optional — tie this person to a specific CRM deal/lead so notes and activity stay together."
        >
          <Labeled label="Linked deal / lead">
            <SelectField value={crmLeadId} onChange={(e) => setCrmLeadId(e.target.value)}>
              <option value="">— None —</option>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                  {l.companyName ? ` (${l.companyName})` : ""}
                </option>
              ))}
            </SelectField>
          </Labeled>
        </Section>

        <Section title="Internal notes" description="Anything your team should know when talking to this contact.">
          <Labeled label="Notes">
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="min-h-[90px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm"
              placeholder="Relationship context, preferences, decision-maker notes…"
            />
          </Labeled>
        </Section>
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
