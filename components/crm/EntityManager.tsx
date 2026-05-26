"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCrmEntities, useCrmHierarchy, useCrmMutations } from "@/hooks/crm/use-crm";
import { getClientRecord } from "@/lib/crm/api";
import { apiErrorMessage } from "@/lib/api-client";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import { useTasksSummaryQuery } from "@/hooks/use-tasks-summary";
import { cn } from "@/lib/utils";
import { useCrmStore } from "@/lib/crm/store";
import { AddEntityWizard } from "@/components/crm/AddEntityWizard";
import { EntityEditForm } from "@/components/crm/EntityEditForm";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { EditedByClientBadge } from "@/components/crm/EditedByClientBadge";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CrmSearchBar } from "@/components/crm/CrmSearchBar";
import { SelectField } from "@/components/ui/select-field";
import {
  Building,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Eye,
  FileDown,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Table2,
  LayoutList,
  Trash2,
  Users,
  Grid2X2,
  KanbanSquare,
  Briefcase,
  UserCog,
  Star,
  Loader2,
  LayoutGrid,
  GitBranch,
  ArrowRight,
} from "lucide-react";
import type { CrmEntityV2 } from "@/lib/crm/types";
import type { CrmViewMode } from "@/lib/crm/store";
import { CrmStatGrid } from "@/components/crm/CrmStatGrid";
import { CrmVisualHierarchy } from "@/components/crm/CrmVisualHierarchy";

function entityLabel(t: string) {
  const map: Record<string, string> = {
    COMPANY: "Company",
    TRUST: "Trust",
    INDIVIDUAL: "Individual",
    SOLE_TRADER: "Sole trader",
    PARTNERSHIP: "Partnership",
    SUPERANNUATION_FUND: "Super fund",
    ASSOCIATION: "Association",
    GOVERNMENT_ENTITY: "Government",
    JOINT_VENTURE: "Joint venture",
  };
  if (map[t]) return map[t];
  if (!t) return "Other";
  return t.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

/** Kanban columns follow this order; unknown / empty types go to Other. */
const KANBAN_ENTITY_TYPES = [
  "COMPANY",
  "TRUST",
  "INDIVIDUAL",
  "SOLE_TRADER",
  "PARTNERSHIP",
  "SUPERANNUATION_FUND",
  "ASSOCIATION",
  "GOVERNMENT_ENTITY",
  "JOINT_VENTURE",
] as const;

type KanbanCol = (typeof KANBAN_ENTITY_TYPES)[number] | "__OTHER__";

function entityTypeKanbanColumn(entityType: string | undefined | null): KanbanCol {
  const u = String(entityType ?? "").trim().toUpperCase();
  if ((KANBAN_ENTITY_TYPES as readonly string[]).includes(u)) return u as KanbanCol;
  return "__OTHER__";
}

export function EntityManager(props: {
  onViewEntity?: (id: string) => void;
  allowAddEntity?: boolean;
  /** When set (e.g. `?client=` on Entities tab), only list entities linked to this client record. */
  linkedClientRecordId?: string | null;
  onClearLinkedClientFilter?: () => void;
  onCreated?: () => void;
}) {
  // const router = useRouter();
  const queryClient = useQueryClient();
  const { viewMode, setViewMode, setSelectedEntityId } = useCrmStore();
  const { data: session } = usePortalSession();
  const { role } = derivePortalLabels(session);
  const isStaff = role === "USER" || role === "ADMIN";
  const { allowAddEntity = isStaff, linkedClientRecordId: linkedClientRecordIdProp, onClearLinkedClientFilter } = props;
  const linkedClientRecordId = linkedClientRecordIdProp?.trim() ?? null;

  const { data: linkedClientPayload } = useQuery({
    queryKey: ["crm", "client-record", linkedClientRecordId],
    queryFn: () => getClientRecord(linkedClientRecordId!),
    enabled: Boolean(linkedClientRecordId),
  });

  const entityIdsForLinkedClient = useMemo(() => {
    if (!linkedClientRecordId || !linkedClientPayload?.record) return null;
    const s = new Set<string>();
    const cr = linkedClientPayload.record;
    if (cr.primaryEntityId?.trim()) s.add(cr.primaryEntityId.trim());
    for (const l of cr.entityLinks ?? []) {
      if (l.entity?.id) s.add(l.entity.id);
    }
    return s;
  }, [linkedClientRecordId, linkedClientPayload?.record]);

  const { data: entitiesData, isLoading, refetch } = useCrmEntities();
  const { data: hierarchyApi, isLoading: hierarchyLoading } = useCrmHierarchy();
  const { data: worksheets = [] } = useWorksheetsListQuery();
  const { data: tasksSummary } = useTasksSummaryQuery();
  const { deleteEntity } = useCrmMutations();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "COMPANY" | "INDIVIDUAL" | "TRUST">("ALL");
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [addWizardOpen, setAddWizardOpen] = useState(false);
  const [addWizardParentId, setAddWizardParentId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const entities = useMemo(() => entitiesData?.rows ?? [], [entitiesData]);
  const filteredEntities = useMemo(() => {
    return entities.filter((e) => {
      if (entityIdsForLinkedClient && !entityIdsForLinkedClient.has(e.id)) return false;
      const matchesSearch = e.entityName.toLowerCase().includes(search.toLowerCase()) ||
        (e.abn && e.abn.includes(search)) ||
        (e.email && e.email.toLowerCase().includes(search.toLowerCase()));
      const matchesStatus = statusFilter === "ALL" || e.status === statusFilter;
      const matchesType = typeFilter === "ALL" || e.entityType === typeFilter;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [entities, entityIdsForLinkedClient, search, statusFilter, typeFilter]);

  const kanbanTypeColumns = useMemo(() => {
    const full = [
      ...KANBAN_ENTITY_TYPES.map((key) => ({ key, label: entityLabel(key) })),
      { key: "__OTHER__" as const, label: "Other" },
    ];
    const used = new Set(filteredEntities.map((e) => entityTypeKanbanColumn(e.entityType)));
    const visible = full.filter((c) => used.has(c.key));
    return visible.length > 0 ? visible : full;
  }, [filteredEntities]);

  const hierarchyVisualData = useMemo(() => {
    const hid = new Set(filteredEntities.map((e) => e.id));
    const fullEntities = hierarchyApi?.entities ?? [];
    const hierarchyEntities = fullEntities.filter((e) => hid.has(e.id));
    const entitiesPayload = filteredEntities;
    const ownerships = (hierarchyApi?.ownerships ?? []).filter(
      (o) =>
        hid.has(o.entityId) ||
        (o.ownerEntityId != null && hid.has(String(o.ownerEntityId))),
    );
    const engagements = (hierarchyApi?.engagements ?? []).filter((eng) => {
      const id = eng.entityId ?? "";
      return id && hid.has(id);
    });
    return {
      entities: entitiesPayload,
      hierarchyEntities: hierarchyEntities.length ? hierarchyEntities : entitiesPayload,
      ownerships,
      engagements,
      clientGroups: [] as unknown[],
    };
  }, [filteredEntities, hierarchyApi]);

  /** Worksheets use names like `{entityName} / …`; there is no `entityId` on the list row. */
  const worksheetStatsByEntityId = useMemo(() => {
    const map = new Map<string, { worksheetIds: Set<string>; openTasks: number }>();
    for (const e of entities) {
      const prefix = `${e.entityName ?? ""} / `;
      for (const w of worksheets) {
        if (!w.name.startsWith(prefix)) continue;
        if (!map.has(e.id)) map.set(e.id, { worksheetIds: new Set(), openTasks: 0 });
        map.get(e.id)!.worksheetIds.add(w.id);
      }
    }
    const openByWs = tasksSummary?.openTasksByWorksheetId ?? {};
    for (const [worksheetId, openCount] of Object.entries(openByWs)) {
      const ws = worksheets.find((w) => w.id === worksheetId);
      if (!ws) continue;
      const owningEntity = entities.find((e) => ws.name.startsWith(`${e.entityName ?? ""} / `));
      if (!owningEntity) continue;
      if (!map.has(owningEntity.id)) map.set(owningEntity.id, { worksheetIds: new Set(), openTasks: 0 });
      map.get(owningEntity.id)!.openTasks += openCount;
    }
    return map;
  }, [entities, worksheets, tasksSummary?.openTasksByWorksheetId]);

  const entityStatItems = useMemo(() => {
    const fe = filteredEntities;
    const total = entities.length;
    const worksheetsInView = fe.reduce(
      (acc, e) => acc + (worksheetStatsByEntityId.get(e.id)?.worksheetIds.size ?? 0),
      0,
    );
    const openTasksInView = fe.reduce(
      (acc, e) => acc + (worksheetStatsByEntityId.get(e.id)?.openTasks ?? 0),
      0,
    );
    const activeInView = fe.filter((e) => e.status === "ACTIVE").length;
    return [
      {
        label: fe.length < total ? `Entities shown (of ${total})` : "Legal entities",
        value: fe.length,
        icon: Building2,
        tint: "indigo" as const,
      },
      {
        label: "Active in view",
        value: activeInView,
        icon: CheckCircle2,
        tint: "emerald" as const,
      },
      {
        label: "Worksheets in view",
        value: worksheetsInView,
        icon: ClipboardList,
        tint: "violet" as const,
      },
      {
        label: "Open tasks in view",
        value: openTasksInView,
        icon: Users,
        tint: "amber" as const,
      },
    ];
  }, [filteredEntities, entities.length, worksheetStatsByEntityId]);

  const comparisonMetricRows = useMemo(() => {
    return [
      {
        label: "Legal name",
        get: (e: CrmEntityV2) => e.entityName || "—",
      },
      {
        label: "Trading name",
        get: (e: CrmEntityV2) => (e.tradingName ?? "").trim() || "—",
      },
      {
        label: "Entity type",
        get: (e: CrmEntityV2) => entityLabel(e.entityType),
      },
      {
        label: "Status",
        get: (e: CrmEntityV2) => e.status,
      },
      {
        label: "Email",
        get: (e: CrmEntityV2) => e.email?.trim() || "—",
      },
      {
        label: "ABN",
        get: (e: CrmEntityV2) => e.abn?.trim() || "—",
      },
      {
        label: "Worksheets",
        get: (e: CrmEntityV2) => String(worksheetStatsByEntityId.get(e.id)?.worksheetIds.size ?? 0),
      },
      {
        label: "Open tasks",
        get: (e: CrmEntityV2) => String(worksheetStatsByEntityId.get(e.id)?.openTasks ?? 0),
      },
    ];
  }, [worksheetStatsByEntityId]);

  const showComparisonPanel =
    viewMode === "table" && filteredEntities.length >= 2 && filteredEntities.length <= 12;

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="size-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-col">
      {/* <div className="flex flex-col gap-5 border-b border-border/50 bg-card/90 px-5 pb-6 pt-5 shadow-sm rounded-2xl backdrop-blur-sm dark:bg-slate-900/85 sm:px-6 sm:pt-6"> */}
      <div className="flex flex-col gap-5 pb-6 pt-5">
        {/* <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              CRM · Entities
            </p>
            <h1 className="mt-0.5 text-xl font-bold tracking-tight text-foreground sm:text-2xl">Entity Manager</h1>
            <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
              {linkedClientRecordId && linkedClientPayload?.record ? (
                <>
                  Comparing{" "}
                  <span className="font-semibold text-foreground">
                    {linkedClientPayload.record.clientName}
                  </span>{" "}
                  — {filteredEntities.length} linked entit
                  {filteredEntities.length === 1 ? "y" : "ies"} in view.
                </>
              ) : (
                <>
                  {filteredEntities.length} entit{filteredEntities.length === 1 ? "y" : "ies"} in view
                  {filteredEntities.length < entities.length ? ` (of ${entities.length} total)` : ""}. Use filters and
                  views to compare structure and workload.
                </>
              )}
            </p>
          </div>
        </div> */}
        <CrmStatGrid items={entityStatItems} />
        {linkedClientRecordId && linkedClientPayload?.record ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-500/25 bg-indigo-500/[0.06] px-4 py-3 text-sm dark:bg-indigo-500/[0.08]">
            <p className="text-foreground">
              <span className="font-semibold text-indigo-800 dark:text-indigo-200">Client filter:</span>{" "}
              showing entities linked to{" "}
              <span className="font-bold">{linkedClientPayload.record.clientName}</span>
            </p>
            {onClearLinkedClientFilter ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 shrink-0 rounded-xl font-semibold"
                onClick={onClearLinkedClientFilter}
              >
                Show all entities
              </Button>
            ) : null}
          </div>
        ) : null}
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between px-5 pb-6 pt-5 shadow-sm rounded-2xl backdrop-blur-sm dark:bg-slate-900/85 sm:px-6 sm:pt-6">
          {/* <div className="crm-contacts-toolbar"> */}
          <div className="flex flex-1 flex-wrap items-center gap-4">
            <CrmSearchBar
              value={search}
              onChange={setSearch}
              placeholder="Search entities, ABN, or email…"
              className="max-w-md"
              aria-label="Search entities"
            />

            <div
              className="flex items-center gap-0.5 rounded-xl border border-border/60 bg-muted/25 p-1 dark:bg-slate-900/60"
              role="tablist"
              aria-label="Entity view mode"
            >
              {(
                [
                  ["table", Table2, "Table"] as const,
                  ["grid", LayoutGrid, "Cards"] as const,
                  ["hierarchy", GitBranch, "Structure"] as const,
                  ["kanban", KanbanSquare, "Kanban"] as const,
                ] as const
              ).map(([mode, Icon, label]) => (
                <Button
                  key={mode}
                  size="sm"
                  variant={viewMode === mode ? "secondary" : "ghost"}
                  className={cn(
                    "h-9 gap-1.5 rounded-lg px-2.5 sm:px-3",
                    viewMode === mode && "bg-background shadow-sm dark:bg-slate-800",
                  )}
                  type="button"
                  title={label}
                  onClick={() => setViewMode(mode as CrmViewMode)}
                >
                  <Icon className="size-4 shrink-0" />
                  <span className="hidden text-xs font-semibold sm:inline">{label}</span>
                </Button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="w-32 shrink-0">
              <SelectField
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="h-11 rounded-xl border-border/60 bg-muted/20 font-medium dark:bg-slate-900/60"
              >
                <option value="ALL">All Status</option>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </SelectField>
            </div>
            <div className="w-36 shrink-0">
              <SelectField
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as any)}
                className="h-11 rounded-xl border-border/60 bg-muted/20 font-medium dark:bg-slate-900/60"
              >
                <option value="ALL">All Types</option>
                <option value="COMPANY">Company</option>
                <option value="INDIVIDUAL">Individual</option>
                <option value="TRUST">Trust</option>
              </SelectField>
            </div>
            {allowAddEntity && (
              <Button
                type="button"
                className="h-11 gap-2 rounded-xl bg-indigo-600 px-6 font-bold text-white shadow-lg shadow-indigo-500/20 hover:bg-indigo-700"
                onClick={() => {
                  setAddWizardParentId(null);
                  setAddWizardOpen(true);
                }}
              >
                <Plus className="size-4" /> Add Entity
              </Button>
            )}
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-auto py-4">


        {viewMode === "table" ? (
          <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-md dark:border-white/10 dark:bg-slate-900/50">
            <div className="border-b border-border/50 bg-muted/30 px-4 py-3 dark:bg-slate-900/60 sm:px-5">
              <h2 className="text-sm font-bold text-foreground">Entity directory</h2>
              <p className="text-xs text-muted-foreground">Click a row to open the full entity workspace.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[800px] text-sm">
                <thead className="sticky top-0 z-10 border-b border-border/50 bg-muted/80 backdrop-blur-md dark:bg-slate-900/90">
                  <tr>
                    <th className="px-5 py-4 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Entity</th>
                    <th className="px-5 py-4 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Type</th>
                    <th className="px-5 py-4 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Status</th>
                    <th className="px-5 py-4 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Email / ABN</th>
                    <th className="px-5 py-4 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Sheets</th>
                    <th className="px-5 py-4 text-center text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Tasks</th>
                    <th className="px-5 py-4 text-right text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/35">
                  {filteredEntities.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-24 text-center text-muted-foreground italic text-sm">No entities found matching your search.</td>
                    </tr>
                  ) : filteredEntities.map((e, rowIdx) => {
                    const stats = worksheetStatsByEntityId.get(e.id);
                    const openTasks = stats?.openTasks ?? 0;
                    return (
                      <tr
                        key={e.id}
                        role="button"
                        tabIndex={0}
                        className={cn(
                          "group cursor-pointer transition-colors hover:bg-indigo-500/[0.06] dark:hover:bg-indigo-500/10",
                          rowIdx % 2 === 1 && "bg-muted/20 dark:bg-white/[0.02]",
                        )}
                        onClick={() => {
                          setSelectedEntityId(e.id);
                          props.onViewEntity?.(e.id);
                        }}
                        onKeyDown={(ev) => {
                          if (ev.key === "Enter" || ev.key === " ") {
                            ev.preventDefault();
                            setSelectedEntityId(e.id);
                            props.onViewEntity?.(e.id);
                          }
                        }}
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500/15 to-violet-500/15 text-indigo-700 dark:text-indigo-300">
                              <Building className="size-5" />
                            </div>
                            <div className="flex min-w-0 flex-col gap-1">
                              <span className="font-semibold text-foreground">{e.entityName}</span>
                              <EditedByClientBadge
                                resourceType="entity"
                                resourceId={e.id}
                                onlyClientPortal
                                className="self-start"
                              />
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-xs font-semibold text-muted-foreground">{entityLabel(e.entityType)}</td>
                        <td className="px-5 py-4">
                          <Badge variant={e.status === "ACTIVE" ? "default" : "secondary"} className={cn(
                            "rounded-full text-[10px] font-bold uppercase px-3 py-1",
                            e.status === "ACTIVE" ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/20" : ""
                          )}>
                            {e.status}
                          </Badge>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex flex-col gap-0.5">
                            <span className="text-sm font-medium text-indigo-600 dark:text-indigo-400">{e.email || "—"}</span>
                            <span className="text-xs text-muted-foreground">{e.abn?.trim() ? e.abn : "—"}</span>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-center text-sm font-semibold tabular-nums text-foreground">{stats?.worksheetIds.size ?? 0}</td>
                        <td className="px-5 py-4 text-center">
                          <span className={cn(
                            "inline-flex items-center rounded-full px-3 py-1 text-xs font-black",
                            openTasks > 0 ? "bg-amber-500/10 text-amber-600 shadow-sm" : "text-muted-foreground/30"
                          )}>
                            {openTasks}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-right" onClick={(ev) => ev.stopPropagation()}>
                          <div className="flex justify-end items-center gap-3 opacity-100 transition-all duration-200 sm:translate-x-2 sm:opacity-0 sm:group-hover:translate-x-0 sm:group-hover:opacity-100">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-8 gap-1 px-3 text-[11px] font-bold border-indigo-200 text-indigo-700 hover:bg-indigo-50 dark:border-indigo-500/30 dark:text-indigo-300"
                              onClick={() => {
                                setSelectedEntityId(e.id);
                                props.onViewEntity?.(e.id);
                              }}
                            >
                              <Eye className="size-3" />
                              Detail
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              className="h-8 gap-1 px-3 text-[11px] font-bold"
                              onClick={() => setEditId(e.id)}
                            >
                              <Pencil className="size-3" />
                              Edit
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-8 w-8 rounded-xl hover:bg-red-50 text-red-500 dark:hover:bg-red-500/10"
                              title="Delete"
                              onClick={() => setDeleteId(e.id)}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredEntities.map((e) => {
              const stats = worksheetStatsByEntityId.get(e.id);
              return (
                <div
                  key={e.id}
                  className="group relative cursor-pointer overflow-hidden rounded-2xl border border-border/60 bg-card p-5 shadow-md transition-all hover:border-indigo-500/35 hover:shadow-lg dark:bg-slate-900/60"
                  onClick={() => {
                    setSelectedEntityId(e.id);
                    props.onViewEntity?.(e.id);
                  }}
                >
                  <div className="mb-4 flex items-start justify-between">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md">
                      <Building className="size-5" />
                    </div>
                    <Badge
                      variant={e.status === "ACTIVE" ? "default" : "secondary"}
                      className="rounded-full text-[9px] font-bold uppercase"
                    >
                      {e.status}
                    </Badge>
                  </div>
                  <h3 className="mb-1 line-clamp-2 text-base font-bold text-foreground">{e.entityName}</h3>
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">{entityLabel(e.entityType)}</p>
                  <EditedByClientBadge
                    resourceType="entity"
                    resourceId={e.id}
                    onlyClientPortal
                    className="mb-3"
                  />

                  <div className="grid grid-cols-2 gap-3 border-t border-border/50 pt-4">
                    <div>
                      <p className="mb-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Tasks</p>
                      <p className="text-lg font-bold tabular-nums text-foreground">{stats?.openTasks ?? 0}</p>
                    </div>
                    <div>
                      <p className="mb-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Sheets</p>
                      <p className="text-lg font-bold tabular-nums text-foreground">{stats?.worksheetIds.size ?? 0}</p>
                    </div>
                  </div>
                  <p className="mt-3 flex items-center gap-1 text-[11px] font-semibold text-indigo-600 opacity-0 transition-opacity group-hover:opacity-100 dark:text-indigo-400">
                    Open workspace <ArrowRight className="size-3.5" />
                  </p>
                </div>
              );
            })}
          </div>
        ) : viewMode === "hierarchy" ? (
          <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-md dark:bg-slate-900/50">
            {hierarchyLoading ? (
              <div className="flex h-96 items-center justify-center">
                <Loader2 className="size-10 animate-spin text-indigo-500" />
              </div>
            ) : (
              <div className="max-h-[min(75vh,900px)] overflow-auto">
                <CrmVisualHierarchy data={hierarchyVisualData} />
              </div>
            )}
          </div>
        ) : viewMode === "kanban" ? (
          <div className="flex gap-4 overflow-x-auto pb-2 [scrollbar-width:thin]">
            {kanbanTypeColumns.map((col) => {
              const items = filteredEntities.filter((e) => entityTypeKanbanColumn(e.entityType) === col.key);
              return (
                <div
                  key={col.key}
                  className="flex w-[min(100vw-2rem,300px)] shrink-0 flex-col overflow-hidden rounded-2xl border border-border/60 bg-muted/20 shadow-sm dark:bg-slate-900/50"
                >
                  <div className="border-b border-border/50 bg-muted/40 px-3 py-2.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground dark:bg-slate-900/80">
                    {col.label}{" "}
                    <span className="tabular-nums text-foreground">({items.length})</span>
                  </div>
                  <div className="flex max-h-[min(60vh,560px)] flex-col gap-2 overflow-y-auto p-2.5">
                    {items.length === 0 ? (
                      <p className="py-8 text-center text-xs text-muted-foreground">No entities</p>
                    ) : (
                      items.map((e) => {
                        const stats = worksheetStatsByEntityId.get(e.id);
                        return (
                          <button
                            key={e.id}
                            type="button"
                            className="rounded-xl border border-border/60 bg-card p-3 text-left shadow-sm transition-colors hover:border-indigo-500/50 hover:bg-indigo-500/[0.04] dark:bg-slate-950/60"
                            onClick={() => {
                              setSelectedEntityId(e.id);
                              props.onViewEntity?.(e.id);
                            }}
                          >
                            <p className="line-clamp-2 font-semibold text-foreground">{e.entityName}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5">
                              <Badge variant="outline" className="rounded-full px-1.5 py-0 text-[9px] font-bold uppercase">
                                {e.status}
                              </Badge>
                              <span className="text-[10px] font-bold uppercase text-muted-foreground">{entityLabel(e.entityType)}</span>
                            </div>
                            <div className="mt-2 flex gap-3 text-[11px] text-muted-foreground">
                              <span>{stats?.openTasks ?? 0} tasks</span>
                              <span>{stats?.worksheetIds.size ?? 0} sheets</span>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex h-64 items-center justify-center text-muted-foreground text-sm">
            Select a view mode above.
          </div>
        )}


        {viewMode === "table" && showComparisonPanel ? (
          <div className="mb-6 overflow-hidden rounded-2xl border border-border/60 bg-card shadow-md mt-10 dark:border-white/10 dark:bg-slate-900/50">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/50 bg-gradient-to-r from-indigo-500/10 via-transparent to-violet-500/10 px-4 py-3.5 dark:from-indigo-500/15 dark:to-violet-500/10 sm:px-5">
              <div>
                <h2 className="text-sm font-bold text-foreground">Comparison snapshot</h2>
                <p className="text-xs text-muted-foreground">
                  {filteredEntities.length} entities in current filters — scroll horizontally on small screens.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="border-b border-border/50 bg-muted/40 dark:bg-slate-900/80">
                    <th className="sticky left-0 z-20 min-w-[140px] bg-muted/95 px-4 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground backdrop-blur-sm dark:bg-slate-900/95">
                      Metric
                    </th>
                    {filteredEntities.map((e) => (
                      <th
                        key={e.id}
                        className="min-w-[160px] max-w-[220px] px-3 py-3 text-left align-bottom"
                      >
                        <span className="line-clamp-2 font-semibold text-foreground">{e.entityName}</span>
                        <span className="mt-0.5 block text-[10px] font-medium uppercase text-muted-foreground">
                          {entityLabel(e.entityType)}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {comparisonMetricRows.map((row, idx) => (
                    <tr
                      key={row.label}
                      className={cn(
                        "transition-colors hover:bg-muted/30 dark:hover:bg-white/[0.03]",
                        idx % 2 === 1 && "bg-muted/15 dark:bg-white/[0.02]",
                      )}
                    >
                      <td className="sticky left-0 z-10 border-r border-border/30 bg-card/95 px-4 py-2.5 text-xs font-semibold text-muted-foreground backdrop-blur-sm dark:bg-slate-950/95">
                        {row.label}
                      </td>
                      {filteredEntities.map((e) => (
                        <td key={e.id} className="max-w-[220px] px-3 py-2.5 text-xs font-medium text-foreground">
                          <span className="line-clamp-3 break-words">{row.get(e)}</span>
                        </td>
                      ))}
                    </tr>
                  ))}
                  <tr className="bg-muted/20 dark:bg-white/[0.04]">
                    <td className="sticky left-0 z-10 bg-muted/40 px-4 py-3 text-xs font-semibold backdrop-blur-sm dark:bg-slate-900/90">
                      Open workspace
                    </td>
                    {filteredEntities.map((e) => (
                      <td key={e.id} className="px-3 py-3">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-8 gap-1 rounded-lg border-indigo-500/30 text-[11px] font-semibold text-indigo-700 hover:bg-indigo-500/10 dark:text-indigo-300"
                          onClick={() => {
                            setSelectedEntityId(e.id);
                            props.onViewEntity?.(e.id);
                          }}
                        >
                          Details
                          <ArrowRight className="size-3.5" />
                        </Button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </div>

      {/* 3. MODALS */}
      <CrmModalShell
        open={Boolean(editId)}
        onClose={() => setEditId(null)}
        title="Edit Entity"
        subtitle="Manage registration and profile details"
        maxWidth="max-w-6xl"
      >
        {editId ? (
          <EntityEditForm
            entityId={editId}
            onClose={() => setEditId(null)}
            onSaved={() => {
              setEditId(null);
              setToast({ type: "success", text: "Entity updated" });
              void refetch();
            }}
          />
        ) : null}
      </CrmModalShell>

      <CrmModalShell
        open={addWizardOpen}
        onClose={() => setAddWizardOpen(false)}
        title="Add Entity"
        subtitle="Create a new legal entity profile"
        maxWidth="max-w-6xl"
      >
        <AddEntityWizard
          linkToClientRecordId={linkedClientRecordId}
          onCreated={() => {
            setAddWizardOpen(false);
            setToast({ type: "success", text: "Entity created" });
            void refetch();
            void queryClient.invalidateQueries({ queryKey: ["crm", "client-records"] });
            void queryClient.invalidateQueries({ queryKey: ["crm", "client-record", linkedClientRecordId] });
            props.onCreated?.();
          }}
        />
      </CrmModalShell>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onOpenChange={(open) => !open && setDeleteId(null)}
        title="Delete Entity"
        description="Are you sure? This action cannot be undone and will remove all linked data."
        variant="danger"
        onConfirm={async () => {
          if (!deleteId) return;
          try {
            await deleteEntity.mutateAsync(deleteId);
            setToast({ type: "success", text: "Entity deleted" });
            void refetch();
          } catch (e) {
            setToast({ type: "error", text: apiErrorMessage(e) });
          } finally {
            setDeleteId(null);
          }
        }}
      />

      {toast && (
        <div className="fixed bottom-8 right-8 z-[100] animate-in slide-in-from-bottom-4">
          <div className={cn(
            "rounded-2xl border px-8 py-4 text-sm font-black shadow-2xl transition-all",
            toast.type === "success" ? "bg-emerald-600 text-white border-emerald-500 shadow-emerald-500/20" : "bg-red-600 text-white border-red-500 shadow-red-500/20"
          )}>
            {toast.text}
          </div>
        </div>
      )}
    </div>
  );
}
