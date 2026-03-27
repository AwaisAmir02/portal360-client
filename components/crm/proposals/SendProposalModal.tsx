"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";

const proposalTemplates = [
  {
    id: "retainer",
    label: "Monthly Retainer",
    subject: "Monthly advisory retainer proposal",
    section: "Includes monthly bookkeeping, advisory and compliance support.",
    terms: "50% upfront, 50% on acceptance.",
  },
  {
    id: "implementation",
    label: "Implementation Package",
    subject: "Implementation and onboarding proposal",
    section: "Covers setup, migration, training and first-month optimization.",
    terms: "Milestone based billing over 3 milestones.",
  },
  {
    id: "tax",
    label: "Tax & Compliance",
    subject: "Tax compliance annual proposal",
    section: "Annual filing, quarterly BAS support and compliance review.",
    terms: "Payable within 14 days.",
  },
];

export function SendProposalModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [templateId, setTemplateId] = React.useState(proposalTemplates[0].id);
  const [subject, setSubject] = React.useState(proposalTemplates[0].subject);
  const [scope, setScope] = React.useState(proposalTemplates[0].section);
  const [terms, setTerms] = React.useState(proposalTemplates[0].terms);

  React.useEffect(() => {
    if (!open) return;
    const selected = proposalTemplates.find((t) => t.id === templateId) ?? proposalTemplates[0];
    setSubject(selected.subject);
    setScope(selected.section);
    setTerms(selected.terms);
  }, [templateId, open]);

  return (
    <CrmModalShell
      open={open}
      onClose={onClose}
      title="Send Proposal"
      subtitle="Create and send proposal to lead/client"
      maxWidth="max-w-3xl"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="outline" size="sm">
            Save draft
          </Button>
          <Button size="sm" className="bg-[#6366F1] text-white hover:bg-[#5558E3]">
            Send proposal
          </Button>
        </>
      }
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <Input placeholder="Proposal name" />
        <Input placeholder="Recipient email" />
        <Input placeholder="Client contact person" />
        <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm">
          <option>Select organization</option>
          <option>Aileen Hampton</option>
          <option>Alexandra Rivers</option>
        </select>
        <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm">
          <option>Deal source</option>
          <option>Inbound</option>
          <option>Referral</option>
          <option>Upsell</option>
        </select>
        <Input type="date" />
      </div>

      <div className="mt-4 rounded-xl border border-border/60 bg-muted/15 p-3">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Template loader</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <select
            className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm"
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value)}
          >
            {proposalTemplates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 rounded-lg"
            onClick={() => {
              const selected = proposalTemplates.find((t) => t.id === templateId) ?? proposalTemplates[0];
              setSubject(selected.subject);
              setScope(selected.section);
              setTerms(selected.terms);
            }}
          >
            Load template
          </Button>
        </div>
      </div>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Subject</label>
          <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Currency / Amount</label>
          <div className="grid grid-cols-2 gap-2">
            <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm">
              <option>AUD</option>
              <option>USD</option>
            </select>
            <Input placeholder="5000" />
          </div>
        </div>
      </div>

      <div className="mt-3">
        <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Scope of work</label>
        <textarea className="min-h-[90px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm" value={scope} onChange={(e) => setScope(e.target.value)} />
      </div>
      <div className="mt-3">
        <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Payment terms</label>
        <textarea className="min-h-[74px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm" value={terms} onChange={(e) => setTerms(e.target.value)} />
      </div>
      <div className="mt-3">
        <label className="mb-1 block text-xs font-semibold uppercase text-muted-foreground">Message</label>
        <textarea className="min-h-[84px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm" placeholder="Add personalized note..." />
      </div>

      <div className="mt-4 rounded-xl border border-dashed border-border/60 p-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Template preview</p>
        <p className="mt-1 text-sm font-semibold">{subject}</p>
        <p className="mt-1 text-xs text-muted-foreground">{scope}</p>
      </div>
    </CrmModalShell>
  );
}

