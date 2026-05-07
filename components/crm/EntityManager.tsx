"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCrmEntities, useCrmHierarchy } from "@/hooks/crm/use-crm";
import { useCrmMutations } from "@/hooks/crm/use-crm";
import { useCrmStore } from "@/lib/crm/store";
import type { CrmEntityV2 } from "@/lib/crm/types";
import { apiErrorMessage } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { CrmVisualHierarchy } from "@/components/crm/CrmVisualHierarchy";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { AddClientWizard } from "@/components/crm/AddClientWizard";
import { EntityEditForm } from "@/components/crm/EntityEditForm";
import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import { useTasksListQuery } from "@/hooks/use-tasks-list";
import {
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  GitFork,
  Grid2X2,
  KanbanSquare,
  LayoutList,
  Pencil,
  Plus,
  RefreshCw,
  Star,
  Table2,
  Trash2,
  Users,
} from "lucide-react";

const STAR_KEY = "crm_v2_entity_stars_v1";
const WORKSPACE_KEY = "crm_v2_entity_workspace_v1";

function readJsonSet(key: string): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as string[];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function writeJsonSet(key: string, ids: Set<string>) {
  try {
    localStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    /* ignore */
  }
}

function readWorkspaceMap(): Record<string, boolean> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(WORKSPACE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, boolean>;
  } catch {
    return {};
  }
}

function writeWorkspaceMap(m: Record<string, boolean>) {
  try {
    localStorage.setItem(WORKSPACE_KEY, JSON.stringify(m));
  } catch {
    /* ignore */
  }
}

function entityLabel(t: string): string {
  if (t === "INDIVIDUAL") return "Individual";
  if (t === "TRUST") return "Trust";
  return "Company";
}

function exportEntitiesCsv(rows: CrmEntityV2[]) {
  const headers = [
    "Entity Name",
    "Trading Name",
    "Type",
    "Status",
    "ABN",
    "Email",
    "Phone",
  ];
  const esc = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
  const lines = [
    headers.join(","),
    ...rows.map((e) =>
      [
        esc(e.entityName),
        esc((e.tradingName ?? "") as string),
        esc(e.entityType),
        esc(e.status),
        esc((e.abn ?? "") as string),
        esc((e.email ?? "") as string),
        esc((e.phone ?? "") as string),
      ].join(","),
    ),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `crm-entities-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

type Props = {
  /** Opens entity detail tab (e.g. set selected id + switch tab). */
  onViewEntity?: (entityId: string) => void;
  /** Staff: show Add entity from toolbar / rows (default false). */
  allowAddEntity?: boolean;
  /** Limit entities shown to the specified parent ID and its children. */
  filterByParentId?: string;
};

export function EntityManager(props: Props) {
  const allowAddEntity = props.allowAddEntity === true;
  const { viewMode, setViewMode, setSelectedEntityId } = useCrmStore();
  const [q, setQ] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "COMPANY" | "INDIVIDUAL" | "TRUST">("ALL");
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [addWizardOpen, setAddWizardOpen] = useState(false);
  const [addWizardParentId, setAddWizardParentId] = useState<string | null>(null);
  const tableBodyRef = useRef<HTMLTableSectionElement>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [stars, setStars] = useState<Set<string>>(() => readJsonSet(STAR_KEY));
  const [workspaceOn, setWorkspaceOn] = useState<Record<string, boolean>>(() => readWorkspaceMap());
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => new Set());
  const [expandedHierarchyRows, setExpandedHierarchyRows] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    queueMicrotask(() => {
      setStars(readJsonSet(STAR_KEY));
      setWorkspaceOn(readWorkspaceMap());
    });
  }, []);

  const toggleStar = useCallback((id: string) => {
    setStars((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      writeJsonSet(STAR_KEY, next);
      return next;
    });
  }, []);

  const toggleWorkspace = useCallback((id: string, enabled: boolean) => {
    setWorkspaceOn((prev) => {
      const next = { ...prev, [id]: enabled };
      writeWorkspaceMap(next);
      return next;
    });
  }, []);

  const { data, refetch } = useCrmEntities(q.trim() || undefined);
  const rawEntities = data?.rows ?? [];
  const entitiesToUse = useMemo(() => {
    if (!props.filterByParentId) return rawEntities;
    return rawEntities.filter((e) => e.id === props.filterByParentId || e.parentEntityId === props.filterByParentId);
  }, [rawEntities, props.filterByParentId]);
  const { data: worksheets = [] } = useWorksheetsListQuery();
  const { data: allTasks = [] } = useTasksListQuery();
  const { data: hierarchy } = useCrmHierarchy();
  const hierarchyData = hierarchy as
    | {
        tree?: Array<{ id: string; entityName: string; children?: unknown[] }>;
        ownerships?: Array<{
          entityId: string;
          ownerEntityId?: string | null;
          percentage?: string | number | null;
        }>;
      }
    | undefined;
  const { deleteEntity } = useCrmMutations();
  const entities = useMemo(
    () =>
      entitiesToUse.filter((e) => {
        if (statusFilter !== "ALL" && e.status !== statusFilter) return false;
        if (typeFilter !== "ALL" && e.entityType !== typeFilter) return false;
        return true;
      }),
    [entitiesToUse, statusFilter, typeFilter],
  );
  const entityIdsKey = entities.map((e) => e.id).join(",");

  useEffect(() => {
    if (viewMode !== "table" || typeof window === "undefined") return;
    const el = tableBodyRef.current;
    if (!el) return;
    const rows = el.querySelectorAll("tr");
    if (rows.length === 0) return;
    let cancelled = false;
    void import("gsap").then(({ gsap }) => {
      if (cancelled) return;
      gsap.fromTo(
        rows,
        { opacity: 0, y: 10 },
        {
          opacity: 1,
          y: 0,
          duration: 0.38,
          stagger: 0.04,
          ease: "power2.out",
          clearProps: "transform",
        },
      );
    });
    return () => {
      cancelled = true;
    };
  }, [viewMode, entityIdsKey, q, statusFilter, typeFilter]);
  /** Worksheets named `{EntityName} / …` match this CRM entity (same rule as entity detail). */
  const worksheetStatsByEntityId = useMemo(() => {
    const map = new Map<string, { worksheetIds: Set<string>; openTasks: number }>();
    for (const e of entities) {
      const prefix = `${e.entityName} / `;
      const wsForEntity = worksheets.filter((w) => w.name.startsWith(prefix));
      const worksheetIds = new Set(wsForEntity.map((w) => w.id));
      const openTasks = allTasks.filter(
        (t) => worksheetIds.has(t.worksheetId) && t.status !== "COMPLETED",
      ).length;
      map.set(e.id, { worksheetIds, openTasks });
    }
    return map;
  }, [entities, worksheets, allTasks]);
  // Group entities by primary contact — the "client grouping" view
  type ClientGroup = {
    key: string;
    contactName: string;
    contactEmail: string;
    contactId: string | null;
    entities: CrmEntityV2[];
  };
  const clientGroups = useMemo((): ClientGroup[] => {
    const map = new Map<string, ClientGroup>();
    for (const entity of entities) {
      const contacts = (entity as any).contacts ?? [];
      const primary = contacts.find((c: any) => c.isPrimaryContact) ?? contacts[0] ?? null;
      const key = primary ? (primary.id as string) : "__ungrouped__";
      const name = primary
        ? `${primary.firstName ?? ""} ${primary.lastName ?? ""}`.trim()
        : "No primary contact";
      const email = (primary?.email as string) ?? "";
      if (!map.has(key)) {
        map.set(key, { key, contactName: name, contactEmail: email, contactId: primary?.id ?? null, entities: [] });
      }
      map.get(key)!.entities.push(entity);
    }
    return [...map.values()].sort((a, b) => a.contactName.localeCompare(b.contactName));
  }, [entities]);

  // Per-entity lookup: how many entities share the same primary contact
  const entityGroupMap = useMemo(() => {
    const m = new Map<string, { contactName: string; count: number; groupKey: string }>();
    for (const group of clientGroups) {
      for (const ent of group.entities) {
        m.set(ent.id, { contactName: group.contactName, count: group.entities.length, groupKey: group.key });
      }
    }
    return m;
  }, [clientGroups]);

  return (
    <div className="crm-surface overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3.5 dark:border-white/[0.08]">
        <div>
          <h2 className="text-base font-medium text-foreground">Client Entities</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Each row is a legal entity. One client (person) may have multiple entities — use{" "}
            <strong>By Client</strong> view to group them.
          </p>
        </div>
      </div>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2 items-center">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              className="h-9 w-56 text-xs dark:border-white/12 dark:bg-neutral-950/80 dark:text-foreground"
              placeholder="Search clients by name…"
            />
            <SelectField
              className="h-9 w-[140px] text-xs dark:border-white/12 dark:bg-neutral-950/80"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")}
            >
              <option value="ALL">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </SelectField>
            <SelectField
              className="h-9 w-[140px] text-xs dark:border-white/12 dark:bg-neutral-950/80"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
            >
              <option value="ALL">All types</option>
              <option value="COMPANY">Company</option>
              <option value="INDIVIDUAL">Individual</option>
              <option value="TRUST">Trust</option>
            </SelectField>
            <Button
              size="sm"
              variant="outline"
              className="h-9 gap-1 text-xs"
              onClick={() => void refetch()}
            >
              <RefreshCw className="size-3.5" />
              Refresh
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-9 gap-1 text-xs"
              onClick={() => exportEntitiesCsv(entities)}
            >
              <Download className="size-3.5" />
              Export CSV
            </Button>
            {allowAddEntity ? (
              <Button
                size="sm"
                className="h-9 gap-1 bg-indigo-600 text-xs text-white shadow-sm hover:bg-indigo-700"
                onClick={() => {
                  setAddWizardParentId(null);
                  setAddWizardOpen(true);
                }}
              >
                <Plus className="size-3.5" />
                Add entity
              </Button>
            ) : null}
          </div>
          <div className="flex items-center gap-0.5 rounded-lg border border-border bg-muted/40 p-0.5 dark:border-white/[0.09] dark:bg-slate-900/80">
            {(
              [
                { mode: "grouped", icon: Users, label: "By Client" },
                { mode: "table", icon: Table2, label: "Table" },
                { mode: "card", icon: LayoutList, label: "List" },
                { mode: "grid", icon: Grid2X2, label: "Grid" },
                { mode: "kanban", icon: KanbanSquare, label: "Kanban" },
                { mode: "hierarchy", icon: GitFork, label: "Hierarchy" },
              ] as const
            ).map(({ mode, icon: Icon, label }) => (
              <Button
                key={mode}
                size="sm"
                variant={viewMode === mode ? "default" : "ghost"}
                className="gap-1 text-xs"
                title={label}
                onClick={() => setViewMode(mode)}
              >
                <Icon className="size-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </Button>
            ))}
          </div>
        </div>
        {viewMode === "grouped" && (
          <div className="space-y-3">
            {clientGroups.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">No clients found.</p>
            ) : clientGroups.map((group) => {
              const expanded = expandedGroups.has(group.key);
              const initials = group.contactName
                .split(/\s+/)
                .map((w) => w[0])
                .join("")
                .slice(0, 2)
                .toUpperCase() || "?";
              return (
                <div key={group.key} className="overflow-hidden rounded-xl border border-border/60 bg-card shadow-sm dark:border-white/10 dark:bg-neutral-900/90">
                  {/* Client header — the PERSON */}
                  <div className="flex items-center gap-3 px-4 py-3">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-sm font-bold text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-300">
                      {initials}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-foreground">{group.contactName}</p>
                      <p className="text-xs text-muted-foreground">
                        {group.contactEmail || "No email"} &mdash;{" "}
                        <span className="font-medium text-indigo-600 dark:text-indigo-400">
                          {group.entities.length} {group.entities.length === 1 ? "entity" : "entities"}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {allowAddEntity && (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1.5 border-indigo-200 text-xs text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/30 dark:text-indigo-300"
                          onClick={() => { setAddWizardParentId(null); setAddWizardOpen(true); }}
                        >
                          <Plus className="size-3.5" /> Add entity
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 gap-1.5 text-xs"
                        onClick={() =>
                          setExpandedGroups((prev) => {
                            const next = new Set(prev);
                            if (next.has(group.key)) next.delete(group.key);
                            else next.add(group.key);
                            return next;
                          })
                        }
                      >
                        {expanded ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                        {expanded ? "Collapse" : "View entities"}
                      </Button>
                    </div>
                  </div>

                  {/* Entity rows — collapsed by default */}
                  {expanded && (
                    <div className="border-t border-border/60 dark:border-white/[0.07]">
                      {group.entities.map((entity, idx) => {
                        const openTasks = worksheetStatsByEntityId.get(entity.id)?.openTasks ?? 0;
                        const ENTITY_TYPE_COLOURS: Record<string, string> = {
                          INDIVIDUAL: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
                          SOLE_TRADER: "bg-teal-500/15 text-teal-700 dark:text-teal-300",
                          COMPANY: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
                          TRUST: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
                          PARTNERSHIP: "bg-orange-500/15 text-orange-700 dark:text-orange-300",
                          SUPERANNUATION_FUND: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300",
                          ASSOCIATION: "bg-pink-500/15 text-pink-700 dark:text-pink-300",
                          GOVERNMENT_ENTITY: "bg-rose-500/15 text-rose-700 dark:text-rose-300",
                          JOINT_VENTURE: "bg-lime-500/15 text-lime-700 dark:text-lime-300",
                        };
                        const typeColour = ENTITY_TYPE_COLOURS[entity.entityType] ?? "bg-muted text-muted-foreground";
                        const typeLabel = entity.entityType
                          .replace(/_/g, " ")
                          .replace(/\w\S*/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());
                        return (
                          <div
                            key={entity.id}
                            className={`flex items-center gap-3 px-4 py-2.5 ${idx !== group.entities.length - 1 ? "border-b border-border/40 dark:border-white/[0.05]" : ""} hover:bg-muted/40 dark:hover:bg-white/[0.03] transition-colors`}
                          >
                            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${typeColour}`}>
                              {typeLabel}
                            </span>
                            <span className="flex-1 text-sm font-medium text-foreground">{entity.entityName}</span>
                            {entity.abn && (
                              <span className="hidden text-[11px] text-muted-foreground sm:block">ABN {entity.abn}</span>
                            )}
                            <span
                              className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                                entity.status === "ACTIVE"
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                                  : "bg-muted text-muted-foreground"
                              }`}
                            >
                              {entity.status === "ACTIVE" ? "Active" : "Inactive"}
                            </span>
                            {openTasks > 0 && (
                              <span className="shrink-0 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                                {openTasks} task{openTasks !== 1 ? "s" : ""}
                              </span>
                            )}
                            <div className="flex shrink-0 items-center gap-1">
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-7"
                                title="View"
                                onClick={() => { setSelectedEntityId(entity.id); props.onViewEntity?.(entity.id); }}
                              >
                                <Eye className="size-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-7"
                                title="Edit"
                                onClick={() => setEditId(entity.id)}
                              >
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-7 text-red-500 hover:text-red-600"
                                title="Delete"
                                onClick={() => setDeleteId(entity.id)}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
        {viewMode === "table" && (
          <div className="overflow-x-auto rounded-xl border border-border/60 bg-muted/20 dark:border-white/10 dark:bg-neutral-950/40">
            <table className="w-full min-w-[1080px] text-[13px] table-fixed">
              <colgroup>
                <col className="w-[220px]" />
                <col className="w-[150px]" />
                <col className="w-[80px]" />
                <col className="w-[130px]" />
                <col className="w-[90px]" />
                <col className="w-[90px]" />
                <col className="w-[80px]" />
                <col className="w-[170px]" />
                <col className="w-[120px]" />
              </colgroup>
              <thead className="sticky top-0 z-10 bg-muted/80 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground backdrop-blur-sm dark:bg-neutral-900/95 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-3">Entity</th>
                  <th className="px-3 py-3">Client Group</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Workspace</th>
                  <th className="px-3 py-3">Wsheets</th>
                  <th className="px-3 py-3">Tasks</th>
                  <th className="px-3 py-3">Email</th>
                  <th className="px-3 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody ref={tableBodyRef}>
                {entities.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-8 text-center text-sm text-muted-foreground">
                      No entities found.
                    </td>
                  </tr>
                ) : (
                  entities.map((e) => {
                    const wsStats = worksheetStatsByEntityId.get(e.id);
                    const wsCount = wsStats?.worksheetIds.size ?? 0;
                    const openTaskCount = wsStats?.openTasks ?? 0;
                    const initials = e.entityName
                      .split(/\s+/)
                      .map((w) => w[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase();
                    const ws = workspaceOn[e.id] ?? true;
                    const grp = entityGroupMap.get(e.id);
                    const hierExpanded = expandedHierarchyRows.has(e.id);
                    // Sibling entities sharing the same primary contact
                    const siblings = grp && grp.count > 1
                      ? clientGroups.find(g => g.key === grp.groupKey)?.entities.filter(ent => ent.id !== e.id) ?? []
                      : [];
                    // Parent/children via parentEntityId
                    const parentEntity = e.parentEntityId
                      ? rawEntities.find(r => r.id === e.parentEntityId)
                      : null;
                    const childEntities = rawEntities.filter(r => r.parentEntityId === e.id);
                    const hasHierarchy = parentEntity || childEntities.length > 0 || siblings.length > 0;
                    return (
                      <Fragment key={e.id}>
                      <tr
                        className="border-t border-border/50 transition-colors hover:bg-muted/50 dark:border-white/[0.06] dark:hover:bg-white/[0.04]"
                      >
                        {/* Entity name */}
                        <td className="px-3 py-2.5 max-w-0">
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-[11px] font-bold text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-300">
                              {initials || "?"}
                            </span>
                            <div className="min-w-0 flex-1 overflow-hidden">
                              <p className="font-medium text-foreground leading-tight truncate" title={e.entityName}>{e.entityName}</p>
                              {(e as any).tradingName && (e as any).tradingName !== e.entityName && (
                                <p className="text-[10px] text-muted-foreground leading-tight truncate" title={(e as any).tradingName}>t/a {(e as any).tradingName}</p>
                              )}
                            </div>
                            <button
                              type="button"
                              className="shrink-0 rounded p-0.5 text-amber-500 hover:bg-amber-500/10 dark:hover:bg-amber-500/15"
                              aria-label="Star"
                              onClick={() => toggleStar(e.id)}
                            >
                              <Star className={`size-3.5 ${stars.has(e.id) ? "fill-amber-400" : ""}`} />
                            </button>
                          </div>
                        </td>
                        {/* Client group */}
                        <td className="px-3 py-2.5 max-w-0">
                          {grp && grp.contactName !== "No primary contact" ? (
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <span className="text-[12px] font-medium text-foreground leading-tight truncate" title={grp.contactName}>{grp.contactName}</span>
                              {grp.count > 1 ? (
                                <button
                                  type="button"
                                  className="w-fit rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:hover:bg-indigo-500/30 transition-colors"
                                  title={`${grp.contactName} has ${grp.count} entities — click to view grouped`}
                                  onClick={() => {
                                    setViewMode("grouped");
                                    setExpandedGroups(new Set([grp.groupKey]));
                                  }}
                                >
                                  {grp.count} entities →
                                </button>
                              ) : (
                                <span className="text-[10px] text-muted-foreground">1 entity</span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[11px] text-muted-foreground">—</span>
                          )}
                        </td>
                        {/* Status */}
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              e.status === "ACTIVE"
                                ? "bg-emerald-500/15 text-emerald-800 ring-1 ring-emerald-500/25 dark:text-emerald-300 dark:ring-emerald-500/30"
                                : "bg-muted text-muted-foreground ring-1 ring-border/60 dark:bg-white/10 dark:text-slate-400"
                            }`}
                          >
                            {e.status === "ACTIVE" ? "Active" : "Inactive"}
                          </span>
                        </td>
                        {/* Type */}
                        <td className="px-3 py-2.5 max-w-0 text-muted-foreground text-[12px]">
                          <span className="block truncate" title={entityLabel(e.entityType)}>{entityLabel(e.entityType)}</span>
                        </td>
                        {/* Workspace toggle */}
                        <td className="px-3 py-2.5">
                          <button
                            type="button"
                            role="switch"
                            aria-checked={ws}
                            onClick={() => toggleWorkspace(e.id, !ws)}
                            className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition ${
                              ws ? "bg-emerald-500" : "bg-muted dark:bg-neutral-700"
                            }`}
                          >
                            <span
                              className={`inline-block size-4 translate-y-0.5 rounded-full bg-white shadow transition ${
                                ws ? "translate-x-4" : "translate-x-0.5"
                              }`}
                            />
                          </button>
                        </td>
                        {/* Worksheets */}
                        <td className="px-3 py-2.5 font-medium tabular-nums text-foreground">{wsCount}</td>
                        {/* Open tasks */}
                        <td className={`px-3 py-2.5 tabular-nums ${openTaskCount > 0 ? "font-medium text-amber-700 dark:text-amber-400" : "text-muted-foreground"}`}>
                          {openTaskCount}
                        </td>
                        {/* Email */}
                        <td className="px-3 py-2.5 max-w-0">
                          {(e as { email?: string | null }).email ? (
                            <a className="block truncate text-indigo-600 hover:underline dark:text-indigo-400 text-[12px]" href={`mailto:${(e as { email?: string }).email}`} title={(e as { email?: string }).email}>
                              {(e as { email?: string }).email}
                            </a>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        {/* Actions */}
                        <td className="px-3 py-2.5">
                          <div className="flex justify-end gap-1">
                            {hasHierarchy && (
                              <Button
                                size="icon"
                                variant="ghost"
                                className={`size-7 ${hierExpanded ? "bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300" : "text-muted-foreground"}`}
                                title="Show related entities & hierarchy"
                                onClick={() =>
                                  setExpandedHierarchyRows((prev) => {
                                    const next = new Set(prev);
                                    if (next.has(e.id)) next.delete(e.id); else next.add(e.id);
                                    return next;
                                  })
                                }
                              >
                                <GitFork className="size-3.5" />
                              </Button>
                            )}
                            {allowAddEntity ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                className="size-7 text-indigo-600 hover:bg-indigo-500/10 dark:text-indigo-400"
                                title="Add entity under this one"
                                onClick={() => { setAddWizardParentId(e.id); setAddWizardOpen(true); }}
                              >
                                <Plus className="size-3.5" />
                              </Button>
                            ) : null}
                            <Button size="icon" variant="ghost" className="size-7" title="View"
                              onClick={() => { setSelectedEntityId(e.id); props.onViewEntity?.(e.id); }}>
                              <Eye className="size-3.5" />
                            </Button>
                            <Button size="icon" variant="ghost" className="size-7" title="Edit" onClick={() => setEditId(e.id)}>
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button size="icon" variant="ghost" className="size-7 text-red-600 hover:text-red-700 dark:text-red-400" title="Delete" onClick={() => setDeleteId(e.id)}>
                              <Trash2 className="size-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                      {/* Inline hierarchy / related entities row */}
                      {hierExpanded && (
                        <tr key={`${e.id}-hier`} className="bg-indigo-50/60 dark:bg-indigo-500/[0.04]">
                          <td colSpan={9} className="px-4 py-3">
                            <div className="flex flex-wrap gap-4 text-[12px]">
                              {parentEntity && (
                                <div>
                                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Parent entity</p>
                                  <button
                                    className="flex items-center gap-2 rounded-lg border border-indigo-200/70 bg-white px-3 py-1.5 shadow-sm hover:border-indigo-400 dark:border-indigo-500/30 dark:bg-neutral-900"
                                    onClick={() => { setSelectedEntityId(parentEntity.id); props.onViewEntity?.(parentEntity.id); }}
                                  >
                                    <GitFork className="size-3.5 text-indigo-500" />
                                    <span className="font-medium">{parentEntity.entityName}</span>
                                    <span className="text-muted-foreground">({entityLabel(parentEntity.entityType)})</span>
                                  </button>
                                </div>
                              )}
                              {childEntities.length > 0 && (
                                <div>
                                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Child entities ({childEntities.length})</p>
                                  <div className="flex flex-wrap gap-2">
                                    {childEntities.map(child => (
                                      <button
                                        key={child.id}
                                        className="flex items-center gap-2 rounded-lg border border-border/70 bg-white px-3 py-1.5 shadow-sm hover:border-indigo-300 dark:border-white/10 dark:bg-neutral-900"
                                        onClick={() => { setSelectedEntityId(child.id); props.onViewEntity?.(child.id); }}
                                      >
                                        <span className="font-medium">{child.entityName}</span>
                                        <span className="text-muted-foreground">({entityLabel(child.entityType)})</span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                              {siblings.length > 0 && (
                                <div>
                                  <p className="mb-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                                    Other entities — {grp?.contactName} ({siblings.length})
                                  </p>
                                  <div className="flex flex-wrap gap-2">
                                    {siblings.map(sib => (
                                      <button
                                        key={sib.id}
                                        className="flex items-center gap-2 rounded-lg border border-violet-200/70 bg-white px-3 py-1.5 shadow-sm hover:border-violet-400 dark:border-violet-500/30 dark:bg-neutral-900"
                                        onClick={() => { setSelectedEntityId(sib.id); props.onViewEntity?.(sib.id); }}
                                      >
                                        <Users className="size-3.5 text-violet-500" />
                                        <span className="font-medium">{sib.entityName}</span>
                                        <span className="text-muted-foreground">({entityLabel(sib.entityType)})</span>
                                      </button>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                      </Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
        {viewMode === "card" && (
          <div className="grid md:grid-cols-3 gap-3">
            {entities.map((e) => (
              <div
                key={e.id}
                className="rounded-xl border border-border/60 bg-card p-3 text-left shadow-sm transition hover:border-border hover:shadow-md dark:border-white/10 dark:bg-neutral-900/90 dark:hover:border-white/15"
              >
                <button className="w-full text-left" onClick={() => setSelectedEntityId(e.id)}>
                  <p className="font-medium">{e.entityName}</p>
                  <p className="text-xs text-muted-foreground">
                    {e.entityType} · {e.status} · {e.abn || "No ABN"} · Contacts{" "}
                    {(e as { contacts?: unknown[] }).contacts?.length ?? 0} · Worksheets{" "}
                    {worksheetStatsByEntityId.get(e.id)?.worksheetIds.size ?? 0} · Open tasks{" "}
                    {worksheetStatsByEntityId.get(e.id)?.openTasks ?? 0}
                  </p>
                </button>
                <div className="mt-3 flex flex-wrap gap-2">
                  {allowAddEntity ? (
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/30 dark:text-indigo-300"
                      onClick={() => {
                        setAddWizardParentId(e.id);
                        setAddWizardOpen(true);
                      }}
                    >
                      <Plus className="mr-1 size-3.5" /> Add entity
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setSelectedEntityId(e.id);
                      props.onViewEntity?.(e.id);
                    }}
                  >
                    <Eye className="mr-1 size-3.5" /> View
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditId(e.id)}>
                    <Pencil className="mr-1 size-3.5" /> Edit
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setDeleteId(e.id)}>
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
        {viewMode === "grid" && (
          <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-4">
            {entities.length === 0 ? (
              <p className="col-span-4 py-8 text-center text-sm text-muted-foreground">No clients found.</p>
            ) : entities.map((e) => {
              const initials = e.entityName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
              const openTasks = worksheetStatsByEntityId.get(e.id)?.openTasks ?? 0;
              return (
                <div
                  key={e.id}
                  className="group relative rounded-2xl border border-border/60 bg-white p-3 shadow-sm transition hover:border-indigo-300 hover:shadow-md dark:border-white/10 dark:bg-neutral-900/90"
                >
                  <div className="flex items-start gap-2">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-500/15 text-[11px] font-bold text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-300">
                      {initials || "?"}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">{e.entityName}</p>
                      <p className="truncate text-[10px] text-muted-foreground">{entityLabel(e.entityType)}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        e.status === "ACTIVE"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {e.status === "ACTIVE" ? "Active" : "Inactive"}
                    </span>
                  </div>
                  {openTasks > 0 && (
                    <p className="mt-2 text-[10px] font-medium text-amber-700 dark:text-amber-400">{openTasks} open task{openTasks !== 1 ? "s" : ""}</p>
                  )}
                  <div className="mt-2 flex gap-1">
                    <Button size="sm" variant="outline" className="h-7 flex-1 text-[11px]" onClick={() => { setSelectedEntityId(e.id); props.onViewEntity?.(e.id); }}>
                      <Eye className="mr-1 size-3" /> View
                    </Button>
                    <Button size="sm" variant="outline" className="h-7 px-2 text-[11px]" onClick={() => setEditId(e.id)}>
                      <Pencil className="size-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {viewMode === "kanban" && (
          <div className="flex gap-3 overflow-x-auto pb-2">
            {(["ACTIVE", "INACTIVE"] as const).map((status) => {
              const col = entities.filter((e) => e.status === status);
              return (
                <div key={status} className="min-w-[260px] flex-shrink-0 rounded-2xl border border-border/60 bg-muted/30 p-3 dark:border-white/10 dark:bg-neutral-900/40">
                  <div className="mb-3 flex items-center justify-between">
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                      status === "ACTIVE"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                        : "bg-muted text-muted-foreground"
                    }`}>
                      {status === "ACTIVE" ? "Active" : "Inactive"}
                    </span>
                    <span className="text-xs text-muted-foreground">{col.length}</span>
                  </div>
                  <div className="space-y-2">
                    {col.length === 0 ? (
                      <p className="text-center text-[11px] text-muted-foreground py-4">No clients</p>
                    ) : col.map((e) => {
                      const initials = e.entityName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
                      const openTasks = worksheetStatsByEntityId.get(e.id)?.openTasks ?? 0;
                      return (
                        <div
                          key={e.id}
                          className="rounded-xl border border-border/60 bg-white p-2.5 shadow-sm dark:border-white/10 dark:bg-neutral-900"
                        >
                          <div className="flex items-center gap-2">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-[10px] font-bold text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-300">
                              {initials || "?"}
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-xs font-medium text-foreground">{e.entityName}</p>
                              <p className="text-[10px] text-muted-foreground">{entityLabel(e.entityType)}</p>
                            </div>
                          </div>
                          {openTasks > 0 && (
                            <p className="mt-1.5 text-[10px] font-medium text-amber-700 dark:text-amber-400">{openTasks} open task{openTasks !== 1 ? "s" : ""}</p>
                          )}
                          <div className="mt-2 flex gap-1">
                            <Button size="sm" variant="outline" className="h-6 flex-1 text-[10px]" onClick={() => { setSelectedEntityId(e.id); props.onViewEntity?.(e.id); }}>
                              View
                            </Button>
                            <Button size="sm" variant="outline" className="h-6 px-2" onClick={() => setEditId(e.id)}>
                              <Pencil className="size-3" />
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            {["COMPANY", "INDIVIDUAL", "TRUST"].map((type) => {
              const col = entities.filter((e) => e.entityType === type);
              return (
                <div key={type} className="min-w-[260px] flex-shrink-0 rounded-2xl border border-border/60 bg-muted/30 p-3 dark:border-white/10 dark:bg-neutral-900/40">
                  <div className="mb-3 flex items-center justify-between">
                    <span className="rounded-full bg-indigo-500/10 px-2.5 py-1 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                      {entityLabel(type)}
                    </span>
                    <span className="text-xs text-muted-foreground">{col.length}</span>
                  </div>
                  <div className="space-y-2">
                    {col.length === 0 ? (
                      <p className="text-center text-[11px] text-muted-foreground py-4">No clients</p>
                    ) : col.map((e) => {
                      const initials = e.entityName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
                      return (
                        <div key={e.id} className="rounded-xl border border-border/60 bg-white p-2.5 shadow-sm dark:border-white/10 dark:bg-neutral-900">
                          <div className="flex items-center gap-2">
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-[10px] font-bold text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-300">{initials || "?"}</span>
                            <p className="truncate text-xs font-medium text-foreground">{e.entityName}</p>
                          </div>
                          <div className="mt-2 flex gap-1">
                            <Button size="sm" variant="outline" className="h-6 flex-1 text-[10px]" onClick={() => { setSelectedEntityId(e.id); props.onViewEntity?.(e.id); }}>View</Button>
                            <Button size="sm" variant="outline" className="h-6 px-2" onClick={() => setEditId(e.id)}><Pencil className="size-3" /></Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {viewMode === "hierarchy" && (
          <div className="rounded-xl border border-border/60 bg-muted/20 p-1 text-sm dark:border-white/10 dark:bg-neutral-950/50">
            <CrmVisualHierarchy data={{ ...hierarchyData, entities, clientGroups }} />
          </div>
        )}
        <p className="text-xs text-muted-foreground">
          Tip: use <strong>View</strong> to open the full entity detail. Edit opens the full form.
        </p>
      </div>
      <CrmModalShell
        open={Boolean(editId)}
        onClose={() => setEditId(null)}
        title="Edit entity"
        subtitle="All registration, address, compliance, banking, BAS, payroll & share fields — same as the add wizard"
        maxWidth="max-w-6xl"
        bodyClassName="max-h-[min(90vh,920px)] min-h-0 overflow-y-auto"
      >
        {editId ? (
          <EntityEditForm
            entityId={editId}
            onClose={() => setEditId(null)}
            onSaved={() => {
              void refetch();
              setToast({ type: "success", text: "Entity updated." });
              setTimeout(() => setToast(null), 1600);
            }}
            onError={(msg) => {
              setToast({ type: "error", text: msg });
              setTimeout(() => setToast(null), 4000);
            }}
          />
        ) : null}
      </CrmModalShell>
      {allowAddEntity ? (
        <CrmModalShell
          open={addWizardOpen}
          onClose={() => {
            setAddWizardOpen(false);
            setAddWizardParentId(null);
          }}
          title="Add entity"
          subtitle={
            addWizardParentId
              ? "Parent entity is pre-filled under Company information — change if you don’t need a link."
              : "New legal entity in your workspace (use tabs in step 1 for several at once)."
          }
          maxWidth="max-w-5xl"
          bodyClassName="max-h-[85vh] space-y-3"
          panelClassName="shadow-[0_25px_80px_-20px_rgba(67,56,202,0.35)] ring-1 ring-indigo-500/10 dark:shadow-[0_25px_80px_-20px_rgba(0,0,0,0.65)]"
        >
          {addWizardOpen ? (
            <AddClientWizard
              key={addWizardParentId ?? "new-entity"}
              seedParentEntityId={addWizardParentId}
              onCreated={(opts) => {
                if (!opts?.keepOpen) {
                  setAddWizardOpen(false);
                  setAddWizardParentId(null);
                }
                void refetch();
              }}
            />
          ) : null}
        </CrmModalShell>
      ) : null}
      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => {
          if (!open) setDeleteId(null);
        }}
        title="Delete Entity"
        description="This will permanently remove the entity and related contacts/ownership links."
        confirmLabel="Delete"
        variant="danger"
        loading={deleteEntity.isPending}
        onConfirm={async () => {
          if (!deleteId) return;
          try {
            await deleteEntity.mutateAsync(deleteId);
            setToast({ type: "success", text: "Entity deleted." });
            setTimeout(() => setToast(null), 1700);
          } catch (error) {
            setToast({ type: "error", text: apiErrorMessage(error) });
            setTimeout(() => setToast(null), 3000);
            throw error;
          }
        }}
      />
      {toast ? (
        <div
          className={`fixed bottom-4 right-4 z-[250] rounded-xl border px-4 py-3 text-sm shadow-lg ${
            toast.type === "success"
              ? "crm-toast-success"
              : "crm-toast-error"
          }`}
        >
          {toast.text}
        </div>
      ) : null}
    </div>
  );
}
