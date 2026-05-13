"use client";

import Link from "next/link";
import type { ComponentType, ReactNode } from "react";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Building2, CalendarClock, DollarSign, Eye, EyeOff, GripVertical, Table2, TrendingUp, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CrmEntityV2, CrmClientRecordV2Row } from "@/lib/crm/types";
import type { CrmLeadRecord, CrmLeadStatus } from "@/hooks/use-crm-leads";

type ContactRow = {
  id: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
  entityName?: string | null;
  role?: string | null;
  hasPortalAccess?: boolean;
};

type Props = {
  leads: CrmLeadRecord[];
  entities: CrmEntityV2[];
  clientRecords: CrmClientRecordV2Row[];
  contacts: ContactRow[];
};

const COLORS = ["#3A67EC", "#22C55E", "#FBAF1A", "#8B5CF6", "#06B6D4", "#EF4444", "#64748B", "#EC4899"];
const STORE_KEY = "crm_overview_dashboard_v1";
const LEAD_CARD_IDS = ["stale-contact", "followup-today", "weighted-pipeline", "close-this-week"] as const;
const CLIENT_CARD_IDS = [
  "clients",
  "entities",
  "contacts",
  "portal-users",
  "unbilled",
  "billed-last-month",
  "pending-invoices",
  "invoiced",
] as const;
const LEAD_WIDGET_IDS = ["lead-source-stage", "lead-stage-bars", "lead-pipeline-value", "lead-service-matrix", "lead-attention"] as const;
const CLIENT_WIDGET_IDS = [
  "client-type-pie",
  "client-industry-pie",
  "client-tier-bar",
  "entity-type-bar",
  "aml-table",
  "partial-table",
  "lodgment-table",
  "billing-table",
] as const;

type LeadCardId = (typeof LEAD_CARD_IDS)[number];
type ClientCardId = (typeof CLIENT_CARD_IDS)[number];
type LeadWidgetId = (typeof LEAD_WIDGET_IDS)[number];
type ClientWidgetId = (typeof CLIENT_WIDGET_IDS)[number];
type Prefs = {
  tab: "leads" | "clients";
  leadVisible: Record<LeadCardId, boolean>;
  clientVisible: Record<ClientCardId, boolean>;
  leadWidgetVisible: Record<LeadWidgetId, boolean>;
  clientWidgetVisible: Record<ClientWidgetId, boolean>;
  leadOrder: LeadCardId[];
  clientOrder: ClientCardId[];
  leadWidgetOrder: LeadWidgetId[];
  clientWidgetOrder: ClientWidgetId[];
};

const defaultPrefs: Prefs = {
  tab: "leads",
  leadVisible: Object.fromEntries(LEAD_CARD_IDS.map((id) => [id, true])) as Record<LeadCardId, boolean>,
  clientVisible: Object.fromEntries(CLIENT_CARD_IDS.map((id) => [id, true])) as Record<ClientCardId, boolean>,
  leadWidgetVisible: Object.fromEntries(LEAD_WIDGET_IDS.map((id) => [id, true])) as Record<LeadWidgetId, boolean>,
  clientWidgetVisible: Object.fromEntries(CLIENT_WIDGET_IDS.map((id) => [id, true])) as Record<ClientWidgetId, boolean>,
  leadOrder: [...LEAD_CARD_IDS],
  clientOrder: [...CLIENT_CARD_IDS],
  leadWidgetOrder: [...LEAD_WIDGET_IDS],
  clientWidgetOrder: [...CLIENT_WIDGET_IDS],
};

function loadPrefs(): Prefs {
  if (typeof window === "undefined") return defaultPrefs;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return defaultPrefs;
    const parsed = JSON.parse(raw) as Partial<Prefs>;
    return {
      tab: parsed.tab === "clients" ? "clients" : "leads",
      leadVisible: { ...defaultPrefs.leadVisible, ...parsed.leadVisible },
      clientVisible: { ...defaultPrefs.clientVisible, ...parsed.clientVisible },
      leadWidgetVisible: { ...defaultPrefs.leadWidgetVisible, ...parsed.leadWidgetVisible },
      clientWidgetVisible: { ...defaultPrefs.clientWidgetVisible, ...parsed.clientWidgetVisible },
      leadOrder: parsed.leadOrder?.filter((x): x is LeadCardId => LEAD_CARD_IDS.includes(x as LeadCardId)) ?? defaultPrefs.leadOrder,
      clientOrder:
        parsed.clientOrder?.filter((x): x is ClientCardId => CLIENT_CARD_IDS.includes(x as ClientCardId)) ?? defaultPrefs.clientOrder,
      leadWidgetOrder:
        parsed.leadWidgetOrder?.filter((x): x is LeadWidgetId => LEAD_WIDGET_IDS.includes(x as LeadWidgetId)) ?? defaultPrefs.leadWidgetOrder,
      clientWidgetOrder:
        parsed.clientWidgetOrder?.filter((x): x is ClientWidgetId => CLIENT_WIDGET_IDS.includes(x as ClientWidgetId)) ??
        defaultPrefs.clientWidgetOrder,
    };
  } catch {
    return defaultPrefs;
  }
}

function savePrefs(prefs: Prefs) {
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage failures
  }
}

function money(n: number) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(n);
}

function stageLabel(status: CrmLeadStatus | string) {
  return String(status)
    .toLowerCase()
    .split("_")
    .map((x) => x.charAt(0).toUpperCase() + x.slice(1))
    .join(" ");
}

function asDate(value?: string | null) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

function isToday(value?: string | null) {
  const d = asDate(value);
  if (!d) return false;
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

function isThisWeek(value?: string | null) {
  const d = asDate(value);
  if (!d) return false;
  const now = new Date();
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - start.getDay());
  const end = new Date(start);
  end.setDate(start.getDate() + 7);
  return d >= start && d < end;
}

function olderThan7Days(value?: string | null) {
  const d = asDate(value);
  if (!d) return true;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 7);
  return d < cutoff;
}

function jsonObject(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function serviceNames(value: unknown): string[] {
  const obj = jsonObject(value);
  return Object.entries(obj)
    .filter(([, v]) => v === true || (typeof v === "number" && v > 0) || (typeof v === "string" && v.trim()))
    .map(([k]) => k);
}

function countBy<T>(rows: T[], getKey: (row: T) => string | null | undefined) {
  const map = new Map<string, number>();
  for (const row of rows) {
    const key = getKey(row)?.trim() || "Not set";
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
}

function CardGrid<T extends string>({
  items,
  order,
  visible,
  setPrefs,
}: {
  items: Record<T, { label: string; value: string; href?: string; tone: string }>;
  order: T[];
  visible: Record<T, boolean>;
  setPrefs: (fn: (p: Prefs) => Prefs) => void;
}) {
  const [dragging, setDragging] = useState<T | null>(null);
  const visibleOrder = order.filter((id) => visible[id]);
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {visibleOrder.map((id) => {
        const item = items[id];
        const body = (
          <div
            draggable
            onDragStart={() => setDragging(id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (!dragging || dragging === id) return;
              setPrefs((p) => {
                const key = order === p.leadOrder ? "leadOrder" : "clientOrder";
                const next = [...(p[key] as T[])];
                const from = next.indexOf(dragging);
                const to = next.indexOf(id);
                if (from < 0 || to < 0) return p;
                next.splice(from, 1);
                next.splice(to, 0, dragging);
                return { ...p, [key]: next };
              });
              setDragging(null);
            }}
            className={cn("rounded-xl border border-border/60 bg-card p-4 shadow-sm", "dark:border-white/10 dark:bg-neutral-950/80")}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className={cn("rounded-lg px-2 py-1 text-[10px] font-bold uppercase tracking-wide", item.tone)}>{item.label}</span>
              <GripVertical className="size-4 cursor-grab text-muted-foreground" />
            </div>
            <p className="text-2xl font-semibold tabular-nums text-foreground">{item.value}</p>
          </div>
        );
        return item.href ? (
          <Link key={id} href={item.href} className="block">
            {body}
          </Link>
        ) : (
          <div key={id}>{body}</div>
        );
      })}
    </div>
  );
}

function VisibilityMenu<T extends string>({
  labels,
  visible,
  onToggle,
  title = "Cards",
}: {
  labels: Record<T, string>;
  visible: Record<T, boolean>;
  onToggle: (id: T, value: boolean) => void;
  title?: string;
}) {
  return (
    <details className="relative">
      <summary className="flex h-9 cursor-pointer list-none items-center gap-2 rounded-lg border border-border/60 bg-background px-3 text-xs font-medium [&::-webkit-details-marker]:hidden">
        <Eye className="size-3.5" />
        {title}
      </summary>
      <div className="absolute right-0 z-20 mt-2 w-72 rounded-xl border border-border/70 bg-popover p-3 shadow-xl dark:border-white/10 dark:bg-neutral-950">
        <div className="grid gap-1.5">
          {Object.entries(labels).map(([id, label]) => (
            <label key={id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs hover:bg-muted/50">
              <input type="checkbox" checked={visible[id as T]} onChange={(e) => onToggle(id as T, e.target.checked)} />
              <span className="flex-1">{label as string}</span>
              {visible[id as T] ? <Eye className="size-3 text-muted-foreground" /> : <EyeOff className="size-3 text-muted-foreground" />}
            </label>
          ))}
        </div>
      </div>
    </details>
  );
}

type WidgetRender = {
  title: string;
  icon?: ComponentType<{ className?: string }>;
  className?: string;
  children: ReactNode;
};

function WidgetGrid<T extends string>({
  order,
  visible,
  orderKey,
  setPrefs,
  render,
}: {
  order: T[];
  visible: Record<T, boolean>;
  orderKey: "leadWidgetOrder" | "clientWidgetOrder";
  setPrefs: (fn: (p: Prefs) => Prefs) => void;
  render: (id: T) => WidgetRender;
}) {
  const [dragging, setDragging] = useState<T | null>(null);
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      {order.filter((id) => visible[id]).map((id) => {
        const widget = render(id);
        const Icon = widget.icon;
        return (
          <div
            key={id}
            draggable
            onDragStart={() => setDragging(id)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => {
              if (!dragging || dragging === id) return;
              setPrefs((p) => {
                const next = [...(p[orderKey] as T[])];
                const from = next.indexOf(dragging);
                const to = next.indexOf(id);
                if (from < 0 || to < 0) return p;
                next.splice(from, 1);
                next.splice(to, 0, dragging);
                return { ...p, [orderKey]: next };
              });
              setDragging(null);
            }}
            className={cn("overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm dark:border-white/10 dark:bg-neutral-950/80", widget.className)}
          >
            <div className="flex items-center justify-between gap-3 border-b border-border/60 px-4 py-3">
              <div className="flex min-w-0 items-center gap-2 text-sm font-semibold text-foreground">
                {Icon ? <Icon className="size-4 shrink-0 text-muted-foreground" /> : null}
                <span className="truncate">{widget.title}</span>
              </div>
              <GripVertical className="size-4 cursor-grab text-muted-foreground" />
            </div>
            {widget.children}
          </div>
        );
      })}
    </div>
  );
}

function ChartBox({ children }: { children: ReactNode }) {
  return (
    <div className="h-72 p-4">{children}</div>
  );
}

export function CrmOverviewDashboard({ leads, entities, clientRecords, contacts }: Props) {
  const [prefs, setPrefsState] = useState<Prefs>(() => loadPrefs());
  const setPrefs = (fn: (p: Prefs) => Prefs) => {
    setPrefsState((prev) => {
      const next = fn(prev);
      savePrefs(next);
      return next;
    });
  };

  const weightedPipeline = useMemo(
    () => leads.reduce((sum, l) => sum + Number(l.estimatedFee ?? 0) * (Number(l.winProbability ?? 0) / 100), 0),
    [leads],
  );
  const staleContact = leads.filter((l) => olderThan7Days((l as { lastContactedAt?: string | null }).lastContactedAt)).length;
  const followUpToday = leads.filter((l) => isToday((l as { nextFollowUpAt?: string | null }).nextFollowUpAt)).length;
  const closeThisWeek = leads.filter((l) => isThisWeek(l.expectedCloseDate)).length;

  const leadCards: Record<LeadCardId, { label: string; value: string; href?: string; tone: string }> = {
    "stale-contact": { label: "Last contacted > 7 days", value: String(staleContact), href: "/crm/leads?filter=stale-contact", tone: "bg-rose-500/10 text-rose-700 dark:text-rose-300" },
    "followup-today": { label: "Next follow-up today", value: String(followUpToday), href: "/crm/leads?filter=followup-today", tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
    "weighted-pipeline": { label: "Weighted pipeline value", value: money(weightedPipeline), tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
    "close-this-week": { label: "Expected close this week", value: String(closeThisWeek), href: "/crm/leads?filter=close-this-week", tone: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300" },
  };

  const clientCards: Record<ClientCardId, { label: string; value: string; href?: string; tone: string }> = {
    clients: { label: "# of clients", value: String(clientRecords.length), href: "/crm/clients", tone: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300" },
    entities: { label: "# of entities", value: String(entities.length), href: "/crm/entities", tone: "bg-violet-500/10 text-violet-700 dark:text-violet-300" },
    contacts: { label: "# of contacts", value: String(contacts.length), href: "/crm/contacts", tone: "bg-sky-500/10 text-sky-700 dark:text-sky-300" },
    "portal-users": { label: "# client portal users", value: String(contacts.filter((c) => c.hasPortalAccess).length), href: "/crm/contacts?portal=on", tone: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
    unbilled: { label: "Total unbilled", value: money(0), tone: "bg-amber-500/10 text-amber-700 dark:text-amber-300" },
    "billed-last-month": { label: "Total billed last month", value: money(0), tone: "bg-slate-500/10 text-slate-700 dark:text-slate-300" },
    "pending-invoices": { label: "Total pending invoices", value: "0", tone: "bg-rose-500/10 text-rose-700 dark:text-rose-300" },
    invoiced: { label: "Total invoiced", value: money(0), tone: "bg-teal-500/10 text-teal-700 dark:text-teal-300" },
  };

  const leadSourceStage = useMemo(() => {
    const rows = new Map<string, Record<string, number | string>>();
    for (const lead of leads) {
      const source = lead.source?.trim() || "Not set";
      const row = rows.get(source) ?? { source };
      row[stageLabel(lead.status)] = Number(row[stageLabel(lead.status)] ?? 0) + 1;
      rows.set(source, row);
    }
    return [...rows.values()];
  }, [leads]);

  const leadStages = useMemo(() => countBy(leads, (l) => stageLabel(l.status)), [leads]);
  const pipelineByStage = useMemo(() => {
    const map = new Map<string, number>();
    for (const lead of leads) {
      const key = stageLabel(lead.status);
      map.set(key, (map.get(key) ?? 0) + Number(lead.estimatedFee ?? lead.pipelineValue ?? 0));
    }
    return [...map.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  }, [leads]);
  const attentionLeads = useMemo(
    () =>
      [...leads]
        .filter((l) => olderThan7Days(l.lastContactedAt) || isToday(l.nextFollowUpAt) || isThisWeek(l.expectedCloseDate))
        .sort((a, b) => {
          if (isToday(a.nextFollowUpAt) !== isToday(b.nextFollowUpAt)) return isToday(a.nextFollowUpAt) ? -1 : 1;
          return Number(b.estimatedFee ?? b.pipelineValue ?? 0) - Number(a.estimatedFee ?? a.pipelineValue ?? 0);
        })
        .slice(0, 12),
    [leads],
  );
  const services = useMemo(() => [...new Set(leads.flatMap((l) => serviceNames(l.servicesRequested)))].sort(), [leads]);
  const leadServiceRows = useMemo(
    () =>
      leads.map((lead) => {
        const set = new Set(serviceNames(lead.servicesRequested));
        return { lead, set };
      }),
    [leads],
  );

  const clientType = useMemo(() => countBy(clientRecords, (r) => r.clientType), [clientRecords]);
  const clientIndustry = useMemo(() => countBy(clientRecords, (r) => String(r.profile?.industry ?? "")), [clientRecords]);
  const clientTier = useMemo(() => countBy(clientRecords, (r) => String(r.profile?.clientTier ?? "")), [clientRecords]);
  const entityType = useMemo(() => countBy(entities, (e) => e.entityType), [entities]);

  const amlRows = entities.filter((e) => {
    const anyProfile = clientRecords.find((r) => r.primaryEntityId === e.id)?.profile ?? {};
    const aml = jsonObject(anyProfile.aml);
    return String(aml.kycStatus ?? "").toLowerCase() !== "verified";
  });
  const partialRecords = clientRecords.filter((r) => String(r.profile?.inviteStatus ?? "").toLowerCase().includes("sent"));

  const labelsLead = {
    "stale-contact": "Leads last contacted > 7 days",
    "followup-today": "Leads next follow-up today",
    "weighted-pipeline": "Weighted pipeline value",
    "close-this-week": "Expected close date this week",
  } satisfies Record<LeadCardId, string>;
  const labelsClient = {
    clients: "# of Clients",
    entities: "# of Entities",
    contacts: "# of Contacts",
    "portal-users": "# Client Portal Users",
    unbilled: "Total Unbilled",
    "billed-last-month": "Total Billed last Month",
    "pending-invoices": "Total Pending Invoices",
    invoiced: "Total Invoiced",
  } satisfies Record<ClientCardId, string>;
  const leadWidgetLabels = {
    "lead-source-stage": "Leads per Stage by Source",
    "lead-stage-bars": "Leads by Stage",
    "lead-pipeline-value": "Pipeline value by Stage",
    "lead-service-matrix": "All leads by proposed service",
    "lead-attention": "Lead attention queue",
  } satisfies Record<LeadWidgetId, string>;
  const clientWidgetLabels = {
    "client-type-pie": "Clients by Type",
    "client-industry-pie": "Clients by Industry",
    "client-tier-bar": "Clients by Tier",
    "entity-type-bar": "Client Type",
    "aml-table": "Entities requiring AML/KYC + designated services",
    "partial-table": "Partially setup entities",
    "lodgment-table": "Lodgment status per client/entity",
    "billing-table": "Billing snapshot",
  } satisfies Record<ClientWidgetId, string>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border/60 bg-muted/30 p-1">
          {(["leads", "clients"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              className={cn("rounded-md px-4 py-1.5 text-sm font-semibold capitalize", prefs.tab === tab ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}
              onClick={() => setPrefs((p) => ({ ...p, tab }))}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          {prefs.tab === "leads" ? (
            <>
              <VisibilityMenu labels={labelsLead} visible={prefs.leadVisible} onToggle={(id, value) => setPrefs((p) => ({ ...p, leadVisible: { ...p.leadVisible, [id]: value } }))} />
              <VisibilityMenu title="Widgets" labels={leadWidgetLabels} visible={prefs.leadWidgetVisible} onToggle={(id, value) => setPrefs((p) => ({ ...p, leadWidgetVisible: { ...p.leadWidgetVisible, [id]: value } }))} />
            </>
          ) : (
            <>
              <VisibilityMenu labels={labelsClient} visible={prefs.clientVisible} onToggle={(id, value) => setPrefs((p) => ({ ...p, clientVisible: { ...p.clientVisible, [id]: value } }))} />
              <VisibilityMenu title="Widgets" labels={clientWidgetLabels} visible={prefs.clientWidgetVisible} onToggle={(id, value) => setPrefs((p) => ({ ...p, clientWidgetVisible: { ...p.clientWidgetVisible, [id]: value } }))} />
            </>
          )}
        </div>
      </div>

      {prefs.tab === "leads" ? (
        <div className="space-y-5">
          <CardGrid items={leadCards} order={prefs.leadOrder} visible={prefs.leadVisible} setPrefs={setPrefs} />
          <WidgetGrid
            order={prefs.leadWidgetOrder}
            visible={prefs.leadWidgetVisible}
            orderKey="leadWidgetOrder"
            setPrefs={setPrefs}
            render={(id) => {
              if (id === "lead-source-stage") {
                return {
                  title: leadWidgetLabels[id],
                  icon: TrendingUp,
                  children: (
                    <ChartBox>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={leadSourceStage}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.2)" />
                          <XAxis dataKey="source" fontSize={11} />
                          <YAxis allowDecimals={false} />
                          <Tooltip />
                          {leadStages.map((s, i) => <Bar key={s.name} dataKey={s.name} stackId="a" fill={COLORS[i % COLORS.length]} />)}
                        </BarChart>
                      </ResponsiveContainer>
                    </ChartBox>
                  ),
                };
              }
              if (id === "lead-stage-bars") {
                return {
                  title: leadWidgetLabels[id],
                  icon: Table2,
                  children: (
                    <ChartBox>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={leadStages}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.2)" />
                          <XAxis dataKey="name" fontSize={11} />
                          <YAxis allowDecimals={false} />
                          <Tooltip />
                          <Bar dataKey="value" fill="#3A67EC" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </ChartBox>
                  ),
                };
              }
              if (id === "lead-pipeline-value") {
                return {
                  title: leadWidgetLabels[id],
                  icon: DollarSign,
                  children: (
                    <ChartBox>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={pipelineByStage}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.2)" />
                          <XAxis dataKey="name" fontSize={11} />
                          <YAxis tickFormatter={(v) => money(Number(v)).replace("A", "")} />
                          <Tooltip formatter={(v) => money(Number(v))} />
                          <Bar dataKey="value" fill="#22C55E" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </ChartBox>
                  ),
                };
              }
              if (id === "lead-attention") {
                return {
                  title: leadWidgetLabels[id],
                  icon: CalendarClock,
                  children: (
                    <CompactTable
                      headers={["Lead", "Stage", "Value"]}
                      rows={attentionLeads.map((lead) => [lead.title, stageLabel(lead.status), money(Number(lead.estimatedFee ?? lead.pipelineValue ?? 0))])}
                      rowHrefs={attentionLeads.map((lead) => `/crm/leads?q=${encodeURIComponent(lead.title)}`)}
                    />
                  ),
                };
              }
              return {
                title: leadWidgetLabels[id],
                icon: Table2,
                className: "xl:col-span-2",
                children: (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-sm">
                      <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
                        <tr>
                          <th className="px-3 py-2 text-left">Lead</th>
                          {services.map((s) => <th key={s} className="px-3 py-2 text-center">{s}</th>)}
                          <th className="px-3 py-2 text-center">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {leadServiceRows.map(({ lead, set }) => (
                          <tr key={lead.id} className="border-t border-border/50 transition hover:bg-muted/35">
                            <td className="px-3 py-2 font-medium">
                              <Link href={`/crm/leads?q=${encodeURIComponent(lead.title)}`} className="block text-foreground hover:text-indigo-600">
                                {lead.title}
                              </Link>
                            </td>
                            {services.map((s) => <td key={s} className="px-3 py-2 text-center">{set.has(s) ? "1" : "-"}</td>)}
                            <td className="px-3 py-2 text-center font-semibold">{set.size}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ),
              };
            }}
          />
        </div>
      ) : (
        <div className="space-y-5">
          <CardGrid items={clientCards} order={prefs.clientOrder} visible={prefs.clientVisible} setPrefs={setPrefs} />
          <WidgetGrid
            order={prefs.clientWidgetOrder}
            visible={prefs.clientWidgetVisible}
            orderKey="clientWidgetOrder"
            setPrefs={setPrefs}
            render={(id) => {
              const chartMap: Partial<Record<ClientWidgetId, { data: { name: string; value: number }[]; kind: "pie" | "bar"; icon: ComponentType<{ className?: string }> }>> = {
                "client-type-pie": { data: clientType, kind: "pie", icon: Users },
                "client-industry-pie": { data: clientIndustry, kind: "pie", icon: Building2 },
                "client-tier-bar": { data: clientTier, kind: "bar", icon: TrendingUp },
                "entity-type-bar": { data: entityType, kind: "bar", icon: Building2 },
              };
              const chart = chartMap[id];
              if (chart) {
                return {
                  title: clientWidgetLabels[id],
                  icon: chart.icon,
                  children: (
                    <ChartBox>
                      <ResponsiveContainer width="100%" height="100%">
                        {chart.kind === "pie" ? (
                          <PieChart>
                            <Pie data={chart.data} dataKey="value" nameKey="name" innerRadius={50} outerRadius={82} paddingAngle={2}>
                              {chart.data.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                            </Pie>
                            <Tooltip />
                          </PieChart>
                        ) : (
                          <BarChart data={chart.data}>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,.2)" />
                            <XAxis dataKey="name" fontSize={11} />
                            <YAxis allowDecimals={false} />
                            <Tooltip />
                            <Bar dataKey="value" fill="#3A67EC" radius={[6, 6, 0, 0]} />
                          </BarChart>
                        )}
                      </ResponsiveContainer>
                    </ChartBox>
                  ),
                };
              }
              if (id === "aml-table") {
                return {
                  title: clientWidgetLabels[id],
                  icon: Building2,
                  children: <CompactTable headers={["Entity", "Type", "Status"]} rows={amlRows.map((e) => [e.entityName, stageLabel(e.entityType), e.status])} rowHrefs={amlRows.map((e) => `/crm/entities?entity=${encodeURIComponent(e.id)}`)} />,
                };
              }
              if (id === "partial-table") {
                return {
                  title: clientWidgetLabels[id],
                  icon: Users,
                  children: <CompactTable headers={["Client", "Type", "Status"]} rows={partialRecords.map((r) => [r.clientName, r.clientType, "Invite sent"])} rowHrefs={partialRecords.map(() => "/crm/clients")} />,
                };
              }
              if (id === "lodgment-table") {
                return {
                  title: clientWidgetLabels[id],
                  icon: CalendarClock,
                  children: (
                    <CompactTable
                      headers={["Client / Entity", "Type", "Status"]}
                      rows={[...clientRecords.map((r) => [r.clientName, "Client", "Not set"]), ...entities.map((e) => [e.entityName, "Entity", "Not set"])]}
                      rowHrefs={[...clientRecords.map(() => "/crm/clients"), ...entities.map((e) => `/crm/entities?entity=${encodeURIComponent(e.id)}`)]}
                    />
                  ),
                };
              }
              return {
                title: clientWidgetLabels[id],
                icon: DollarSign,
                children: (
                  <CompactTable
                    headers={["Metric", "Value"]}
                    rows={[
                      ["Total unbilled", money(0)],
                      ["Total billed last month", money(0)],
                      ["Total pending invoices", "0"],
                      ["Total invoiced", money(0)],
                    ]}
                  />
                ),
              };
            }}
          />
        </div>
      )}
    </div>
  );
}

function CompactTable({
  headers,
  rows,
  rowHrefs,
}: {
  headers: string[];
  rows: string[][];
  rowHrefs?: Array<string | undefined>;
}) {
  const displayRows = rows.length ? rows : [["No rows", ...headers.slice(1).map(() => "-")]];
  return (
    <div className="max-h-80 overflow-auto">
      <table className="w-full text-sm">
        <thead className="sticky top-0 bg-muted/60 text-xs uppercase text-muted-foreground">
          <tr>{headers.map((h) => <th key={h} className="px-3 py-2 text-left">{h}</th>)}</tr>
        </thead>
        <tbody>
          {displayRows.map((row, i) => (
            <tr key={i} className={cn("border-t border-border/50", rowHrefs?.[i] && "transition hover:bg-muted/35")}>
              {row.map((cell, j) => (
                <td key={j} className="px-3 py-2">
                  {rowHrefs?.[i] ? (
                    <Link href={rowHrefs[i]!} className="block text-foreground hover:text-indigo-600">
                      {cell}
                    </Link>
                  ) : (
                    cell
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
