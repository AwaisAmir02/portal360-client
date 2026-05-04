"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import {
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { cn } from "@/lib/utils";
import type { CrmEntityV2 } from "@/lib/crm/types";
import type { CrmLeadRecord, CrmLeadStatus } from "@/hooks/use-crm-leads";
import { BarChart3, PieChart as PieIcon, TrendingUp } from "lucide-react";

const CHART_COLORS = ["#6366F1", "#8b5cf6", "#22c55e", "#f59e0b", "#ef4444", "#0ea5e9", "#ec4899", "#64748b"];

const TOOLTIP_STYLE = {
  borderRadius: 12,
  fontSize: 12,
  border: "1px solid rgba(148,163,184,0.25)",
  background: "rgba(15,23,42,0.94)",
  color: "#E2E8F0",
};

const AXIS_TICK = { fontSize: 11, fill: "#94a3b8" };
const GRID_STROKE = "rgba(148,163,184,0.12)";

function formatLeadStatus(s: CrmLeadStatus): string {
  const m: Record<CrmLeadStatus, string> = {
    NEW: "New",
    CONTACTED: "Contacted",
    QUALIFIED: "Qualified",
    PROPOSAL: "Proposal",
    NEGOTIATION: "Negotiation",
    CLOSED_WON: "Won",
    CLOSED_LOST: "Lost",
  };
  return m[s] ?? s;
}

function buildLeadVolumeTrend(leads: CrmLeadRecord[], windows = 8) {
  const end = new Date();
  end.setHours(23, 59, 59, 999);
  const out: { label: string; leads: number }[] = [];
  for (let i = windows - 1; i >= 0; i--) {
    const windowEnd = new Date(end);
    windowEnd.setDate(windowEnd.getDate() - i * 7);
    const windowStart = new Date(windowEnd);
    windowStart.setDate(windowStart.getDate() - 6);
    windowStart.setHours(0, 0, 0, 0);
    let n = 0;
    for (const l of leads) {
      const d = new Date(l.createdAt);
      if (d >= windowStart && d <= windowEnd) n++;
    }
    out.push({
      label: windowStart.toLocaleDateString(undefined, { month: "short", day: "numeric" }),
      leads: n,
    });
  }
  return out;
}

function chartCardClassName() {
  return cn(
    "relative overflow-hidden rounded-2xl border border-border/60 bg-card/90 p-5 shadow-sm",
    "dark:border-white/10 dark:bg-neutral-950/90",
    "ring-1 ring-black/[0.03] dark:ring-white/[0.04]",
  );
}

/** Match leads to a CRM client (company name or title contains client name). */
function leadBelongsToEntity(lead: CrmLeadRecord, entity: CrmEntityV2): boolean {
  const name = entity.entityName.trim().toLowerCase();
  if (name.length < 1) return false;
  const company = (lead.companyName ?? "").trim().toLowerCase();
  if (company && (company === name || company.includes(name) || name.includes(company))) return true;
  const title = (lead.title ?? "").trim().toLowerCase();
  return title.includes(name);
}

export function CrmHubCharts({
  entities,
  leads,
  filterEntityId = null,
  className,
}: {
  entities: CrmEntityV2[];
  leads: CrmLeadRecord[];
  /** When set, charts only include this entity + its linked leads. */
  filterEntityId?: string | null;
  className?: string;
}) {
  const scopedEntities = useMemo(() => {
    if (!filterEntityId) return entities;
    return entities.filter((e) => e.id === filterEntityId);
  }, [entities, filterEntityId]);

  const scopedLeads = useMemo(() => {
    if (!filterEntityId) return leads;
    const entity = entities.find((e) => e.id === filterEntityId);
    if (!entity) return [];
    return leads.filter((l) => leadBelongsToEntity(l, entity));
  }, [leads, entities, filterEntityId]);

  const filterLabel = useMemo(() => {
    if (!filterEntityId) return null;
    return entities.find((e) => e.id === filterEntityId)?.entityName ?? null;
  }, [entities, filterEntityId]);

  const entityTypeData = useMemo(() => {
    const m: Record<string, number> = {};
    for (const e of scopedEntities) {
      m[e.entityType] = (m[e.entityType] ?? 0) + 1;
    }
    const labelMap: Record<string, string> = {
      COMPANY: "Company", INDIVIDUAL: "Individual", TRUST: "Trust",
      SOLE_TRADER: "Sole Trader", PARTNERSHIP: "Partnership",
      SUPERANNUATION_FUND: "Super Fund", ASSOCIATION: "Association",
      GOVERNMENT_ENTITY: "Government", JOINT_VENTURE: "Joint Venture",
    };
    return Object.entries(m)
      .map(([type, value]) => ({ name: labelMap[type] ?? type, value }))
      .filter((d) => d.value > 0);
  }, [scopedEntities]);

  const entityTypeBreakdown = useMemo(() => {
    const m: Record<string, number> = {};
    for (const e of scopedEntities) {
      m[e.entityType] = (m[e.entityType] ?? 0) + 1;
    }
    const labelMap: Record<string, string> = {
      COMPANY: "Company", INDIVIDUAL: "Individual", TRUST: "Trust",
      SOLE_TRADER: "Sole Trader", PARTNERSHIP: "Partnership",
      SUPERANNUATION_FUND: "Super Fund", ASSOCIATION: "Association",
      GOVERNMENT_ENTITY: "Government", JOINT_VENTURE: "Joint Venture",
    };
    return Object.entries(m)
      .map(([type, value]) => ({ name: labelMap[type] ?? type, value }));
  }, [scopedEntities]);

  const clientHealth = useMemo(() => {
    let active = 0;
    let inactive = 0;
    for (const e of scopedEntities) {
      if (e.status === "ACTIVE") active++;
      else inactive++;
    }
    return { active, inactive };
  }, [scopedEntities]);

  const leadPipelineData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const l of scopedLeads) {
      const key = l.status;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([status, value]) => ({
        name: formatLeadStatus(status as CrmLeadStatus),
        value,
      }))
      .filter((d) => d.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [scopedLeads]);

  const leadTrend = useMemo(() => buildLeadVolumeTrend(scopedLeads), [scopedLeads]);

  const leadTrendYMax = useMemo(() => {
    const maxVal = Math.max(0, ...leadTrend.map((d) => d.leads));
    if (maxVal === 0) return 4;
    const padded = Math.ceil(maxVal * 1.2);
    return Math.max(4, padded);
  }, [leadTrend]);

  const hasAnyData =
    entityTypeData.length > 0 || leadPipelineData.length > 0 || scopedLeads.length > 0;

  const totalLeads = scopedLeads.length;

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className={cn(
        "rounded-3xl border border-border/60 bg-card/60 p-5 shadow-sm backdrop-blur-md md:p-6",
        "dark:border-white/10 dark:bg-neutral-950/70",
        className,
      )}
    >
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#6366F1]">Insights</p>
          <h3 className="mt-1 text-lg font-semibold tracking-tight text-foreground dark:text-white">
            {filterLabel ? (
              <>
                Pipeline · <span className="text-[#6366F1]">{filterLabel}</span>
              </>
            ) : (
              "Pipeline & clients"
            )}
          </h3>
          <p className="mt-0.5 max-w-xl text-xs text-muted-foreground">
            {filterLabel
              ? "Leads matched by company name or title containing this client. Hide charts from the bar above when you need more space."
              : "Firm-wide view. Pick a client in the scope dropdown for accountant-friendly per-client charts."}
          </p>
        </div>
        {scopedEntities.length > 0 ? (
          <div className="flex flex-wrap gap-2 text-[11px]">
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-medium text-emerald-700 dark:text-emerald-300">
              Active {clientHealth.active}
            </span>
            <span className="rounded-full border border-slate-500/25 bg-slate-500/10 px-2.5 py-1 font-medium text-slate-600 dark:text-slate-300">
              Inactive {clientHealth.inactive}
            </span>
          </div>
        ) : null}
      </div>

      {!hasAnyData ? (
        <div className="rounded-2xl border border-dashed border-border/70 bg-muted/15 px-4 py-12 text-center text-sm text-muted-foreground">
          Add clients and leads to populate charts.
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className={chartCardClassName()}>
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex size-10 items-center justify-center rounded-xl bg-[#6366F1]/12 text-[#6366F1] ring-1 ring-[#6366F1]/20">
                  <PieIcon className="size-[18px]" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground dark:text-white">Clients by type</p>
                  <p className="text-xs text-muted-foreground">
                    Entity mix · {scopedEntities.length} client{scopedEntities.length === 1 ? "" : "s"} in scope
                  </p>
                </div>
              </div>
            </div>
            <div className="mb-3 flex flex-wrap gap-1.5">
              {entityTypeBreakdown.map((row, i) => (
                <span
                  key={row.name}
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                    row.value > 0
                      ? "bg-muted/80 text-foreground dark:bg-white/10 dark:text-slate-200"
                      : "text-muted-foreground/70 line-through decoration-muted-foreground/40",
                  )}
                  style={{
                    borderLeft: `3px solid ${CHART_COLORS[i % CHART_COLORS.length]}`,
                  }}
                >
                  {row.name} {row.value}
                </span>
              ))}
            </div>
            <div className="h-[220px] w-full">
              {entityTypeData.length === 0 ? (
                <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No clients yet
                </p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={entityTypeData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={54}
                      outerRadius={82}
                      paddingAngle={entityTypeData.length > 1 ? 2 : 0}
                    >
                      {entityTypeData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} stroke="rgba(15,23,42,0.35)" strokeWidth={1} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      labelStyle={{ color: "#F8FAFC", fontWeight: 600 }}
                      itemStyle={{ color: "#CBD5E1" }}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={40}
                      formatter={(value) => <span className="text-[11px] text-muted-foreground">{value}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className={chartCardClassName()}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex size-10 items-center justify-center rounded-xl bg-violet-500/12 text-violet-600 ring-1 ring-violet-500/25 dark:text-violet-400">
                  <BarChart3 className="size-[18px]" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground dark:text-white">Lead pipeline</p>
                  <p className="text-xs text-muted-foreground">By stage · {totalLeads} leads</p>
                </div>
              </div>
            </div>
            <div className="h-[248px] w-full">
              {leadPipelineData.length === 0 ? (
                <p className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No leads yet
                </p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={leadPipelineData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={0}
                      outerRadius={88}
                      paddingAngle={leadPipelineData.length > 1 ? 1.5 : 0}
                    >
                      {leadPipelineData.map((_, i) => (
                        <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} stroke="rgba(15,23,42,0.25)" strokeWidth={1} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      labelStyle={{ color: "#F8FAFC", fontWeight: 600 }}
                      itemStyle={{ color: "#CBD5E1" }}
                    />
                    <Legend
                      verticalAlign="bottom"
                      height={52}
                      formatter={(value) => <span className="text-[11px] text-muted-foreground">{value}</span>}
                    />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className={cn(chartCardClassName(), "lg:col-span-2")}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="flex size-10 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 ring-1 ring-emerald-500/25 dark:text-emerald-400">
                  <TrendingUp className="size-[18px]" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground dark:text-white">New leads trend</p>
                  <p className="text-xs text-muted-foreground">Leads created per 7-day window · last 8 windows</p>
                </div>
              </div>
              <span className="rounded-full bg-muted/80 px-2.5 py-1 text-[11px] font-medium text-muted-foreground dark:bg-white/10">
                Max {leadTrendYMax} / window
              </span>
            </div>
            <div className="rounded-xl border border-border/50 bg-[#FAFBFC] p-3 dark:border-white/10 dark:bg-black/20">
              <div className="h-[260px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={leadTrend} margin={{ top: 10, right: 12, left: 4, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke={GRID_STROKE} vertical={false} />
                    <XAxis
                      dataKey="label"
                      tick={AXIS_TICK}
                      tickLine={false}
                      axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
                      interval={0}
                      angle={-12}
                      textAnchor="end"
                      height={48}
                    />
                    <YAxis
                      domain={[0, leadTrendYMax]}
                      allowDecimals={false}
                      width={36}
                      tick={AXIS_TICK}
                      tickLine={false}
                      axisLine={{ stroke: "rgba(148,163,184,0.25)" }}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      labelStyle={{ color: "#F8FAFC", fontWeight: 600 }}
                      itemStyle={{ color: "#CBD5E1" }}
                    />
                    <Line
                      type="monotone"
                      dataKey="leads"
                      name="New leads"
                      stroke="#6366F1"
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: "#6366F1", strokeWidth: 0 }}
                      activeDot={{ r: 6, stroke: "#fff", strokeWidth: 1 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.section>
  );
}
