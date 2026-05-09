"use client";

import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useCrmEntities, useCrmHierarchy } from "@/hooks/crm/use-crm";
import { useCrmMutations } from "@/hooks/crm/use-crm";
import { useCrmStore } from "@/lib/crm/store";
import { AnimatePresence, motion } from "framer-motion";
import type { CrmEntityV2 } from "@/lib/crm/types";
import { apiErrorMessage } from "@/lib/api-client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { listClientRecords, deleteClientRecord } from "@/lib/crm/api";
import type { CrmClientRecordV2Row } from "@/lib/crm/types";
import { SelectField } from "@/components/ui/select-field";
import { Badge } from "@/components/ui/badge";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { CrmVisualHierarchy } from "@/components/crm/CrmVisualHierarchy";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { AddEntityWizard } from "@/components/crm/AddEntityWizard";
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
  Building,
  Mail,
  Phone,
  Briefcase,
  ExternalLink,
  MoreVertical,
  UserCog,
  Lock,
} from "lucide-react";
import { ClientRecordManager } from "@/components/crm/ClientRecordManager";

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
  const [manageClientId, setManageClientId] = useState<string | null>(null);
  const [addWizardOpen, setAddWizardOpen] = useState(false);
  const [addWizardParentId, setAddWizardParentId] = useState<string | null>(null);
  const [addWizardLinkToClientId, setAddWizardLinkToClientId] = useState<string | null>(null);
  const tableBodyRef = useRef<HTMLTableSectionElement>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [stars, setStars] = useState<Set<string>>(() => readJsonSet(STAR_KEY));
  const [workspaceOn, setWorkspaceOn] = useState<Record<string, boolean>>(() => readWorkspaceMap());
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(() => new Set());
  const [expandedHierarchyRows, setExpandedHierarchyRows] = useState<Set<string>>(() => new Set());
  const [expandedClientRows, setExpandedClientRows] = useState<Set<string>>(() => new Set());

  const { data: clientRecordsData, refetch: refetchClients } = useQuery({
    queryKey: ["crm", "client-records"],
    queryFn: listClientRecords,
  });
  const clientRecords = (clientRecordsData?.rows ?? []) as CrmClientRecordV2Row[];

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
  
  // Unified table view: Parents are Client Records, children are their Entities
  const tableData = useMemo(() => {
    // We want a list that includes:
    // 1. Client Records (as parents)
    // 2. Standalone Entities (no client record link)
    
    // First, map entities to their client records
    const entitiesByClientId = new Map<string, CrmEntityV2[]>();
    const standaloneEntities: CrmEntityV2[] = [];
    const linkedEntityIds = new Set<string>();
    
    // 1. Group visible entities by their parent client records
    for (const cr of clientRecords) {
      const links = cr.entityLinks ?? [];
      const ids = new Set(links.map((l) => l.entity.id));
      if (cr.primaryEntityId?.trim()) ids.add(cr.primaryEntityId.trim());
      const linked = entities.filter((e) => ids.has(e.id));
      entitiesByClientId.set(cr.id, linked);
      linked.forEach((e) => linkedEntityIds.add(e.id));
    }
    
    // 2. Identify standalone entities
    for (const e of entities) {
      if (!linkedEntityIds.has(e.id)) standaloneEntities.push(e);
    }
    
    // 3. Filter client records to show:
    //    - Those matching 'q' in their name
    //    - Those containing at least one visible (filtered) entity
    const lowerQ = q.trim().toLowerCase();
    const finalClientRecords = clientRecords.filter(cr => {
      const matchesName = (cr.clientName ?? "").toLowerCase().includes(lowerQ);
      const hasVisibleEntities = (entitiesByClientId.get(cr.id)?.length ?? 0) > 0;
      return matchesName || hasVisibleEntities;
    });
    
    return {
      clientRecords: finalClientRecords,
      entitiesByClientId,
      standaloneEntities
    };
  }, [clientRecords, entities, q]);

  return (
    <div className="crm-surface">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border px-4 py-3 dark:border-white/[0.08]">
        <div>
          <h2 className="text-base font-medium text-foreground">Entities</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Each row is a legal entity. Use <strong>By Client</strong> to group by client record.
          </p>
        </div>
      </div>

      <div className="sticky top-0 z-30 border-b border-border/70 bg-background/95 px-4 py-3 backdrop-blur-md dark:border-white/[0.07] dark:bg-neutral-950/90">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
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
          <div className="flex max-w-full flex-wrap items-center gap-0.5 overflow-x-auto rounded-lg border border-border bg-muted/40 p-0.5 dark:border-white/[0.09] dark:bg-slate-900/80">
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
                className="shrink-0 gap-1 text-xs"
                title={label}
                onClick={() => setViewMode(mode)}
              >
                <Icon className="size-3.5" />
                <span className="hidden sm:inline">{label}</span>
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-9 w-full min-w-[180px] max-w-xs text-xs dark:border-white/12 dark:bg-neutral-950/80 dark:text-foreground"
            placeholder="Search by name…"
          />
          <SelectField
            className="h-9 w-[140px] shrink-0 text-xs dark:border-white/12 dark:bg-neutral-950/80"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "ALL" | "ACTIVE" | "INACTIVE")}
          >
            <option value="ALL">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </SelectField>
          <SelectField
            className="h-9 w-[140px] shrink-0 text-xs dark:border-white/12 dark:bg-neutral-950/80"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as typeof typeFilter)}
          >
            <option value="ALL">All types</option>
            <option value="COMPANY">Company</option>
            <option value="INDIVIDUAL">Individual</option>
            <option value="TRUST">Trust</option>
          </SelectField>
          <div className="hidden h-6 w-px bg-border/50 sm:block dark:bg-white/10" />
          <div className="flex shrink-0 gap-1 rounded-lg border border-border/40 bg-muted/30 p-1 dark:border-white/10">
            <Button
              size="sm"
              variant={viewMode === "table" ? "secondary" : "ghost"}
              className="h-7 gap-1 px-2 text-[11px]"
              onClick={() => setViewMode("table")}
            >
              <LayoutList className="size-3" />
              Table
            </Button>
            <Button
              size="sm"
              variant={viewMode === "hierarchy" ? "secondary" : "ghost"}
              className="h-7 gap-1 px-2 text-[11px]"
              onClick={() => setViewMode("hierarchy")}
            >
              <GitFork className="size-3" />
              Hierarchy
            </Button>
            <Button
              size="sm"
              variant={viewMode === "card" ? "secondary" : "ghost"}
              className="h-7 gap-1 px-2 text-[11px]"
              onClick={() => setViewMode("card")}
            >
              <Grid2X2 className="size-3" />
              Cards
            </Button>
          </div>
        </div>
      </div>

      <div className="space-y-3 p-4">
        {viewMode === "grouped" && (
          <div className="grid gap-6 sm:grid-cols-1 lg:grid-cols-2 xl:grid-cols-2">
            {tableData.clientRecords.length === 0 ? (
              <div className="col-span-full py-20 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <Users className="size-6 text-muted-foreground" />
                </div>
                <h3 className="mt-4 text-sm font-semibold">No clients found</h3>
                <p className="mt-1 text-xs text-muted-foreground">Try adjusting your search or filters.</p>
              </div>
            ) : tableData.clientRecords.map((cr) => {
              const expanded = expandedGroups.has(cr.id);
              const entitiesInGroup = tableData.entitiesByClientId.get(cr.id) ?? [];
              const initials = cr.clientName
                .split(/\s+/)
                .map((w) => w[0])
                .join("")
                .slice(0, 2)
                .toUpperCase() || "?";
              
              return (
                <motion.div
                  key={cr.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="group relative flex flex-col overflow-hidden rounded-[24px] border border-border/60 bg-white shadow-sm transition-all hover:border-indigo-500/30 hover:shadow-xl hover:shadow-indigo-500/5 dark:border-white/10 dark:bg-neutral-950/80"
                >
                  {/* Client Header Card */}
                  <div className="relative p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <div className="relative">
                          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-bold text-white shadow-lg shadow-indigo-500/20">
                            {initials}
                          </div>
                          <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-emerald-500 text-white dark:border-neutral-950">
                            <Star className="size-3 fill-current" />
                          </div>
                        </div>
                        <div>
                          <h3 className="text-base font-bold tracking-tight text-foreground">{cr.clientName}</h3>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1">
                              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px] font-bold">{cr.clientStatus}</Badge>
                            </span>
                            <span className="flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400">
                              <Building className="size-3" /> {entitiesInGroup.length} {entitiesInGroup.length === 1 ? "Entity" : "Entities"}
                            </span>
                          </div>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-9 w-9 rounded-xl hover:bg-indigo-500/10 hover:text-indigo-600"
                          onClick={() => {
                            setExpandedGroups((prev) => {
                              const next = new Set(prev);
                              if (next.has(cr.id)) next.delete(cr.id);
                              else next.add(cr.id);
                              return next;
                            });
                          }}
                        >
                          {expanded ? <ChevronDown className="size-5" /> : <ChevronRight className="size-5" />}
                        </Button>
                      </div>
                    </div>

                    <div className="mt-6 flex items-center gap-2">
                      <Button
                        size="sm"
                        className="h-9 flex-1 gap-2 rounded-xl bg-indigo-600 font-semibold text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700"
                        onClick={() => {
                          setAddWizardParentId(null);
                          setAddWizardLinkToClientId(cr.id);
                          setAddWizardOpen(true);
                        }}
                      >
                        <Plus className="size-4" /> Add Entity
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-xl gap-2 font-semibold"
                        onClick={() => setManageClientId(cr.id)}
                      >
                        <Briefcase className="size-4" /> Client Profile
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-xl gap-2 font-semibold border-indigo-500/20 hover:bg-indigo-500/10 hover:text-indigo-600"
                        onClick={() => {
                          setManageClientId(cr.id);
                        }}
                      >
                        <UserCog className="size-4" /> Manage Group
                      </Button>
                    </div>
                  </div>

                  {/* Nested Entities */}
                  <AnimatePresence>
                    {expanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: "easeInOut" }}
                        className="overflow-hidden border-t border-border/40 bg-muted/20 dark:border-white/5 dark:bg-white/5"
                      >
                        <div className="p-4 space-y-3">
                          {entitiesInGroup.length === 0 ? (
                            <div className="py-8 text-center text-xs italic text-muted-foreground">
                              No entities linked to this group yet.
                            </div>
                          ) : entitiesInGroup.map((entity) => {
                            const openTasks = worksheetStatsByEntityId.get(entity.id)?.openTasks ?? 0;
                            return (
                              <div
                                key={entity.id}
                                onClick={() => { setSelectedEntityId(entity.id); props.onViewEntity?.(entity.id); }}
                                className="group/entity cursor-pointer flex items-center justify-between gap-4 rounded-2xl border border-border/40 bg-white p-3.5 transition-all hover:border-indigo-500/40 hover:shadow-md dark:border-white/5 dark:bg-neutral-900/50"
                              >
                                <div className="flex items-center gap-3">
                                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 group-hover/entity:bg-indigo-600 group-hover/entity:text-white transition-colors">
                                    <Building className="size-5" />
                                  </div>
                                  <div>
                                    <p className="text-sm font-bold text-foreground">{entity.entityName}</p>
                                    <div className="mt-0.5 flex items-center gap-2">
                                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">{entity.entityType}</span>
                                      <span className="h-1 w-1 rounded-full bg-border" />
                                      <span className={cn(
                                        "text-[10px] font-bold uppercase tracking-wider",
                                        entity.status === "ACTIVE" ? "text-emerald-500" : "text-muted-foreground"
                                      )}>
                                        {entity.status}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                                
                                <div className="flex items-center gap-3">
                                  {openTasks > 0 && (
                                    <div className="flex items-center gap-1 rounded-lg bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-600">
                                      <RefreshCw className="size-3 animate-spin-slow" /> {openTasks} Tasks
                                    </div>
                                  )}
                                  <ChevronRight className="size-4 text-muted-foreground transition-transform group-hover/entity:translate-x-1" />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>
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
                <col className="w-[140px]" />
                <col className="w-[120px]" />
                <col className="w-[130px]" />
              </colgroup>
              <thead className="sticky top-0 z-10 bg-muted/80 text-left text-xs font-semibold uppercase tracking-wide text-muted-foreground backdrop-blur-sm dark:bg-neutral-900/95 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Legal Entity</th>
                  <th className="px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Group</th>
                  <th className="px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Status</th>
                  <th className="px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Type</th>
                  <th className="px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Live</th>
                  <th className="px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">WS</th>
                  <th className="px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Tasks</th>
                  <th className="px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Email</th>
                  <th className="px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Phone</th>
                  <th className="px-3 py-3 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">ABN</th>
                  <th className="px-3 py-3 text-right text-[10px] font-bold uppercase tracking-widest text-muted-foreground/70">Actions</th>
                </tr>
              </thead>
              <tbody ref={tableBodyRef}>
                {tableData.clientRecords.length === 0 && tableData.standaloneEntities.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-20 text-center">
                      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-muted/50">
                        <Users className="size-6 text-muted-foreground/40" />
                      </div>
                      <p className="mt-4 text-sm font-semibold text-foreground">No records found</p>
                      <p className="text-xs text-muted-foreground">Adjust your filters or add a new client.</p>
                    </td>
                  </tr>
                ) : (
                  <>
                    {/* Render Client Records (Groups) */}
                    {tableData.clientRecords.map((cr) => {
                      const isOpen = expandedClientRows.has(cr.id);
                      const nested = tableData.entitiesByClientId.get(cr.id) ?? [];
                      return (
                        <Fragment key={cr.id}>
                          <tr className="group/client bg-indigo-50/30 hover:bg-indigo-50/60 dark:bg-indigo-500/[0.03] dark:hover:bg-indigo-500/[0.06] border-b border-indigo-100/50 dark:border-indigo-500/10">
                            <td className="px-3 py-3" colSpan={2}>
                              <div className="flex items-center gap-3">
                                <button
                                  onClick={() => setExpandedClientRows(prev => {
                                    const next = new Set(prev);
                                    if (next.has(cr.id)) next.delete(cr.id); else next.add(cr.id);
                                    return next;
                                  })}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-indigo-200 bg-white text-indigo-600 shadow-sm transition-transform hover:scale-105 dark:border-indigo-500/30 dark:bg-neutral-900 dark:text-indigo-400"
                                >
                                  {isOpen ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
                                </button>
                                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/20">
                                  <Users className="size-5" />
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-bold tracking-tight text-foreground">{cr.clientName}</p>
                                  <p className="text-[10px] font-bold uppercase tracking-widest text-indigo-600/70 dark:text-indigo-400/70">Client Group · {nested.length} Entities</p>
                                </div>
                              </div>
                            </td>
                            <td className="px-3 py-3">
                              <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20 text-[10px] font-bold">{cr.clientStatus}</Badge>
                            </td>
                            <td className="px-3 py-3 text-[11px] font-medium text-muted-foreground">{cr.clientType}</td>
                            <td className="px-3 py-3" colSpan={6}></td>
                            <td className="px-3 py-3 text-right">
                              <div className="flex justify-end gap-1">
                                <Button size="icon" variant="ghost" className="size-8 rounded-lg hover:bg-indigo-500/10" title="Add Entity to Group" onClick={() => { setAddWizardParentId(null); setAddWizardLinkToClientId(cr.id); setAddWizardOpen(true); }}>
                                  <Plus className="size-4 text-indigo-600" />
                                </Button>
                                <Button size="icon" variant="ghost" className="size-8 rounded-lg hover:bg-indigo-500/10" title="Manage Client Group" onClick={() => setManageClientId(cr.id)}>
                                  <UserCog className="size-4 text-indigo-600" />
                                </Button>
                                <Button size="icon" variant="ghost" className="size-8 rounded-lg hover:bg-red-500/10" onClick={() => {
                                  if (confirm("Delete this entire client group?")) {
                                    void deleteClientRecord(cr.id).then(() => refetchClients());
                                  }
                                }}>
                                  <Trash2 className="size-4 text-red-500" />
                                </Button>
                              </div>
                            </td>
                          </tr>
                          
                          {/* Render Nested Entities */}
                          {isOpen && (
                            <>
                              {nested.length === 0 ? (
                                <tr>
                                  <td colSpan={11} className="bg-indigo-50/10 py-3 pl-16 text-xs italic text-muted-foreground dark:bg-white/[0.01]">
                                    No entities linked to this group yet.
                                  </td>
                                </tr>
                              ) : (
                                nested.map((e) => {
                                  const wsStats = worksheetStatsByEntityId.get(e.id);
                                  const wsCount = wsStats?.worksheetIds.size ?? 0;
                                  const openTaskCount = wsStats?.openTasks ?? 0;
                                  const ws = workspaceOn[e.id] ?? true;
                                  const contacts = (e as any).contacts ?? [];
                                  const primary = contacts.find((c: any) => c.isPrimaryContact) ?? contacts[0] ?? null;
                                  const phone = primary?.phone ?? e.phone ?? "";
                                  return (
                                    <tr key={e.id} className="group/entity border-b border-border/40 transition-colors hover:bg-muted/30 dark:border-white/[0.04] dark:hover:bg-white/[0.02]">
                                      <td className="py-2.5 pl-14 pr-3">
                                        <div className="flex items-center gap-3">
                                          <div className="h-4 w-px bg-indigo-200/50 dark:bg-indigo-500/20" />
                                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-500/10 text-slate-600 dark:bg-slate-500/20 dark:text-slate-400">
                                            <Building className="size-4" />
                                          </div>
                                          <p className="text-[13px] font-semibold text-foreground truncate">{e.entityName}</p>
                                        </div>
                                      </td>
                                      <td className="px-3 py-2.5 text-[11px] text-muted-foreground truncate">{cr.clientName}</td>
                                      <td className="px-3 py-2.5">
                                        <Badge className={cn("text-[10px] px-2 py-0.5", e.status === "ACTIVE" ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground")}>
                                          {e.status}
                                        </Badge>
                                      </td>
                                      <td className="px-3 py-2.5 text-[11px] font-medium text-muted-foreground">{entityLabel(e.entityType)}</td>
                                      <td className="px-3 py-2.5">
                                        <button onClick={() => toggleWorkspace(e.id, !ws)} className={cn("relative inline-flex h-5 w-9 rounded-full transition", ws ? "bg-indigo-500" : "bg-muted")}>
                                          <span className={cn("inline-block size-4 translate-y-0.5 rounded-full bg-white transition", ws ? "translate-x-4" : "translate-x-0.5")} />
                                        </button>
                                      </td>
                                      <td className="px-3 py-2.5 tabular-nums font-bold text-foreground">{wsCount}</td>
                                      <td className="px-3 py-2.5 tabular-nums">
                                        <span className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-bold", openTaskCount > 0 ? "bg-amber-500/10 text-amber-600" : "text-muted-foreground/40")}>
                                          {openTaskCount}
                                        </span >
                                      </td>
                                      <td className="px-3 py-2.5">
                                        <p className="text-[11px] text-indigo-600 truncate dark:text-indigo-400">{e.email || "—"}</p>
                                      </td>
                                      <td className="px-3 py-2.5">
                                        <p className="text-[11px] text-muted-foreground truncate">{phone || "—"}</p>
                                      </td>
                                      <td className="px-3 py-2.5">
                                        <p className="text-[11px] text-muted-foreground truncate">{e.abn || "—"}</p>
                                      </td>
                                      <td className="px-3 py-2.5 text-right">
                                        <div className="flex justify-end gap-1">
                                          <Button size="icon" variant="ghost" className="size-7 hover:bg-indigo-500/10" title="Manage Client Group" onClick={(ev) => { ev.stopPropagation(); setManageClientId(cr.id); }}>
                                            <UserCog className="size-3.5 text-indigo-600" />
                                          </Button>
                                          <Button size="icon" variant="ghost" className="size-7" onClick={() => props.onViewEntity?.(e.id)}><Eye className="size-3.5" /></Button>
                                          <Button size="icon" variant="ghost" className="size-7" onClick={() => setEditId(e.id)}><Pencil className="size-3.5" /></Button>
                                          <Button size="icon" variant="ghost" className="size-7 text-red-500" onClick={() => setDeleteId(e.id)}><Trash2 className="size-3.5" /></Button>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </>
                          )}
                        </Fragment>
                      );
                    })}

                    {/* Render Standalone Entities */}
                    {tableData.standaloneEntities.length > 0 && (
                      <>
                        <tr className="bg-muted/10 border-y border-border/40">
                          <td colSpan={11} className="px-4 py-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/60">Standalone Entities (No Group)</td>
                        </tr>
                        {tableData.standaloneEntities.map((e) => {
                          const wsStats = worksheetStatsByEntityId.get(e.id);
                          const wsCount = wsStats?.worksheetIds.size ?? 0;
                          const openTaskCount = wsStats?.openTasks ?? 0;
                          const ws = workspaceOn[e.id] ?? true;
                          const contacts = (e as any).contacts ?? [];
                          const primary = contacts.find((c: any) => c.isPrimaryContact) ?? contacts[0] ?? null;
                          const phone = primary?.phone ?? e.phone ?? "";
                          return (
                            <tr key={e.id} className="group/standalone border-b border-border/40 transition-colors hover:bg-muted/30 dark:border-white/[0.04] dark:hover:bg-white/[0.02]">
                              <td className="px-3 py-3">
                                <div className="flex items-center gap-3">
                                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-500/10 text-slate-600 dark:bg-slate-500/20 dark:text-slate-400">
                                    <Building className="size-5" />
                                  </div>
                                  <p className="text-sm font-bold text-foreground truncate">{e.entityName}</p>
                                </div>
                              </td>
                              <td className="px-3 py-3" colSpan={1}></td>
                              <td className="px-3 py-3">
                                <Badge className={cn("text-[10px]", e.status === "ACTIVE" ? "bg-emerald-500/10 text-emerald-600" : "bg-muted text-muted-foreground")}>
                                  {e.status}
                                </Badge>
                              </td>
                              <td className="px-3 py-3 text-[11px] font-medium text-muted-foreground">{entityLabel(e.entityType)}</td>
                              <td className="px-3 py-3">
                                <button onClick={() => toggleWorkspace(e.id, !ws)} className={cn("relative inline-flex h-5 w-9 rounded-full transition", ws ? "bg-indigo-500" : "bg-muted")}>
                                  <span className={cn("inline-block size-4 translate-y-0.5 rounded-full bg-white transition", ws ? "translate-x-4" : "translate-x-0.5")} />
                                </button>
                              </td>
                              <td className="px-3 py-3 tabular-nums font-bold text-foreground">{wsCount}</td>
                              <td className="px-3 py-3 tabular-nums">
                                <span className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-bold", openTaskCount > 0 ? "bg-amber-500/10 text-amber-600" : "text-muted-foreground/40")}>
                                  {openTaskCount}
                                </span>
                              </td>
                              <td className="px-3 py-3">
                                <p className="text-[11px] text-indigo-600 truncate dark:text-indigo-400">{e.email || "—"}</p>
                              </td>
                              <td className="px-3 py-3">
                                <p className="text-[11px] text-muted-foreground truncate">{phone || "—"}</p>
                              </td>
                              <td className="px-3 py-3">
                                <p className="text-[11px] text-muted-foreground truncate">{e.abn || "—"}</p>
                              </td>
                              <td className="px-3 py-3 text-right">
                                <div className="flex justify-end gap-1">
                                  <Button size="icon" variant="ghost" className="size-8" title="View Details" onClick={() => props.onViewEntity?.(e.id)}><Eye className="size-4" /></Button>
                                  <Button size="icon" variant="ghost" className="size-8" title="Edit Entity" onClick={() => setEditId(e.id)}><Pencil className="size-4" /></Button>
                                  <Button size="icon" variant="ghost" className="size-8 text-red-500" title="Delete" onClick={() => setDeleteId(e.id)}><Trash2 className="size-4" /></Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </>
                    )}
                  </>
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
            <CrmVisualHierarchy
              data={{
                ...(hierarchy ?? {}),
                entities,
                hierarchyEntities: (hierarchy as { entities?: CrmEntityV2[] } | undefined)?.entities,
                clientGroups: tableData.clientRecords,
              }}
            />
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
          title="Add Entity"
          subtitle="Register a new legal/business entity"
          maxWidth="max-w-6xl"
          bodyClassName="max-h-[85vh] space-y-3"
          panelClassName="shadow-[0_25px_80px_-20px_rgba(67,56,202,0.35)] ring-1 ring-indigo-500/10 dark:shadow-[0_25px_80px_-20px_rgba(0,0,0,0.65)]"
        >
          {addWizardOpen ? (
            <AddEntityWizard
              seedParentEntityId={addWizardParentId}
              linkToClientRecordId={addWizardLinkToClientId}
              onCreated={(opts) => {
                if (!opts?.keepOpen) {
                  setAddWizardOpen(false);
                  setAddWizardParentId(null);
                  setAddWizardLinkToClientId(null);
                }
                void refetch();
                void refetchClients();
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
      <CrmModalShell
        open={!!manageClientId}
        onClose={() => setManageClientId(null)}
        title="Manage Client Group"
        subtitle="Manage legal entities, ownership structures, and portal access for this client."
        maxWidth="max-w-6xl"
      >
        {manageClientId && (
          <div className="py-4">
            <ClientRecordManager filterByRecordId={manageClientId} />
          </div>
        )}
      </CrmModalShell>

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
