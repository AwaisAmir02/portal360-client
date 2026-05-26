"use client";

import { useState, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  useCrmEntityDetail,
  useCrmEntities,
  useCrmHierarchy,
  useCrmEntityBillingSummary,
} from "@/hooks/crm/use-crm";
import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import { useTasksListItemsQuery } from "@/hooks/use-tasks-list";
import { CrmVisualHierarchy } from "@/components/crm/CrmVisualHierarchy";
import { EntityLodgementsView } from "@/components/crm/EntityLodgementsView";
import { CrmFieldHistoryView } from "@/components/crm/CrmFieldHistoryView";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import {
  ArrowLeft,
  Building2,
  ChevronRight,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  GitBranch,
  LayoutGrid,
  LayoutList,
  Loader2,
  Mail,
  Users,
  Activity,
  Calendar,
  Clock,
  Zap,
} from "lucide-react";
import type { CrmEntityV2 } from "@/lib/crm/types";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

type EntityDetailApiData = CrmEntityV2 & {
  createdAt?: string | null;
  updatedAt?: string | null;
  contacts?: Array<{
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    role?: string | null;
  }>;
  ownerships?: Array<{
    id: string;
    percentage?: number | null;
    shares?: number | null;
    ownerEntity?: { id: string; entityName: string } | null;
    ownerContact?: { id: string; firstName: string; lastName: string } | null;
  }>;
};

type EntityWithStats = CrmEntityV2 & {
  worksheetCount: number;
  taskCount: number;
  contactCount: number;
};

type ComparisonRow = {
  label: string;
  get: (e: EntityWithStats) => React.ReactNode;
};

type ViewMode = "table" | "card" | "hierarchy" | "lodgements" | "history";

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function entityInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${(parts[0]![0] ?? "").toUpperCase()}${(parts[1]![0] ?? "").toUpperCase()}`;
}

function entityTypeLabel(type: string): string {
  const map: Record<string, string> = {
    COMPANY: "Company",
    TRUST: "Trust",
    INDIVIDUAL: "Individual",
    SOLE_TRADER: "Sole Trader",
    PARTNERSHIP: "Partnership",
    SUPERANNUATION_FUND: "Super Fund",
    ASSOCIATION: "Association",
    GOVERNMENT_ENTITY: "Government Entity",
    JOINT_VENTURE: "Joint Venture",
  };
  return map[type] ?? type.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

function fmtDate(date?: string | null): string {
  if (!date) return "—";
  try {
    return format(new Date(date), "dd MMM yyyy");
  } catch {
    return "—";
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// ComparisonTable — reusable section table
// ─────────────────────────────────────────────────────────────────────────────

function ComparisonTable({
  title,
  rows,
  entities,
  primaryId,
}: {
  title: string;
  rows: ComparisonRow[];
  entities: EntityWithStats[];
  primaryId: string;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm dark:border-white/10 dark:bg-slate-900/50">
      <div className="flex items-center gap-3 border-b border-border/40 bg-gradient-to-r from-indigo-500/[0.07] via-transparent to-violet-500/[0.05] px-5 py-3.5 dark:from-indigo-500/[0.12] dark:to-violet-500/[0.08]">
        <div className="size-1.5 shrink-0 rounded-full bg-indigo-500" />
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">
          {title}
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-border/40 bg-muted/25 dark:bg-slate-900/60">
              <th className="sticky left-0 z-10 min-w-[168px] bg-muted/80 px-5 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground backdrop-blur-sm dark:bg-slate-900/90">
                Field
              </th>
              {entities.map((e) => (
                <th
                  key={e.id}
                  className={cn(
                    "min-w-[180px] px-4 py-3 text-left",
                    e.id === primaryId
                      ? "text-indigo-700 dark:text-indigo-300"
                      : "text-muted-foreground",
                  )}
                >
                  <span className="block text-[11px] font-semibold leading-tight">
                    {e.entityName}
                  </span>
                  <span className="mt-0.5 block text-[10px] font-medium uppercase opacity-70">
                    {entityTypeLabel(e.entityType)} · {e.id === primaryId ? "Primary" : "Subsidiary"}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border/25">
            {rows.map((row, idx) => (
              <tr
                key={row.label}
                className={cn(
                  "transition-colors hover:bg-muted/20 dark:hover:bg-white/[0.02]",
                  idx % 2 === 1 && "bg-muted/10 dark:bg-white/[0.012]",
                )}
              >
                <td className="sticky left-0 z-10 border-r border-border/25 bg-card/95 px-5 py-2.5 text-xs font-semibold text-muted-foreground backdrop-blur-sm dark:bg-slate-950/90">
                  {row.label}
                </td>
                {entities.map((e) => (
                  <td
                    key={e.id}
                    className={cn(
                      "px-4 py-2.5 text-xs font-medium",
                      e.id === primaryId ? "text-foreground" : "text-muted-foreground",
                    )}
                  >
                    {row.get(e)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// StatusPill
// ─────────────────────────────────────────────────────────────────────────────

function StatusPill({ status }: { status: string }) {
  const active = status === "ACTIVE";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold",
        active
          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
          : "bg-red-500/15 text-red-700 dark:text-red-400",
      )}
    >
      <span
        className={cn(
          "size-1.5 rounded-full",
          active ? "bg-emerald-500" : "bg-red-500",
        )}
      />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// EntityOverviewCard — glassmorphism primary entity card
// ─────────────────────────────────────────────────────────────────────────────

function EntityOverviewCard({
  entity,
  worksheetCount,
  taskCount,
  subsidiaryCount,
}: {
  entity: EntityDetailApiData;
  worksheetCount: number;
  taskCount: number;
  subsidiaryCount: number;
}) {
  const initials = entityInitials(entity.entityName);
  const contactCount = entity.contacts?.length ?? 0;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-indigo-200/60 bg-gradient-to-br from-white/80 via-indigo-50/40 to-violet-50/30 p-px shadow-md dark:border-indigo-500/20 dark:from-slate-800/80 dark:via-indigo-950/40 dark:to-violet-950/30">
      <div className="relative overflow-hidden rounded-[15px] bg-white/60 px-5 py-5 backdrop-blur-xl dark:bg-slate-900/60">
        {/* Ambient glows */}
        <div className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/15" />
        <div className="pointer-events-none absolute -bottom-10 -left-10 size-36 rounded-full bg-violet-500/8 blur-2xl dark:bg-violet-500/12" />

        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-5">
          {/* Avatar */}
          <div className="shrink-0">
            {entity.imageUrl ? (
              <img
                src={entity.imageUrl}
                alt={entity.entityName}
                className="size-16 rounded-2xl object-cover ring-2 ring-indigo-500/25 shadow-lg"
              />
            ) : (
              <div className="flex size-16 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-xl font-bold text-white shadow-lg shadow-indigo-500/30">
                {initials}
              </div>
            )}
          </div>

          {/* Info */}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-foreground">{entity.entityName}</h2>
              <StatusPill status={entity.status} />
              {subsidiaryCount > 0 && (
                <Badge className="h-5 rounded-full bg-indigo-500/15 px-2 text-[10px] font-semibold text-indigo-700 dark:text-indigo-300">
                  Parent
                </Badge>
              )}
              <Badge className="h-5 rounded-full bg-violet-500/10 px-2 text-[10px] font-semibold text-violet-700 dark:text-violet-300">
                {entityTypeLabel(entity.entityType)}
              </Badge>
            </div>

            {entity.email && (
              <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                <Mail className="size-3.5 shrink-0 opacity-70" />
                <span>{entity.email}</span>
              </div>
            )}

            {entity.tradingName && (
              <p className="mt-1 text-xs text-muted-foreground">
                <span className="font-medium">Trading as:</span> {entity.tradingName}
              </p>
            )}
          </div>
        </div>

        {/* Stats strip */}
        <div className="relative mt-4 grid grid-cols-3 divide-x divide-border/30 overflow-hidden rounded-xl border border-border/30 bg-white/50 dark:bg-slate-800/50">
          {[
            { label: "Contacts", value: contactCount, Icon: Users },
            { label: "Worksheets", value: worksheetCount, Icon: ClipboardList },
            { label: "Tasks", value: taskCount, Icon: Activity },
          ].map(({ label, value, Icon }) => (
            <div key={label} className="flex flex-col items-center gap-1 px-3 py-3">
              <Icon className="size-3.5 text-muted-foreground/50" />
              <span className="text-lg font-bold leading-none text-foreground">{value}</span>
              <span className="text-[10px] text-muted-foreground">{label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// EntityCard — card view per entity
// ─────────────────────────────────────────────────────────────────────────────

function EntityCard({
  entity,
  isPrimary,
  onOpen,
}: {
  entity: EntityWithStats;
  isPrimary: boolean;
  onOpen?: () => void;
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border p-4 shadow-sm transition-all hover:shadow-md",
        isPrimary
          ? "border-indigo-500/40 bg-gradient-to-br from-indigo-500/[0.06] to-violet-500/[0.04] dark:border-indigo-500/30 dark:from-indigo-500/[0.08] dark:to-violet-500/[0.05]"
          : "border-border/60 bg-card dark:border-white/10 dark:bg-slate-900/50",
      )}
    >
      {isPrimary && (
        <span className="absolute right-3 top-3 rounded-full bg-indigo-500/15 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
          Primary
        </span>
      )}

      <div className="flex items-center gap-3">
        <div
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold text-white shadow-md",
            isPrimary
              ? "bg-gradient-to-br from-indigo-500 to-violet-600 shadow-indigo-500/30"
              : "bg-gradient-to-br from-slate-500 to-slate-600 shadow-slate-500/20",
          )}
        >
          {entityInitials(entity.entityName)}
        </div>
        <div className="min-w-0 pr-14">
          <p className="truncate text-sm font-semibold text-foreground">{entity.entityName}</p>
          <p className="text-[11px] text-muted-foreground">{entityTypeLabel(entity.entityType)}</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        <StatusPill status={entity.status} />
      </div>

      {entity.email && (
        <div className="mt-2 flex items-center gap-1.5 truncate text-xs text-muted-foreground">
          <Mail className="size-3 shrink-0" />
          <span className="truncate">{entity.email}</span>
        </div>
      )}

      <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-muted/40 p-2 text-center dark:bg-slate-800/50">
        {[
          { label: "Contacts", value: entity.contactCount },
          { label: "Sheets", value: entity.worksheetCount },
          { label: "Tasks", value: entity.taskCount },
        ].map(({ label, value }) => (
          <div key={label}>
            <p className="text-sm font-bold text-foreground">{value}</p>
            <p className="text-[10px] text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>

      {onOpen && (
        <Button
          size="sm"
          variant="outline"
          onClick={onOpen}
          className="mt-3 h-7 w-full rounded-xl text-[11px] font-semibold"
        >
          View Details
          <ChevronRight className="ml-1 size-3" />
        </Button>
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// View mode config
// ─────────────────────────────────────────────────────────────────────────────

const VIEW_MODES: {
  key: ViewMode;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}[] = [
    { key: "table", label: "Table View", Icon: LayoutList },
    { key: "card", label: "Card View", Icon: LayoutGrid },
    { key: "hierarchy", label: "Hierarchy View", Icon: GitBranch },
    { key: "lodgements", label: "Lodgements", Icon: ClipboardList },
    { key: "history", label: "Edit history", Icon: Clock },
  ];

// ─────────────────────────────────────────────────────────────────────────────
// Main component
// ─────────────────────────────────────────────────────────────────────────────

export function EntityManagerV2Detail({ entityId }: { entityId: string }) {
  const router = useRouter();
  const [viewMode, setViewMode] = useState<ViewMode>("table");

  const { data: detailRaw, isLoading: detailLoading } = useCrmEntityDetail(entityId);
  const { data: entitiesData, isLoading: entitiesLoading } = useCrmEntities();
  const { data: hierarchyApi } = useCrmHierarchy();
  const { data: billingSummary } = useCrmEntityBillingSummary(entityId);
  const { data: worksheets = [] } = useWorksheetsListQuery();
  const { data: allTasks = [] } = useTasksListItemsQuery();

  const detail = detailRaw as EntityDetailApiData | undefined;
  const allEntities = useMemo(() => entitiesData?.rows ?? [], [entitiesData]);

  const primaryEntity = useMemo(
    () => allEntities.find((e) => e.id === entityId) ?? null,
    [allEntities, entityId],
  );

  const subsidiaries = useMemo(
    () => allEntities.filter((e) => e.parentEntityId === entityId),
    [allEntities, entityId],
  );

  // Worksheet + task stats keyed by entity id
  const worksheetStatsByEntityId = useMemo(() => {
    const map = new Map<string, { worksheetIds: Set<string>; openTasks: number }>();
    for (const e of allEntities) {
      const prefix = `${e.entityName ?? ""} / `;
      for (const w of worksheets) {
        if (!w.name.startsWith(prefix)) continue;
        if (!map.has(e.id)) map.set(e.id, { worksheetIds: new Set(), openTasks: 0 });
        map.get(e.id)!.worksheetIds.add(w.id);
      }
    }
    for (const t of allTasks) {
      if (t.status === "COMPLETED") continue;
      const ws = worksheets.find((w) => w.id === t.worksheetId);
      if (!ws) continue;
      const owner = allEntities.find((e) => ws.name.startsWith(`${e.entityName ?? ""} / `));
      if (!owner) continue;
      if (!map.has(owner.id)) map.set(owner.id, { worksheetIds: new Set(), openTasks: 0 });
      map.get(owner.id)!.openTasks++;
    }
    return map;
  }, [allEntities, worksheets, allTasks]);

  const toEntityWithStats = (e: CrmEntityV2, contactCount?: number): EntityWithStats => ({
    ...e,
    worksheetCount: worksheetStatsByEntityId.get(e.id)?.worksheetIds.size ?? 0,
    taskCount: worksheetStatsByEntityId.get(e.id)?.openTasks ?? 0,
    contactCount: contactCount ?? e.contacts?.length ?? 0,
  });

  const comparisonEntities = useMemo<EntityWithStats[]>(() => {
    if (!primaryEntity) return [];
    const primary = toEntityWithStats(primaryEntity, detail?.contacts?.length);
    const subs = subsidiaries.map((s) => toEntityWithStats(s));
    return [primary, ...subs];
  }, [primaryEntity, subsidiaries, worksheetStatsByEntityId, detail]);

  const primaryWorksheetCount =
    worksheetStatsByEntityId.get(entityId)?.worksheetIds.size ?? 0;
  const primaryTaskCount = worksheetStatsByEntityId.get(entityId)?.openTasks ?? 0;
  const currency = billingSummary?.currency ?? "AUD";

  // ── Comparison table row definitions ──────────────────────────────────────

  const basicInfoRows: ComparisonRow[] = useMemo(
    () => [
      { label: "Entity Name", get: (e) => e.entityName || "—" },
      { label: "Entity Type", get: (e) => entityTypeLabel(e.entityType) },
      { label: "Status", get: (e) => <StatusPill status={e.status} /> },
      { label: "Email", get: (e) => e.email?.trim() || "—" },
    ],
    [],
  );

  const financialRows: ComparisonRow[] = useMemo(
    () => [
      { label: "Currency", get: () => `${currency} $` },
      { label: "ABN", get: (e: EntityWithStats) => e.abn?.trim() || "—" },
      { label: "ACN", get: (e: EntityWithStats) => e.acn?.trim() || "—" },
    ],
    [currency],
  );

  const contactRows: ComparisonRow[] = useMemo(
    () => [{ label: "Total Contacts", get: (e) => String(e.contactCount) }],
    [],
  );

  const activityRows: ComparisonRow[] = useMemo(
    () => [
      { label: "Worksheets", get: (e) => String(e.worksheetCount) },
      { label: "Total Tasks", get: (e) => String(e.taskCount) },
      {
        label: "Created Date",
        get: (e) => (e.id === entityId ? fmtDate(detail?.createdAt) : "—"),
      },
      {
        label: "Last Updated",
        get: (e) => (e.id === entityId ? fmtDate(detail?.updatedAt) : "—"),
      },
      {
        label: "Group",
        get: (e) => {
          const inGroup = e.id === entityId
            ? subsidiaries.length > 0 || Boolean(detail?.parentEntityId)
            : Boolean(e.parentEntityId);
          return inGroup ? "Multi" : "Single";
        },
      },
      {
        label: "Total Shares",
        get: (e) => {
          if (e.id !== entityId) return "—";
          const total = (detail?.ownerships ?? []).reduce(
            (acc, o) => acc + (o.shares ?? 0),
            0,
          );
          return total > 0 ? String(total) : "—";
        },
      },
    ],
    [detail, entityId, subsidiaries],
  );

  // ── Hierarchy data ─────────────────────────────────────────────────────────

  const hierarchyData = useMemo(() => {
    const ids = new Set([entityId, ...subsidiaries.map((s) => s.id)]);
    return {
      entities: comparisonEntities,
      hierarchyEntities:
        hierarchyApi?.entities?.filter((e) => ids.has(e.id)) ?? comparisonEntities,
      ownerships: (hierarchyApi?.ownerships ?? []).filter(
        (o) =>
          ids.has(o.entityId) ||
          (o.ownerEntityId != null && ids.has(String(o.ownerEntityId))),
      ),
      engagements: (hierarchyApi?.engagements ?? []).filter((eng) =>
        ids.has(eng.entityId ?? ""),
      ),
      clientGroups: [],
    };
  }, [comparisonEntities, subsidiaries, hierarchyApi, entityId]);

  // ── Export helpers ─────────────────────────────────────────────────────────

  const exportPdf = useCallback(() => {
    if (!detail || comparisonEntities.length === 0) return;

    const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
    const indigo: [number, number, number] = [99, 102, 241];
    const slate: [number, number, number] = [71, 85, 105];
    const generated = new Date().toLocaleDateString("en-AU", {
      day: "2-digit", month: "short", year: "numeric",
    });

    // ── Cover header ──
    doc.setFillColor(99, 102, 241);
    doc.rect(0, 0, 297, 22, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text(`Entity Manager Report — ${detail.entityName}`, 14, 9);
    doc.setFontSize(8);
    doc.setFont("helvetica", "normal");
    doc.text(
      `${entityTypeLabel(detail.entityType)} · ${detail.status} · Generated ${generated}`,
      14, 16,
    );

    // entity column headers (primary + subsidiaries)
    const entityHeaders = comparisonEntities.map((e, i) =>
      i === 0 ? `${e.entityName} (Primary)` : e.entityName,
    );

    type TableSection = { title: string; rows: string[][] };
    const sections: TableSection[] = [
      {
        title: "BASIC INFORMATION",
        rows: [
          ["Entity Name", ...comparisonEntities.map((e) => e.entityName || "—")],
          ["Entity Type", ...comparisonEntities.map((e) => entityTypeLabel(e.entityType))],
          ["Status", ...comparisonEntities.map((e) => e.status)],
          ["Email", ...comparisonEntities.map((e) => e.email?.trim() || "—")],
        ],
      },
      {
        title: "FINANCIAL INFORMATION",
        rows: [
          ["Currency", ...comparisonEntities.map(() => `${currency} $`)],
          ["ABN", ...comparisonEntities.map((e) => e.abn?.trim() || "—")],
          ["ACN", ...comparisonEntities.map((e) => e.acn?.trim() || "—")],
        ],
      },
      {
        title: "CONTACTS INFORMATION",
        rows: [
          ["Total Contacts", ...comparisonEntities.map((e) => String(e.contactCount))],
        ],
      },
      {
        title: "ACTIVITY INFORMATION",
        rows: [
          ["Worksheets", ...comparisonEntities.map((e) => String(e.worksheetCount))],
          ["Total Tasks", ...comparisonEntities.map((e) => String(e.taskCount))],
          ["Created Date", ...comparisonEntities.map((e) =>
            e.id === entityId ? fmtDate(detail.createdAt) : "—")],
          ["Last Updated", ...comparisonEntities.map((e) =>
            e.id === entityId ? fmtDate(detail.updatedAt) : "—")],
          ["Group", ...comparisonEntities.map((e) => {
            const inGroup = e.id === entityId
              ? subsidiaries.length > 0 || Boolean(detail.parentEntityId)
              : Boolean(e.parentEntityId);
            return inGroup ? "Multi" : "Single";
          })],
          ["Total Shares", ...comparisonEntities.map((e) => {
            if (e.id !== entityId) return "—";
            const total = (detail.ownerships ?? []).reduce((acc, o) => acc + (o.shares ?? 0), 0);
            return total > 0 ? String(total) : "—";
          })],
        ],
      },
    ];

    let cursorY = 28;
    for (const section of sections) {
      doc.setFontSize(9);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(...slate);
      doc.text(section.title, 14, cursorY);
      cursorY += 2;

      autoTable(doc, {
        startY: cursorY,
        head: [["Field", ...entityHeaders]],
        body: section.rows,
        styles: { fontSize: 8, cellPadding: 2 },
        headStyles: { fillColor: indigo, textColor: 255, fontStyle: "bold" },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: { 0: { fontStyle: "bold", textColor: slate, cellWidth: 38 } },
        margin: { left: 14, right: 14 },
      });

      const lastY = (doc as unknown as { lastAutoTable?: { finalY?: number } })
        .lastAutoTable?.finalY ?? cursorY + 20;
      cursorY = lastY + 8;
    }

    doc.save(`entity-report-${detail.entityName.replace(/\s+/g, "-").toLowerCase()}.pdf`);
  }, [detail, comparisonEntities, currency, entityId, subsidiaries]);

  const exportCsv = useCallback(() => {
    if (!detail || comparisonEntities.length === 0) return;

    const escape = (v: string) => (v.includes(",") || v.includes('"') || v.includes("\n"))
      ? `"${v.replace(/"/g, '""')}"` : v;

    const headers = ["Field", ...comparisonEntities.map((e, i) =>
      i === 0 ? `${e.entityName} (Primary)` : e.entityName,
    )];

    const rows: string[][] = [
      // Basic
      ["Entity Name", ...comparisonEntities.map((e) => e.entityName || "—")],
      ["Entity Type", ...comparisonEntities.map((e) => entityTypeLabel(e.entityType))],
      ["Status", ...comparisonEntities.map((e) => e.status)],
      ["Email", ...comparisonEntities.map((e) => e.email?.trim() || "—")],
      // Financial
      ["Currency", ...comparisonEntities.map(() => `${currency} $`)],
      ["ABN", ...comparisonEntities.map((e) => e.abn?.trim() || "—")],
      ["ACN", ...comparisonEntities.map((e) => e.acn?.trim() || "—")],
      // Contacts
      ["Total Contacts", ...comparisonEntities.map((e) => String(e.contactCount))],
      // Activity
      ["Worksheets", ...comparisonEntities.map((e) => String(e.worksheetCount))],
      ["Total Tasks", ...comparisonEntities.map((e) => String(e.taskCount))],
      ["Created Date", ...comparisonEntities.map((e) =>
        e.id === entityId ? fmtDate(detail.createdAt) : "—")],
      ["Last Updated", ...comparisonEntities.map((e) =>
        e.id === entityId ? fmtDate(detail.updatedAt) : "—")],
      ["Group", ...comparisonEntities.map((e) => {
        const inGroup = e.id === entityId
          ? subsidiaries.length > 0 || Boolean(detail.parentEntityId)
          : Boolean(e.parentEntityId);
        return inGroup ? "Multi" : "Single";
      })],
      ["Total Shares", ...comparisonEntities.map((e) => {
        if (e.id !== entityId) return "—";
        const total = (detail.ownerships ?? []).reduce((acc, o) => acc + (o.shares ?? 0), 0);
        return total > 0 ? String(total) : "—";
      })],
    ];

    const csv = [headers, ...rows]
      .map((row) => row.map(escape).join(","))
      .join("\r\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `entity-report-${detail.entityName.replace(/\s+/g, "-").toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }, [detail, comparisonEntities, currency, entityId, subsidiaries]);

  // ── Loading / error states ─────────────────────────────────────────────────

  if (detailLoading || entitiesLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-center">
          <Loader2 className="size-9 animate-spin text-indigo-500" />
          <p className="text-sm text-muted-foreground">Loading entity details…</p>
        </div>
      </div>
    );
  }

  if (!detail) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <Building2 className="size-14 text-muted-foreground/30" />
        <p className="text-sm text-muted-foreground">Entity not found.</p>
        <Button variant="outline" onClick={() => router.push("/crm/entities")}>
          <ArrowLeft className="mr-2 size-4" />
          Back to Entities
        </Button>
      </div>
    );
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <div className=" relative min-h-screen overflow-hidden bg-gradient-to-b from-white/50 to-white/30 dark:from-slate-900/50 dark:to-slate-900/30">

      <>
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-32 left-1/3 h-96 w-96 rounded-full bg-indigo-500/10 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-[28rem] w-[28rem] rounded-full bg-violet-500/10 blur-3xl" />
        </div>
        <div className="relative z-10 mx-auto max-w-7xl px-4 py-6 sm:px-6">


          {/* ── Header card ── */}
          <div className=" mb-6 overflow-hidden rounded-[32px] border border-white/10 bg-white/70 dark:bg-slate-900/40 backdrop-blur-xl">
            {/* Title bar */}
            <div className="border-b border-white/10 px-6 py-5 bg-white/40 dark:bg-slate-900/40 backdrop-blur-xl">
              <nav className="mb-3 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Link
                  href="/crm/entities"
                  className="group flex items-center gap-2 rounded-xl border border-border/50 bg-muted/30 px-4 h-10 text-sm font-medium text-muted-foreground shadow-sm backdrop-blur-sm transition-all duration-200 hover:border-indigo-500/30 hover:bg-white dark:hover:bg-slate-900 hover:text-foreground hover:shadow-md"
                >
                  <ArrowLeft className="size-4 text-muted-foreground/60 transition-colors group-hover:-translate-x-0.5 group-hover:text-indigo-500" />
                  <span>CRM </span>
                </Link>
                {/* </Link> */}
                {/* <ChevronRight className="size-3 opacity-60" />
                <Link
                  href="/crm/entities"
                  className="transition-colors hover:text-foreground"
                >
                  Entities
                </Link>
                <ChevronRight className="size-3 opacity-60" />
                <span className="font-medium text-foreground">{detail.entityName}</span> */}
              </nav>

              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex items-start gap-3">
                  {detail.imageUrl ? (
                    <img
                      src={detail.imageUrl}
                      alt={detail.entityName}
                      className="mt-0.5 size-11 shrink-0 rounded-xl object-cover ring-2 ring-indigo-500/20 shadow-sm"
                    />
                  ) : (
                    // <div className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-sm font-bold text-white shadow-md shadow-indigo-500/20">
                    //   {entityInitials(detail.entityName)}
                    // </div>
                    <></>
                  )}
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-600 dark:text-indigo-400">
                      Entity Manager
                    </p>
                    <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
                      {detail.entityName}
                    </h1>
                    <p className="mt-0.5 text-sm text-muted-foreground">
                      {subsidiaries.length > 0
                        ? `Comparing ${detail.entityName} and ${subsidiaries.length} subsidiary compan${subsidiaries.length === 1 ? "y" : "ies"}`
                        : `${entityTypeLabel(detail.entityType)} · No linked subsidiaries`}
                    </p>
                  </div>
                </div>

                {/* Export buttons */}
                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    size="sm"
                    onClick={exportPdf}
                    disabled={!detail || comparisonEntities.length === 0}
                    className=" h-9 gap-1.5 rounded-2xl bg-gradient-to-r from-emerald-500 to-emerald-600 text-[12px] font-semibold text-white shadow-lg shadow-emerald-500/20 transition-all duration-300 hover:scale-[1.02] hover:from-emerald-600 hover:to-emerald-700 "
                  >
                    <FileText className="size-3.5" />
                    PDF
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={exportCsv}
                    disabled={!detail || comparisonEntities.length === 0}
                    className=" h-9 gap-1.5 rounded-2xl border border-white/10 bg-white/50 text-[12px] font-semibold text-emerald-700 backdrop-blur-xl transition-all duration-300 hover:bg-white/80 dark:bg-white/[0.03] dark:text-emerald-400 dark:hover:bg-white/[0.06] "
                  >
                    <Download className="size-3.5" />
                    CSV
                  </Button>
                </div>
              </div>
            </div>

            {/* View mode tabs */}
            <div className="flex items-center gap-0.5 overflow-x-auto px-4 py-2 sm:px-5">
              {VIEW_MODES.map(({ key, label, Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setViewMode(key)}
                  className={cn(
                    "flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-[12px] font-semibold transition-all",
                    viewMode === key
                      ? "bg-indigo-500/15 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* ── Entity overview card ── */}
          <div className="mb-6">
            <EntityOverviewCard
              entity={detail}
              worksheetCount={primaryWorksheetCount}
              taskCount={primaryTaskCount}
              subsidiaryCount={subsidiaries.length}
            />
          </div>

          {/* ── Table view ── */}
          {viewMode === "table" && (
            <div className="space-y-4">
              {comparisonEntities.length > 0 ? (
                <>
                  <ComparisonTable
                    title="Basic Information"
                    rows={basicInfoRows}
                    entities={comparisonEntities}
                    primaryId={entityId}
                  />
                  <ComparisonTable
                    title="Financial Information"
                    rows={financialRows}
                    entities={comparisonEntities}
                    primaryId={entityId}
                  />
                  <ComparisonTable
                    title="Contacts Information"
                    rows={contactRows}
                    entities={comparisonEntities}
                    primaryId={entityId}
                  />
                  <ComparisonTable
                    title="Activity Information"
                    rows={activityRows}
                    entities={comparisonEntities}
                    primaryId={entityId}
                  />
                </>
              ) : (
                <div className="flex min-h-40 items-center justify-center rounded-2xl border border-dashed border-border/60 text-sm text-muted-foreground">
                  No entity data available.
                </div>
              )}
            </div>
          )}

          {/* ── Card view ── */}
          {viewMode === "card" && (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {comparisonEntities.map((e) => (
                <EntityCard
                  key={e.id}
                  entity={e}
                  isPrimary={e.id === entityId}
                  onOpen={
                    e.id !== entityId
                      ? () => router.push(`/crm/entities/${e.id}`)
                      : undefined
                  }
                />
              ))}
            </div>
          )}

          {/* ── Hierarchy view ── */}
          {viewMode === "hierarchy" && (
            <div className="min-h-[480px] overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm dark:border-white/10 dark:bg-slate-900/50">
              <CrmVisualHierarchy data={hierarchyData} />
            </div>
          )}

          {/* ── Lodgements view ── */}
          {viewMode === "lodgements" && (
            <EntityLodgementsView entityId={entityId} />
          )}

          {/* ── Edit history view ── */}
          {viewMode === "history" && (
            <CrmFieldHistoryView resourceType="entity" resourceId={entityId} />
          )}

          {/* ── Bottom analytics (table view only) ── */}
          {viewMode === "table" && (
            <div className="mt-6 grid gap-4 md:grid-cols-3">

              {/* Widget 1 — Contact Distribution */}
              <div className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/50">
                <div className="mb-4 flex items-center gap-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-indigo-500/10 dark:bg-indigo-500/15">
                    <Users className="size-4 text-indigo-600 dark:text-indigo-400" />
                  </div>
                  <h3 className="text-sm font-bold text-foreground">Contact Distribution</h3>
                </div>

                {comparisonEntities.length > 0 ? (
                  <div className="space-y-3">
                    {comparisonEntities.map((e) => {
                      const total = comparisonEntities.reduce(
                        (acc, x) => acc + x.contactCount,
                        0,
                      );
                      const pct = total > 0 ? Math.round((e.contactCount / total) * 100) : 0;
                      return (
                        <div key={e.id}>
                          <div className="mb-1 flex items-center justify-between text-xs">
                            <span className="max-w-[140px] truncate font-medium text-foreground">
                              {e.entityName}
                            </span>
                            <span className="tabular-nums text-muted-foreground">
                              {e.contactCount}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted/60">
                            <div
                              className={cn(
                                "h-full rounded-full transition-all duration-500",
                                e.id === entityId
                                  ? "bg-gradient-to-r from-indigo-500 to-violet-500"
                                  : "bg-gradient-to-r from-slate-400 to-slate-500 dark:from-slate-500 dark:to-slate-600",
                              )}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                    {comparisonEntities.every((e) => e.contactCount === 0) && (
                      <p className="text-xs text-muted-foreground">No contacts linked yet.</p>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No data available.</p>
                )}
              </div>

              {/* Widget 2 — Activity Summary */}
              <div className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/50">
                <div className="mb-4 flex items-center gap-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-violet-500/10 dark:bg-violet-500/15">
                    <Activity className="size-4 text-violet-600 dark:text-violet-400" />
                  </div>
                  <h3 className="text-sm font-bold text-foreground">Activity Summary</h3>
                </div>

                <div className="mb-5 grid grid-cols-2 gap-3">
                  <div className="rounded-xl bg-indigo-500/[0.08] p-3.5 dark:bg-indigo-500/[0.12]">
                    <p className="text-2xl font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
                      {primaryWorksheetCount}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-tight text-indigo-600/80 dark:text-indigo-400/80">
                      Total Worksheets
                    </p>
                  </div>
                  <div className="rounded-xl bg-violet-500/[0.08] p-3.5 dark:bg-violet-500/[0.12]">
                    <p className="text-2xl font-bold tabular-nums text-violet-700 dark:text-violet-300">
                      {primaryTaskCount}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-tight text-violet-600/80 dark:text-violet-400/80">
                      Total Tasks
                    </p>
                  </div>
                </div>

                <div>
                  <p className="mb-2.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Recent Activity
                  </p>
                  <div className="space-y-2.5">
                    {detail.updatedAt ? (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Clock className="size-3.5 shrink-0 text-indigo-500" />
                        <span>Updated {fmtDate(detail.updatedAt)}</span>
                      </div>
                    ) : null}
                    {detail.createdAt ? (
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Calendar className="size-3.5 shrink-0 text-violet-500" />
                        <span>Created {fmtDate(detail.createdAt)}</span>
                      </div>
                    ) : null}
                    {!detail.updatedAt && !detail.createdAt && (
                      <p className="text-xs text-muted-foreground">
                        No activity recorded yet.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Widget 3 — Quick Actions */}
              <div className="rounded-2xl border border-border/60 bg-card p-5 shadow-sm dark:border-white/10 dark:bg-slate-900/50">
                <div className="mb-4 flex items-center gap-2.5">
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 dark:bg-emerald-500/15">
                    <Zap className="size-4 text-emerald-600 dark:text-emerald-400" />
                  </div>
                  <h3 className="text-sm font-bold text-foreground">Quick Actions</h3>
                </div>

                <div className="space-y-2.5">
                  {detail.parentEntityId && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-9 w-full justify-start gap-2.5 rounded-xl text-[12px] font-semibold"
                      onClick={() =>
                        router.push(`/crm/entities/${detail.parentEntityId}`)
                      }
                    >
                      <ExternalLink className="size-3.5 text-indigo-500" />
                      View Parent Details
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-9 w-full justify-start gap-2.5 rounded-xl text-[12px] font-semibold"
                    onClick={() => router.push("/crm/entities")}
                  >
                    <ArrowLeft className="size-3.5 text-muted-foreground" />
                    Back to CRM List
                  </Button>
                </div>

                {subsidiaries.length > 0 && (
                  <div className="mt-5">
                    <p className="mb-2.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                      Subsidiary Entities
                    </p>
                    <div className="space-y-1.5">
                      {subsidiaries.slice(0, 4).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => router.push(`/crm/entities/${s.id}`)}
                          className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs transition-colors hover:bg-muted/60 dark:hover:bg-white/[0.04]"
                        >
                          <div className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-slate-500 to-slate-600 text-[9px] font-bold text-white">
                            {entityInitials(s.entityName)}
                          </div>
                          <span className="min-w-0 flex-1 truncate font-medium text-foreground">
                            {s.entityName}
                          </span>
                          <ChevronRight className="size-3 shrink-0 text-muted-foreground/50" />
                        </button>
                      ))}
                      {subsidiaries.length > 4 && (
                        <p className="pl-2 text-[11px] text-muted-foreground">
                          +{subsidiaries.length - 4} more
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

            </div>
          )}

        </div>

      </>
    </div >
  );
}
