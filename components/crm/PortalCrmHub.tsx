"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CrmTabId } from "@/components/crm/crm-types";
import { CrmLeadsHubSpotView } from "@/components/crm/CrmLeadsHubSpotView";
import { CrmContactsView } from "@/components/crm/contacts/CrmContactsView";
import { CrmInsights } from "@/components/crm/CrmInsights";
import { AddClientModal } from "@/components/crm/modals/CrmClientModals";
import { AddContactModal, ShareInviteModal } from "@/components/crm/modals/CrmContactAndInviteModals";
import { SendProposalModal } from "@/components/crm/proposals/SendProposalModal";
import { useCrmLeadsQuery } from "@/hooks/use-crm-leads";
import { useCrmStatsQuery } from "@/hooks/use-crm-stats";
import { useCrmContactsQuery } from "@/hooks/use-crm-contacts";

export function PortalCrmHub() {
  const [tab, setTab] = React.useState<CrmTabId>("leads");
  const [clientQuery, setClientQuery] = React.useState("");
  const [contactQuery, setContactQuery] = React.useState("");
  const [openAddClient, setOpenAddClient] = React.useState(false);
  const [openAddContact, setOpenAddContact] = React.useState(false);
  const [openInvite, setOpenInvite] = React.useState(false);
  const [openProposal, setOpenProposal] = React.useState(false);
  const [showStats, setShowStats] = React.useState(false);

  const { data: apiLeads = [] } = useCrmLeadsQuery();
  const { data: apiContacts = [] } = useCrmContactsQuery();
  const { data: stats } = useCrmStatsQuery(showStats);
  const clientStats = React.useMemo(() => {
    const clients = new Set(
      apiLeads.map((l) => l.companyName?.trim()).filter(Boolean),
    );
    const active = apiLeads.filter(
      (l) => Boolean(l.companyName?.trim()) && l.status !== "CLOSED_LOST",
    ).length;
    const drafts = apiLeads.filter((l) => l.isDraft).length;
    const withPhone = apiLeads.filter(
      (l) => Boolean(l.companyName?.trim()) && Boolean(l.phone?.trim()),
    ).length;
    return {
      totalClients: clients.size,
      activeClients: active,
      draftClients: drafts,
      withPhone,
    };
  }, [apiLeads]);

  return (
    <div className="mx-auto max-w-[1380px] space-y-5 p-4 md:p-6 lg:p-8">
      <section className="rounded-3xl border border-border/60 bg-white/90 p-5 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#6366F1]">
          Relationship Management
        </p>
        <h1 className="mt-1 text-5xl font-black tracking-tight text-foreground dark:text-white">
          Portal 360 CRM
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
          Leads use the pipeline API; clients save as company leads; CRM contacts are people linked to deals. Team
          directory lists workspace users.
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl border border-border/60 bg-muted/25 p-1 dark:border-white/10">
            {[
              { id: "clients" as const, label: "Clients" },
              { id: "leads" as const, label: "Leads" },
              { id: "contacts" as const, label: "Contacts" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={cn(
                  "rounded-lg px-4 py-1.5 text-xs font-semibold uppercase tracking-wide transition",
                  tab === t.id
                    ? "bg-[#6366F1] text-white shadow-sm shadow-[#6366F1]/30"
                    : "text-muted-foreground hover:bg-background hover:text-foreground",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              className="h-11 rounded-lg px-4 text-sm"
              onClick={() => setOpenProposal(true)}
            >
              Send Proposal
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-11 rounded-lg px-4 text-sm"
              onClick={() => setShowStats((s) => !s)}
            >
              {showStats ? "Hide Stats" : "Stats"}
            </Button>
            <Button
              size="sm"
              className="h-11 rounded-lg px-4 bg-[#6366F1] text-sm text-white hover:bg-[#5558E3]"
              onClick={() => setOpenAddClient(true)}
            >
              + Add Client
            </Button>
          </div>
        </div>
      </section>

      {showStats ? (
        tab === "leads" ? (
          <CrmInsights apiLeads={apiLeads} stats={stats ?? null} />
        ) : tab === "contacts" ? (
          <SimpleStatsRow
            title="Contacts Overview"
            cards={[
              { label: "Total contacts", value: String(apiContacts.length) },
              {
                label: "Linked to lead",
                value: String(apiContacts.filter((c) => c.crmLeadId).length),
              },
              {
                label: "With email",
                value: String(apiContacts.filter((c) => c.email?.trim()).length),
              },
              {
                label: "With phone",
                value: String(apiContacts.filter((c) => c.phone?.trim()).length),
              },
            ]}
          />
        ) : (
          <SimpleStatsRow
            title="Clients Overview"
            cards={[
              { label: "Total clients", value: String(clientStats.totalClients) },
              { label: "Active clients", value: String(clientStats.activeClients) },
              { label: "Draft records", value: String(clientStats.draftClients) },
              { label: "Phone captured", value: String(clientStats.withPhone) },
            ]}
          />
        )
      ) : null}

      <motion.div
        key={tab}
        initial={{ opacity: 0, y: 10, scale: 0.995 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
      >
        {tab === "clients" && <CrmLeadsHubSpotView />}
        {tab === "leads" && <CrmLeadsHubSpotView />}
        {tab === "contacts" && (
          <CrmContactsView
            query={contactQuery}
            onQueryChange={setContactQuery}
            onAddContact={() => setOpenAddContact(true)}
            onShareInvite={() => setOpenInvite(true)}
          />
        )}
      </motion.div>

      <AddClientModal open={openAddClient} onClose={() => setOpenAddClient(false)} />
      <AddContactModal open={openAddContact} onClose={() => setOpenAddContact(false)} />
      <ShareInviteModal open={openInvite} onClose={() => setOpenInvite(false)} />
      <SendProposalModal open={openProposal} onClose={() => setOpenProposal(false)} />
    </div>
  );
}

function SimpleStatsRow({
  title,
  cards,
}: {
  title: string;
  cards: Array<{ label: string; value: string }>;
}) {
  return (
    <section className="space-y-3">
      <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <p className="text-sm font-semibold">{title}</p>
      </div>
      <div className="grid gap-3 md:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85"
          >
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {card.label}
            </p>
            <p className="mt-1 text-3xl font-black tracking-tight">{card.value}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
