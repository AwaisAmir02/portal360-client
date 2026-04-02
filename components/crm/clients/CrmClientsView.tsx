"use client";

import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useCrmLeadsQuery, type CrmLeadRecord } from "@/hooks/use-crm-leads";
import { Download, Filter, Loader2, RefreshCw, Search } from "lucide-react";
import * as React from "react";

type CompanyRow = {
  id: string;
  name: string;
  email: string;
  leadCount: number;
  openLeads: number;
  status: "active" | "inactive";
  totalScore: number;
};

function buildCompanyRows(leads: CrmLeadRecord[]): CompanyRow[] {
  const map = new Map<string, CrmLeadRecord[]>();
  for (const l of leads) {
    const key = (l.companyName?.trim() || "Independent / no company").toLowerCase();
    const arr = map.get(key) ?? [];
    arr.push(l);
    map.set(key, arr);
  }
  const rows: CompanyRow[] = [];
  for (const [, group] of map) {
    const name =
      group[0].companyName?.trim() || "Independent / no company";
    const open = group.filter((x) => x.status !== "CLOSED_LOST" && x.status !== "CLOSED_WON").length;
    const email = group.map((x) => x.email).find(Boolean) ?? "—";
    const score = group.reduce((s, x) => s + (x.leadScore ?? 0), 0);
    rows.push({
      id: name,
      name,
      email: email || "—",
      leadCount: group.length,
      openLeads: open,
      status: open > 0 ? "active" : "inactive",
      totalScore: score,
    });
  }
  return rows.sort((a, b) => b.leadCount - a.leadCount);
}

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
  const { data: leads = [], isLoading, refetch, isFetching } = useCrmLeadsQuery();
  const [viewMode, setViewMode] = React.useState<"table" | "card" | "hierarchy" | "lodgements">("table");
  const [showAdvancedFilters, setShowAdvancedFilters] = React.useState(false);
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "inactive">("all");

  const companies = React.useMemo(() => buildCompanyRows(leads), [leads]);

  const filtered = companies.filter((c) => {
    const q = query.toLowerCase().trim();
    if (statusFilter !== "all" && c.status !== statusFilter) return false;
    return !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q);
  });

  const metrics = React.useMemo(() => {
    const total = companies.length;
    const active = companies.filter((c) => c.status === "active").length;
    const score = companies.reduce((s, c) => s + c.totalScore, 0);
    const stale = leads.filter((l) => l.status === "NEGOTIATION" || l.status === "PROPOSAL").length;
    return { total, active, score, stale };
  }, [companies, leads]);

  if (isLoading) {
    return (
      <div className="flex min-h-[200px] items-center justify-center gap-2 rounded-3xl border border-border/60 bg-white/90 dark:border-white/10">
        <Loader2 className="size-7 animate-spin text-[#6366F1]" />
        <span className="text-sm text-muted-foreground">Loading leads to build companies…</span>
      </div>
    );
  }

  return (
    <section className="rounded-3xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
      <div className="mb-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CrmMetric label="Companies (from leads)" value={metrics.total} accent="from-indigo-500/10 to-indigo-500/5" />
        <CrmMetric label="Active pipelines" value={metrics.active} accent="from-violet-500/10 to-violet-500/5" />
        <CrmMetric label="Total lead score" value={metrics.score.toLocaleString()} accent="from-emerald-500/10 to-emerald-500/5" />
        <CrmMetric label="Late-stage leads" value={metrics.stale} accent="from-amber-500/10 to-amber-500/5" />
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-muted/20 p-2 dark:border-white/10">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => onQueryChange(e.target.value)} placeholder="Search company by name..." className="h-11 rounded-lg border-border/60 bg-background pl-10" />
        </div>
        <Button variant="outline" size="sm" className="h-11 rounded-lg px-3 text-xs" disabled={isFetching} onClick={() => void refetch()}>
          <RefreshCw className={cn("size-3.5", isFetching && "animate-spin")} />
        </Button>
        <Button variant="outline" size="sm" className="h-11 rounded-lg px-3 text-xs" onClick={() => setShowAdvancedFilters((v) => !v)}>
          <Filter className="size-3.5" />
          {showAdvancedFilters ? "Hide Filters" : "Advanced Filters"}
        </Button>
        <div className="inline-flex rounded-lg border border-border/60 bg-background p-1">
          {(["table", "card", "hierarchy", "lodgements"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setViewMode(mode)}
              className={cn(
                "rounded-md px-2.5 py-1 text-[11px] font-semibold uppercase",
                viewMode === mode ? "bg-[#6366F1]/15 text-[#6366F1]" : "text-muted-foreground",
              )}
            >
              {mode}
            </button>
          ))}
        </div>
        <Button variant="outline" size="sm" className="h-11 rounded-lg px-3 text-xs">
          <Download className="size-3.5" />
          Export CSV
        </Button>
        <Button size="sm" className="h-11 rounded-lg px-4 bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={onAddClient}>
          Add Client
        </Button>
      </div>

      {showAdvancedFilters ? (
        <div className="mb-3 grid gap-2 rounded-xl border border-border/60 bg-muted/10 p-3 sm:grid-cols-3">
          <label className="text-xs text-muted-foreground">
            Status
            <select
              className="mt-1 h-10 w-full rounded-lg border border-border/60 bg-background px-3 text-sm"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "inactive")}
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
          <label className="text-xs text-muted-foreground">
            Lead count
            <input className="mt-1 h-10 w-full rounded-lg border border-border/60 bg-background px-3 text-sm" placeholder="e.g. >= 2 (soon)" />
          </label>
          <label className="text-xs text-muted-foreground">
            Score
            <input className="mt-1 h-10 w-full rounded-lg border border-border/60 bg-background px-3 text-sm" placeholder="e.g. > 50 (soon)" />
          </label>
        </div>
      ) : null}

      {viewMode !== "table" ? (
        <div className="rounded-2xl border border-border/60 bg-muted/10 p-6 text-sm text-muted-foreground dark:border-white/10">
          <p className="font-semibold text-foreground">{viewMode.toUpperCase()} VIEW</p>
          <p className="mt-1">
            {viewMode === "card" && "Card layout with client tiles is ready for next pass."}
            {viewMode === "hierarchy" && "Hierarchy layout (parent/child entities) is ready for next pass."}
            {viewMode === "lodgements" && "Lodgements/compliance matrix view is ready for next pass."}
          </p>
        </div>
      ) : (
      <div className="overflow-hidden rounded-2xl border border-border/60 dark:border-white/10">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead>
            <tr className="border-b border-border/60 bg-muted/35 text-[10px] font-bold uppercase tracking-wide text-muted-foreground dark:border-white/10">
              <th className="px-4 py-2">Company</th>
              <th className="px-4 py-2">Status</th>
              <th className="px-4 py-2">Leads</th>
              <th className="px-4 py-2">Open pipeline</th>
              <th className="px-4 py-2">Score</th>
              <th className="px-4 py-2">Contact email</th>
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
                <td className="px-4 py-2.5 text-xs">{c.leadCount}</td>
                <td className="px-4 py-2.5 text-xs">{c.openLeads}</td>
                <td className="px-4 py-2.5 text-xs">{c.totalScore}</td>
                <td className="px-4 py-2.5 text-xs text-[#6366F1]">{c.email}</td>
                <td className="px-4 py-2.5 text-right">
                  <div className="inline-flex gap-1">
                    <Button variant="outline" size="sm" className="h-7 text-xs">
                      View
                    </Button>
                    <Button variant="outline" size="sm" className="h-7 text-xs" onClick={onOpenProposal}>
                      Proposal
                    </Button>
                  </div>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
      )}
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
