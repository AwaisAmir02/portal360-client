"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CrmLead, CrmTabId } from "@/components/crm/crm-types";
import { crmClients, crmLeads } from "@/components/crm/crm-mock-data";
import { CrmClientsView } from "@/components/crm/clients/CrmClientsView";
import { CrmLeadsView } from "@/components/crm/leads/CrmLeadsView";
import { CrmContactsView } from "@/components/crm/contacts/CrmContactsView";
import { CrmInsights } from "@/components/crm/CrmInsights";
import { AddClientModal } from "@/components/crm/modals/CrmClientModals";
import { AddContactModal, ShareInviteModal } from "@/components/crm/modals/CrmContactAndInviteModals";
import { SendProposalModal } from "@/components/crm/proposals/SendProposalModal";

export function PortalCrmHub() {
  const [leads, setLeads] = React.useState<CrmLead[]>(() => crmLeads.map((x) => ({ ...x })));
  const [tab, setTab] = React.useState<CrmTabId>("clients");
  const [clientQuery, setClientQuery] = React.useState("");
  const [contactQuery, setContactQuery] = React.useState("");
  const [openAddClient, setOpenAddClient] = React.useState(false);
  const [openAddContact, setOpenAddContact] = React.useState(false);
  const [openInvite, setOpenInvite] = React.useState(false);
  const [openProposal, setOpenProposal] = React.useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const raw = window.localStorage.getItem("portal360.crm.leads");
    if (!raw) return;
    try {
      const parsed = JSON.parse(raw) as CrmLead[];
      if (Array.isArray(parsed) && parsed.length > 0) setLeads(parsed);
    } catch {
      // ignore malformed saved state
    }
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem("portal360.crm.leads", JSON.stringify(leads));
  }, [leads]);

  const resetLeads = React.useCallback(() => {
    const baseline = crmLeads.map((x) => ({ ...x }));
    setLeads(baseline);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("portal360.crm.leads", JSON.stringify(baseline));
    }
  }, []);

  return (
    <div className="mx-auto max-w-[1380px] space-y-5 p-4 md:p-6 lg:p-8">
      <section className="rounded-3xl border border-border/60 bg-white/90 p-5 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#6366F1]">Relationship Management</p>
        <h1 className="mt-1 text-5xl font-black tracking-tight text-foreground dark:text-white">Portal 360 CRM</h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          A comprehensive command center for managing clients, leads, contacts and proposal workflows with modern CRM UX.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-border/60 bg-muted/25 p-1 dark:border-white/10">
            {[
              { id: "clients", label: "Clients" },
              { id: "leads", label: "Leads" },
              { id: "contacts", label: "Contacts" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as CrmTabId)}
                className={cn(
                  "rounded-lg px-4 py-1.5 text-xs font-semibold uppercase tracking-wide transition",
                  tab === t.id ? "bg-[#6366F1] text-white shadow-sm shadow-[#6366F1]/30" : "text-muted-foreground hover:bg-background hover:text-foreground"
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" className="h-8 rounded-lg text-xs" onClick={() => setOpenProposal(true)}>
              Send Proposal
            </Button>
            <Button size="sm" className="h-8 rounded-lg bg-[#6366F1] text-xs text-white hover:bg-[#5558E3]" onClick={() => setOpenAddClient(true)}>
              + Add Client
            </Button>
          </div>
        </div>
      </section>

      <CrmInsights clients={crmClients} leads={leads} />

      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
        {tab === "clients" && <CrmClientsView query={clientQuery} onQueryChange={setClientQuery} onAddClient={() => setOpenAddClient(true)} onOpenProposal={() => setOpenProposal(true)} />}
        {tab === "leads" && <CrmLeadsView onOpenProposal={() => setOpenProposal(true)} leads={leads} setLeads={setLeads} onResetBoard={resetLeads} />}
        {tab === "contacts" && <CrmContactsView query={contactQuery} onQueryChange={setContactQuery} onAddContact={() => setOpenAddContact(true)} onShareInvite={() => setOpenInvite(true)} />}
      </motion.div>

      <AddClientModal open={openAddClient} onClose={() => setOpenAddClient(false)} />
      <AddContactModal open={openAddContact} onClose={() => setOpenAddContact(false)} />
      <ShareInviteModal open={openInvite} onClose={() => setOpenInvite(false)} />
      <SendProposalModal open={openProposal} onClose={() => setOpenProposal(false)} />
    </div>
  );
}

