"use client";

import { useState, useMemo } from "react";
import { useLodgementsQuery, useLodgementMutations } from "@/hooks/use-lodgements";
import type { Lodgement, LodgementStatus } from "@/hooks/use-lodgements";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Filter,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  TrendingUp,
  X,
  FileClock,
  AlertTriangle,
  FileCheck,
  Scale
} from "lucide-react";

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function fmtDue(iso: string): string {
  if (!iso) return "—";
  try { return format(new Date(iso), "dd MMM yyyy"); } catch { return "—"; }
}

function isActuallyOverdue(l: Lodgement): boolean {
  return l.status !== "lodged" && l.status !== "in_progress" && new Date(l.dueDate) < new Date();
}

// ─────────────────────────────────────────────────────────────────────────────
// Status badge
// ─────────────────────────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<
  string,
  { label: string; className: string; dot: string }
> = {
  lodged: {
    label: "Lodged",
    className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400",
    dot: "bg-emerald-500",
  },
  pending: {
    label: "Pending",
    className: "bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
    dot: "bg-amber-400",
  },
  overdue: {
    label: "Overdue",
    className: "bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400",
    dot: "bg-red-500",
  },
  in_progress: {
    label: "In Progress",
    className: "bg-blue-100 text-blue-700 dark:bg-blue-500/15 dark:text-blue-400",
    dot: "bg-blue-500",
  },
};

function StatusBadge({ status, overdue }: { status: string; overdue: boolean }) {
  const key = overdue ? "overdue" : (STATUS_CONFIG[status] ? status : "pending");
  const cfg = STATUS_CONFIG[key]!;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
        cfg.className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", cfg.dot)} />
      {cfg.label}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// KPI card
// ─────────────────────────────────────────────────────────────────────────────

function KpiCard({
  label,
  value,
  sub,
  Icon,
  color,
}: {
  label: string;
  value: string | number;
  sub?: string;
  Icon: React.ComponentType<{ className?: string }>;
  color: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl border border-border/60 bg-card px-4 py-3.5 shadow-sm dark:border-white/10 dark:bg-slate-900/50">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            {label}
          </p>
          <p className={cn("mt-1 text-2xl font-bold tabular-nums", color)}>{value}</p>
          {sub && <p className="mt-0.5 text-[11px] text-muted-foreground">{sub}</p>}
        </div>
        <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-xl opacity-80", `${color.replace("text-", "bg-")}/10`)}>
          <Icon className={cn("size-4", color)} />
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Update Status Row Action
// ─────────────────────────────────────────────────────────────────────────────

function StatusDropdown({
  lodgement,
  onUpdate,
  busy,
}: {
  lodgement: Lodgement;
  onUpdate: (status: LodgementStatus) => void;
  busy: boolean;
}) {
  const [open, setOpen] = useState(false);
  const options: { value: LodgementStatus; label: string }[] = [
    { value: "lodged", label: "Mark Lodged" },
    { value: "in_progress", label: "In Progress" },
    { value: "pending", label: "Reset to Pending" },
  ];

  return (
    <div className="relative">
      <Button
        size="sm"
        variant="outline"
        className="h-7 rounded-xl px-2.5 text-[11px] font-semibold"
        onClick={() => setOpen((o) => !o)}
        disabled={busy}
      >
        {busy ? <Loader2 className="size-3 animate-spin" /> : "Update"}
      </Button>
      {open && (
        <div className="absolute right-0 top-8 z-30 w-40 overflow-hidden rounded-xl border border-border/60 bg-card shadow-xl dark:border-white/10 dark:bg-slate-900">
          {options.map((opt) => (
            <button
              key={opt.value}
              type="button"
              className="flex w-full items-center px-3 py-2 text-[12px] font-medium transition-colors hover:bg-muted/60 dark:hover:bg-white/[0.06]"
              onClick={() => { onUpdate(opt.value); setOpen(false); }}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────

const PAGE_SIZE = 25;

export function EntityLodgementsView({ entityId }: { entityId: string }) {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | LodgementStatus>("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const { data, isLoading, isError, refetch, isFetching } = useLodgementsQuery({
    entityId,
    page,
    pageSize: PAGE_SIZE,
  });

  const { updateStatus } = useLodgementMutations();

  const lodgements = data?.data ?? [];
  const kpi = data?.kpi ?? { pending: 0, overdue: 0, lodged: 0, compliancePct: 0 };
  const total = data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // Available obligation types for filter
  const typeOptions = useMemo(() => {
    const s = new Set(lodgements.map((l) => l.type));
    return ["all", ...Array.from(s).sort()];
  }, [lodgements]);

  // Client-side search + status + type filter on current page
  const filtered = useMemo(() => {
    let rows = lodgements;
    if (search.trim()) {
      const q = search.toLowerCase();
      rows = rows.filter(
        (l) =>
          l.organisationName.toLowerCase().includes(q) ||
          l.type.toLowerCase().includes(q) ||
          l.periodLabel.toLowerCase().includes(q),
      );
    }
    if (statusFilter !== "all") {
      rows = rows.filter((l) => {
        const eff = isActuallyOverdue(l) ? "overdue" : l.status;
        return eff === statusFilter;
      });
    }
    if (typeFilter !== "all") {
      rows = rows.filter((l) => l.type === typeFilter);
    }
    return rows;
  }, [lodgements, search, statusFilter, typeFilter]);

  async function handleStatusUpdate(lodgement: Lodgement, newStatus: LodgementStatus) {
    setUpdatingId(lodgement._id);
    try {
      await updateStatus.mutateAsync({ id: lodgement._id, status: newStatus });
    } finally {
      setUpdatingId(null);
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">

      {/* KPI Ribbon */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <KpiCard
          label="Pending"
          value={kpi.pending}
          Icon={Clock}
          color="w-6 h-6"
        />
        <KpiCard
          label="Overdue"
          value={kpi.overdue}
          Icon={AlertCircle}
          color="w-6 h-6"
        />
        <KpiCard
          label="Lodged"
          value={kpi.lodged}
          Icon={CheckCircle2}
          color="w-6 h-6"
        />
        <KpiCard
          label="Compliance"
          value={`${kpi.compliancePct}%`}
          sub={`${kpi.lodged} of ${(kpi.pending + kpi.overdue + kpi.lodged)} lodged`}
          Icon={ShieldCheck}
          color="w-6 h-6"
        />
      </div>

      {/* Filters + refresh */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-9 w-48 rounded-xl pl-8 text-xs"
              placeholder="Search obligations…"
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
            {search && (
              <button onClick={() => setSearch("")} className="absolute right-2 top-1/2 -translate-y-1/2">
                <X className="size-3 text-muted-foreground" />
              </button>
            )}
          </div>

          {/* Status filter */}
          <div className="flex rounded-xl border border-border/60 overflow-hidden dark:border-white/10">
            {(["all", "pending", "overdue", "lodged"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => { setStatusFilter(s); setPage(1); }}
                className={cn(
                  "px-3 py-1.5 text-[11px] font-semibold transition-colors",
                  statusFilter === s
                    ? "bg-indigo-500/15 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300"
                    : "text-muted-foreground hover:bg-muted/40",
                )}
              >
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </button>
            ))}
          </div>

          {/* Type filter */}
          {typeOptions.length > 2 && (
            <select
              value={typeFilter}
              onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
              className="h-9 rounded-xl border border-border/60 bg-card px-3 text-[11px] font-medium text-foreground dark:border-white/10 dark:bg-slate-900"
            >
              {typeOptions.map((t) => (
                <option key={t} value={t}>
                  {t === "all" ? "All Types" : t}
                </option>
              ))}
            </select>
          )}
        </div>

        <Button
          size="sm"
          variant="outline"
          className="h-9 gap-1.5 rounded-xl text-[12px]"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          <RefreshCw className={cn("size-3.5", isFetching && "animate-spin")} />
          Refresh
        </Button>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm dark:border-white/10 dark:bg-slate-900/50">
        {isLoading ? (
          <div className="flex h-48 items-center justify-center">
            <Loader2 className="size-8 animate-spin text-indigo-500" />
          </div>
        ) : isError ? (
          <div className="flex h-48 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
            <AlertCircle className="size-8 text-red-400" />
            Failed to load lodgements.
            <Button size="sm" variant="outline" onClick={() => void refetch()} className="rounded-xl">
              Retry
            </Button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center gap-1 text-sm text-muted-foreground">
            <FileText className="size-10 opacity-30" />
            <p className="font-medium">No lodgements found</p>
            {(search || statusFilter !== "all") && (
              <button
                className="text-xs text-indigo-500 hover:underline"
                onClick={() => { setSearch(""); setStatusFilter("all"); setTypeFilter("all"); }}
              >
                Clear filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-sm">
              <thead>
                <tr className="border-b border-border/40 bg-muted/25 text-left dark:bg-slate-900/60">
                  <th className="px-5 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Entity / Obligation
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Period
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Due Date
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Status
                  </th>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    LRN
                  </th>
                  <th className="px-4 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/25">
                {filtered.map((l, idx) => {
                  const eff = isActuallyOverdue(l) ? "overdue" : l.status;
                  const isUpdating = updatingId === l._id;
                  return (
                    <tr
                      key={l._id}
                      className={cn(
                        "transition-colors hover:bg-muted/20 dark:hover:bg-white/[0.025]",
                        idx % 2 === 1 && "bg-muted/10 dark:bg-white/[0.012]",
                        eff === "overdue" && "bg-red-50/40 dark:bg-red-500/[0.04]",
                      )}
                    >
                      {/* Entity + Obligation */}
                      <td className="px-5 py-3">
                        <p className="text-[11px] font-semibold text-foreground">
                          {l.organisationName}
                        </p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {l.type}
                          <span className="ml-1.5 text-[10px] opacity-60">· {l.frequency}</span>
                        </p>
                      </td>

                      {/* Period */}
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {l.periodLabel}
                        <span className="ml-1 text-[10px] opacity-60">{l.financialYear}</span>
                      </td>

                      {/* Due Date */}
                      <td
                        className={cn(
                          "px-4 py-3 text-xs font-medium tabular-nums",
                          eff === "overdue"
                            ? "text-red-600 dark:text-red-400"
                            : "text-foreground",
                        )}
                      >
                        {fmtDue(l.dueDate)}
                        {eff === "overdue" && (
                          <AlertCircle className="ml-1 inline size-3 text-red-500" />
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <StatusBadge status={l.status} overdue={eff === "overdue"} />
                      </td>

                      {/* LRN */}
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        {l.lrn ? (
                          <span className="font-mono text-[10px]">{l.lrn}</span>
                        ) : (
                          <span className="opacity-40">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3 text-right">
                        <StatusDropdown
                          lodgement={l}
                          onUpdate={(s) => void handleStatusUpdate(l, s)}
                          busy={isUpdating}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-muted-foreground">
            Showing page {page} of {totalPages} ({total} total obligations)
          </p>
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="outline"
              className="h-8 w-8 rounded-xl p-0"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              const p = totalPages <= 5 ? i + 1 : Math.max(1, Math.min(totalPages - 4, page - 2)) + i;
              return (
                <Button
                  key={p}
                  size="sm"
                  variant={p === page ? "default" : "outline"}
                  className={cn(
                    "h-8 w-8 rounded-xl p-0 text-[12px]",
                    p === page && "bg-indigo-600 text-white hover:bg-indigo-700",
                  )}
                  onClick={() => setPage(p)}
                >
                  {p}
                </Button>
              );
            })}
            <Button
              size="sm"
              variant="outline"
              className="h-8 w-8 rounded-xl p-0"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight className="size-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
