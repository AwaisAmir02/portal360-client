"use client";

import * as React from "react";
import type { CrmLeadRecord } from "@/hooks/use-crm-leads";
import { useDashboardOverviewQuery } from "@/hooks/use-dashboard-overview";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
  Tooltip,
} from "recharts";
import type { CrmStats } from "@/hooks/use-crm-stats";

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

const PIE_COLORS = ["#6366F1", "#8B5CF6", "#06B6D4", "#22C55E", "#F59E0B", "#EF4444", "#64748B"];
const RANGE_OPTIONS = [
  { id: "daily", label: "Daily", days: 1 },
  { id: "weekly", label: "Weekly", days: 7 },
  { id: "monthly", label: "Monthly", days: 30 },
  { id: "yearly", label: "Yearly", days: 365 },
] as const;

export function CrmInsights({ apiLeads, stats }: { apiLeads: CrmLeadRecord[]; stats?: CrmStats | null }) {
  const { data: overview } = useDashboardOverviewQuery("monthly", "full");
  const [range, setRange] = React.useState<(typeof RANGE_OPTIONS)[number]["id"]>("monthly");
  const rangeMeta = RANGE_OPTIONS.find((x) => x.id === range) ?? RANGE_OPTIONS[2];
  const periodLeads = React.useMemo(() => {
    const cutoff = Date.now() - rangeMeta.days * 24 * 60 * 60 * 1000;
    return apiLeads.filter((lead) => {
      const ts = Date.parse(lead.updatedAt || lead.createdAt);
      return Number.isFinite(ts) && ts >= cutoff;
    });
  }, [apiLeads, rangeMeta.days]);

  const { stageData, scoreSum, conversionPct } = funnelFromApi(periodLeads);
  const pieData = React.useMemo(() => {
    const src = stats?.byStatus;
    if (!src || range !== "monthly") return stageData.map((x) => ({ name: x.stage, value: x.count }));
    return Object.entries(src).map(([k, v]) => ({ name: k.replace(/_/g, " "), value: v }));
  }, [range, stageData, stats?.byStatus]);

  const areaData = stageData.map((s) => ({
    m: s.stage,
    v: s.count,
  }));

  const team = overview?.team as { activeMembers?: number } | undefined;
  const activeMembers = team?.activeMembers ?? 0;

  const uniqueCompanies = (range === "monthly" ? stats?.uniqueCompanies : undefined) ?? new Set(
    periodLeads.map((l) => l.companyName?.trim()).filter(Boolean),
  ).size;

  const totalLeadDisplay = ((range === "monthly" ? stats?.scoreSum : undefined) ?? scoreSum).toLocaleString();
  const winRate = (range === "monthly" ? stats?.winRate : undefined) ?? conversionPct;

  const spark = React.useMemo(() => {
    const buckets = Array.from({ length: 8 }, (_, i) => ({ x: i + 1, v: 0 }));
    if (!periodLeads.length) return buckets;
    const spanMs = Math.max(1, rangeMeta.days * 24 * 60 * 60 * 1000);
    for (const lead of periodLeads) {
      const ts = Date.parse(lead.updatedAt || lead.createdAt);
      if (!Number.isFinite(ts)) continue;
      const age = Date.now() - ts;
      const ratio = Math.min(0.999, Math.max(0, age / spanMs));
      const idx = Math.min(7, Math.max(0, 7 - Math.floor(ratio * 8)));
      buckets[idx].v += 1;
    }
    return buckets;
  }, [periodLeads, rangeMeta.days]);

  return (
    <section className="grid gap-4 lg:grid-cols-3">
      <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85 lg:col-span-2">
        <div className="mb-2 flex items-center justify-between">
          <p className="text-sm font-semibold">Pipeline by stage</p>
          <div className="inline-flex rounded-lg border border-border/60 bg-background p-1">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                  range === opt.id ? "bg-[#6366F1]/15 text-[#6366F1]" : "text-muted-foreground"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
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
        <p className="mb-1 text-[10px] text-muted-foreground">{rangeMeta.label} window</p>
        <div className="mt-2 h-[170px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Tooltip />
              <Pie data={pieData} dataKey="value" nameKey="name" innerRadius={34} outerRadius={62} paddingAngle={2}>
                {pieData.map((entry, index) => (
                  <Cell key={`${entry.name}-${index}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                ))}
              </Pie>
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4 lg:col-span-3">
        <StatCard title="Team (tenant)" value={String(activeMembers)} subtitle="From dashboard overview" data={spark} />
        <StatCard title="Companies (unique)" value={String(uniqueCompanies)} data={spark} />
        <StatCard title="Lead score (sum)" value={totalLeadDisplay} data={spark} />
        <StatCard title="Win rate" value={`${winRate}%`} data={spark} />
      </div>
    </section>
  );
}

function StatCard({
  title,
  value,
  subtitle,
  data,
}: {
  title: string;
  value: string;
  subtitle?: string;
  data: Array<{ x: number; v: number }>;
}) {
  return (
    <div className="rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{title}</p>
      <p className="mt-1 text-3xl font-black tracking-tight">{value}</p>
      {subtitle ? <p className="text-[10px] text-muted-foreground">{subtitle}</p> : null}
      <div className="mt-2 h-10 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 2, right: 2, left: 2, bottom: 0 }}>
            <Line type="monotone" dataKey="v" stroke="#6366F1" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
