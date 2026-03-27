"use client";

import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { crmClients } from "@/components/crm/crm-mock-data";
import { cn } from "@/lib/utils";
import { Download, Filter, RefreshCw, Search } from "lucide-react";

export function CrmClientsView({
  query,
  onQueryChange,
  onAddClient,
  onOpenProposal,
}: {
  query: string;
  onQueryChange: (v: string) => void;
  onAddClient: () => void;
  onOpenProposal: () => void;
}) {
  const filtered = crmClients.filter((c) => {
    const q = query.toLowerCase().trim();
    return !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
  });

  return (
    <section className="rounded-3xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
      <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CrmMetric label="Total entities" value={60} accent="from-indigo-500/10 to-indigo-500/5" />
        <CrmMetric label="Active entities" value={53} accent="from-violet-500/10 to-violet-500/5" />
        <CrmMetric label="Monthly revenue" value={"$100.5"} accent="from-emerald-500/10 to-emerald-500/5" />
        <CrmMetric label="Overdues" value={24} accent="from-amber-500/10 to-amber-500/5" />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-muted/20 p-2 dark:border-white/10">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => onQueryChange(e.target.value)} placeholder="Search client by name..." className="h-9 rounded-lg border-border/60 bg-background pl-9" />
        </div>
        <Button variant="outline" size="sm" className="h-9 rounded-lg text-xs">
          <Filter className="size-3.5" />
          All...
        </Button>
        <Button variant="outline" size="sm" className="h-9 rounded-lg text-xs">
          All Types
        </Button>
        <Button variant="outline" size="sm" className="h-9 rounded-lg text-xs">
          <RefreshCw className="size-3.5" />
        </Button>
        <Button variant="outline" size="sm" className="h-9 rounded-lg text-xs">
          <Download className="size-3.5" />
          Export CSV
        </Button>
        <Button size="sm" className="h-9 rounded-lg bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={onAddClient}>
          Add Client
        </Button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border/60 dark:border-white/10">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead>
            <tr className="border-b border-border/60 bg-muted/35 text-[10px] font-bold uppercase tracking-wide text-muted-foreground dark:border-white/10">
              <th className="px-4 py-2">Client Name</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Type</th>
              <th className="px-4 py-2">Workspace</th>
              <th className="px-4 py-2">Legal Entity</th>
              <th className="px-4 py-2">Worksheets</th>
              <th className="px-4 py-2">Email</th>
              <th className="px-4 py-2 text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((c, i) => (
              <motion.tr
                key={c.id}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.015, duration: 0.2 }}
                className="border-b border-border/40 transition-colors hover:bg-muted/25 dark:border-white/5"
              >
                <td className="px-4 py-2.5 font-medium">{c.name}</td>
                <td className="px-4 py-2.5">
                  <Badge variant="outline" className={cn("text-[10px] uppercase", c.status === "active" ? "bg-emerald-500/10 text-emerald-700" : "bg-slate-500/10 text-slate-600")}>
                    {c.status}
                  </Badge>
                </td>
                <td className="px-4 py-2.5 capitalize text-xs text-muted-foreground">{c.type}</td>
                <td className="px-4 py-2.5 text-xs text-muted-foreground">{c.workspace}</td>
                <td className="px-4 py-2.5 text-xs">{c.legalEntity}</td>
                <td className="px-4 py-2.5 text-xs">{c.worksheets}</td>
                <td className="px-4 py-2.5 text-xs text-[#6366F1]">{c.email}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex gap-1">
                    <Button variant="outline" size="xs">View</Button>
                    <Button variant="outline" size="xs" onClick={onOpenProposal}>Proposal</Button>
                  </div>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CrmMetric({ label, value, accent }: { label: string; value: string | number; accent: string }) {
  return (
    <div className={cn("rounded-2xl border border-border/60 bg-gradient-to-br p-3 dark:border-white/10", accent)}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-3xl font-black tracking-tight">{value}</p>
    </div>
  );
}

