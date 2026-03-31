"use client";

import type { CrmLeadRecord } from "@/hooks/use-crm-leads";
import { useDashboardOverviewQuery } from "@/hooks/use-dashboard-overview";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  BarChart,
  Bar,
  Tooltip,
} from "recharts";

function funnelFromApi(apiLeads: CrmLeadRecord[]) {
  const stageData = [
    { stage: "New", count: apiLeads.filter((x) => x.status === "NEW").length },
    {
      stage: "Contacted",
      count: apiLeads.filter((x) => x.status === "CONTACTED").length,
    },
    {
      stage: "Qualified",
      count: apiLeads.filter((x) => x.status === "QUALIFIED").length,
    },
    {
      stage: "Proposal",
      count: apiLeads.filter((x) => x.status === "PROPOSAL").length,
    },
    {
      stage: "Negotiation",
      count: apiLeads.filter((x) => x.status === "NEGOTIATION").length,
    },
  ];
  const scoreSum = apiLeads.reduce((s, l) => s + (l.leadScore ?? 0), 0);
  const total = Math.max(1, apiLeads.length);
  const won = apiLeads.filter((x) => x.status === "CLOSED_WON").length;
  const conversionPct = Math.round((won / total) * 100);
  return { stageData, scoreSum, conversionPct };
}

export function CrmInsights({ apiLeads }: { apiLeads: CrmLeadRecord[] }) {
  const { data: overview } = useDashboardOverviewQuery("monthly", "full");

  const { stageData, scoreSum, conversionPct } = funnelFromApi(apiLeads);

  const areaData = stageData.map((s) => ({
    m: s.stage,
    v: s.count,
  }));

  const team = overview?.team as { activeMembers?: number } | undefined;
  const activeMembers = team?.activeMembers ?? 0;

  const uniqueCompanies = new Set(
    apiLeads.map((l) => l.companyName?.trim()).filter(Boolean),
  ).size;

  const totalLeadDisplay = scoreSum.toLocaleString();

  return (
    <section className="grid gap-4 lg:grid-cols-3">
      <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85 lg:col-span-2">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold">Pipeline by stage</p>
          <p className="text-xs text-muted-foreground">Live lead counts</p>
        </div>
        <div className="h-[170px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={areaData} margin={{ top: 10, right: 8, left: -22, bottom: 0 }}>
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
        <p className="mb-1 text-[10px] text-muted-foreground">From GET /api/crm/leads</p>
        <div className="mt-2 h-[170px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={stageData} margin={{ top: 10, right: 0, left: -16, bottom: 10 }}>
              <XAxis
                dataKey="stage"
                tickLine={false}
                axisLine={false}
                fontSize={10}
                interval={0}
                angle={-20}
                textAnchor="end"
              />
              <Tooltip />
              <Bar dataKey="count" radius={[6, 6, 0, 0]} fill="#6366F1" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Team (tenant)
        </p>
        <p className="mt-1 text-3xl font-black tracking-tight">{activeMembers}</p>
        <p className="text-[10px] text-muted-foreground">From dashboard overview</p>
      </div>
      <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Companies (unique)
        </p>
        <p className="mt-1 text-3xl font-black tracking-tight">{uniqueCompanies}</p>
      </div>
      <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Lead score (sum)
        </p>
        <p className="mt-1 text-3xl font-black tracking-tight">{totalLeadDisplay}</p>
      </div>
      <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          Win rate
        </p>
        <p className="mt-1 text-3xl font-black tracking-tight">{conversionPct}%</p>
      </div>
    </section>
  );
}
