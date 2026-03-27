"use client";

import type { CrmClient, CrmLead } from "@/components/crm/crm-types";
import { ResponsiveContainer, AreaChart, Area, CartesianGrid, XAxis, BarChart, Bar, Tooltip } from "recharts";

const monthlyPipeline = [
  { m: "Jan", v: 8 },
  { m: "Feb", v: 12 },
  { m: "Mar", v: 14 },
  { m: "Apr", v: 11 },
  { m: "May", v: 17 },
  { m: "Jun", v: 19 },
];

export function CrmInsights({ clients, leads }: { clients: CrmClient[]; leads: CrmLead[] }) {
  const activeClients = clients.filter((c) => c.status === "active").length;
  const totalClients = clients.length;
  const totalLeadValue = leads.reduce((sum, lead) => sum + lead.value, 0);
  const totalLeads = Math.max(1, leads.length);
  const closedWon = leads.filter((x) => x.stage === "negotiation").length;
  const conversionPct = Math.round((closedWon / totalLeads) * 100);
  const stageData = [
    { stage: "New", count: leads.filter((x) => x.stage === "new").length },
    { stage: "Contacted", count: leads.filter((x) => x.stage === "contacted").length },
    { stage: "Qualified", count: leads.filter((x) => x.stage === "qualified").length },
    { stage: "Proposal", count: leads.filter((x) => x.stage === "proposal").length },
    { stage: "Negotiation", count: leads.filter((x) => x.stage === "negotiation").length },
  ];

  return (
    <section className="grid gap-4 lg:grid-cols-3">
      <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85 lg:col-span-2">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold">Pipeline Momentum</p>
          <p className="text-xs text-muted-foreground">Last 6 months</p>
        </div>
        <div className="h-[170px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={monthlyPipeline} margin={{ top: 10, right: 8, left: -22, bottom: 0 }}>
              <defs>
                <linearGradient id="crmArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366F1" stopOpacity={0.45} />
                  <stop offset="100%" stopColor="#6366F1" stopOpacity={0.04} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.22} />
              <XAxis dataKey="m" tickLine={false} axisLine={false} fontSize={11} />
              <Tooltip />
              <Area type="monotone" dataKey="v" stroke="#6366F1" strokeWidth={2} fill="url(#crmArea)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <p className="text-sm font-semibold">Funnel Distribution</p>
        <div className="mt-2 h-[170px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stageData} margin={{ top: 10, right: 0, left: -16, bottom: 10 }}>
              <XAxis dataKey="stage" tickLine={false} axisLine={false} fontSize={10} interval={0} angle={-20} textAnchor="end" />
              <Tooltip />
              <Bar dataKey="count" radius={[6, 6, 0, 0]} fill="#6366F1" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Active clients</p>
        <p className="mt-1 text-3xl font-black tracking-tight">{activeClients}/{totalClients}</p>
      </div>
      <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Lead value</p>
        <p className="mt-1 text-3xl font-black tracking-tight">${totalLeadValue.toLocaleString()}</p>
      </div>
      <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">Conversion estimate</p>
        <p className="mt-1 text-3xl font-black tracking-tight">{conversionPct}%</p>
      </div>
    </section>
  );
}

