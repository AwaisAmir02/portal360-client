"use client";

import { useEffect, useMemo, useRef, useState, Fragment } from "react";
import {
  useCrmEntities,
  useCrmMutations,
  useCrmHierarchy,
} from "@/hooks/crm/use-crm";
import { apiErrorMessage } from "@/lib/api-client";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import { useTasksListQuery } from "@/hooks/use-tasks-list";
import { cn } from "@/lib/utils";
import { useCrmStore } from "@/lib/crm/store";
import { AddEntityWizard } from "@/components/crm/AddEntityWizard";
import { EntityEditForm } from "@/components/crm/EntityEditForm";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { CrmVisualHierarchy } from "@/components/crm/CrmVisualHierarchy";
import { ClientRecordManager } from "@/components/crm/ClientRecordManager";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Building,
  ChevronDown,
  ChevronRight,
  Eye,
  LayoutList,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Table2,
  Trash2,
  Users,
  Grid2X2,
  KanbanSquare,
  Briefcase,
  UserCog,
  Star,
  Loader2,
  LayoutGrid,
} from "lucide-react";
import type { CrmEntityV2 } from "@/lib/crm/types";
import { useQuery } from "@tanstack/react-query";
import { listClientRecords } from "@/lib/crm/api";

function useCrmClientRecords() {
  return useQuery({
    queryKey: ["crm", "client-records"],
    queryFn: listClientRecords,
  });
}

function entityLabel(t: string) {
  if (t === "INDIVIDUAL") return "Individual";
  if (t === "TRUST") return "Trust";
  if (t === "COMPANY") return "Company";
  return t;
}

export function EntityManager(props: { onViewEntity?: (id: string) => void; allowAddEntity?: boolean }) {
  const { viewMode, setViewMode, setSelectedEntityId } = useCrmStore();
  const { data: session } = usePortalSession();
  const { role } = derivePortalLabels(session);
  const isStaff = role === "USER" || role === "ADMIN";
  const { allowAddEntity = isStaff } = props;

  const { data: entitiesData, isLoading, refetch } = useCrmEntities();
  const { data: clientsData, refetch: refetchClients } = useCrmClientRecords();
  const { data: worksheets = [] } = useWorksheetsListQuery();
  const { data: allTasks = [] } = useTasksListQuery();
  const { data: hierarchy } = useCrmHierarchy();
  const { deleteEntity } = useCrmMutations();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">("ALL");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "COMPANY" | "INDIVIDUAL" | "TRUST">("ALL");
  const [editId, setEditId] = useState<string | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [addWizardOpen, setAddWizardOpen] = useState(false);
  const [addWizardParentId, setAddWizardParentId] = useState<string | null>(null);
  const [manageClientId, setManageClientId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const entities = useMemo(() => entitiesData?.rows ?? [], [entitiesData]);
  const filteredEntities = useMemo(() => {
    return entities.filter((e) => {
      const matchesSearch = e.entityName.toLowerCase().includes(search.toLowerCase()) || 
                           (e.abn && e.abn.includes(search)) ||
                           (e.email && e.email.toLowerCase().includes(search.toLowerCase()));
      const matchesStatus = statusFilter === "ALL" || e.status === statusFilter;
      const matchesType = typeFilter === "ALL" || e.entityType === typeFilter;
      return matchesSearch && matchesStatus && matchesType;
    });
  }, [entities, search, statusFilter, typeFilter]);

  const worksheetStatsByEntityId = useMemo(() => {
    const map = new Map<string, { worksheetIds: Set<string>; openTasks: number }>();
    for (const w of worksheets) {
      if (!w.entityId) continue;
      if (!map.has(w.entityId)) map.set(w.entityId, { worksheetIds: new Set(), openTasks: 0 });
      map.get(w.entityId)!.worksheetIds.add(w.id);
    }
    for (const t of allTasks) {
      const ws = worksheets.find((w) => w.id === t.worksheetId);
      if (ws?.entityId && t.status !== "COMPLETED") {
        if (!map.has(ws.entityId)) map.set(ws.entityId, { worksheetIds: new Set(), openTasks: 0 });
        map.get(ws.entityId)!.openTasks++;
      }
    }
    return map;
  }, [worksheets, allTasks]);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="size-8 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background/50">
      {/* 1. TOOLBAR */}
      <div className="flex flex-col gap-4 border-b border-border/40 bg-white dark:bg-slate-900/50 p-6 xl:flex-row xl:items-center xl:justify-between shadow-sm">
        <div className="flex flex-1 items-center gap-4">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search entities, ABN, or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 pl-10 rounded-xl border-border/60 bg-background/50 focus:ring-indigo-500/20 text-sm"
            />
          </div>
          
          {/* VIEW SWITCHER */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-muted/30 border border-border/60">
            <Button
              size="sm"
              variant={viewMode === "table" ? "secondary" : "ghost"}
              className="h-9 w-9 p-0 rounded-lg"
              onClick={() => setViewMode("table")}
            >
              <Table2 className="size-4" />
            </Button>
            <Button
              size="sm"
              variant={viewMode === "grid" ? "secondary" : "ghost"}
              className="h-9 w-9 p-0 rounded-lg"
              onClick={() => setViewMode("grid")}
            >
              <LayoutGrid className="size-4" />
            </Button>
            <Button
              size="sm"
              variant={viewMode === "kanban" ? "secondary" : "ghost"}
              className="h-9 w-9 p-0 rounded-lg"
              onClick={() => setViewMode("kanban")}
            >
              <KanbanSquare className="size-4" />
            </Button>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl border border-border/60 bg-muted/20">
            {["ALL", "ACTIVE", "INACTIVE"].map((s) => (
              <Button
                key={s}
                size="sm"
                variant={statusFilter === s ? "secondary" : "ghost"}
                className="h-8 px-4 text-xs font-bold transition-all"
                onClick={() => setStatusFilter(s as any)}
              >
                {s === "ALL" ? "All" : s}
              </Button>
            ))}
          </div>
          {allowAddEntity && (
            <Button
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

      {/* 2. MAIN CONTENT AREA */}
      <div className="flex-1 overflow-auto p-6">
        {viewMode === "table" ? (
          <div className="overflow-hidden rounded-[24px] border border-border/60 bg-white dark:bg-slate-900/40 shadow-xl shadow-indigo-500/5">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 border-b border-border/40">
                <tr>
                  <th className="px-6 py-5 text-left text-xs font-black uppercase tracking-widest text-muted-foreground/60">Entity Name</th>
                  <th className="px-6 py-5 text-left text-xs font-black uppercase tracking-widest text-muted-foreground/60">Type</th>
                  <th className="px-6 py-5 text-left text-xs font-black uppercase tracking-widest text-muted-foreground/60">Status</th>
                  <th className="px-6 py-5 text-left text-xs font-black uppercase tracking-widest text-muted-foreground/60">Email / ABN</th>
                  <th className="px-6 py-5 text-center text-xs font-black uppercase tracking-widest text-muted-foreground/60">Worksheets</th>
                  <th className="px-6 py-5 text-center text-xs font-black uppercase tracking-widest text-muted-foreground/60">Tasks</th>
                  <th className="px-6 py-5 text-right text-xs font-black uppercase tracking-widest text-muted-foreground/60">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {filteredEntities.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-24 text-center text-muted-foreground italic text-sm">No entities found matching your search.</td>
                  </tr>
                ) : filteredEntities.map((e) => {
                  const stats = worksheetStatsByEntityId.get(e.id);
                  const openTasks = stats?.openTasks ?? 0;
                  return (
                    <tr key={e.id} className="group hover:bg-indigo-50/30 dark:hover:bg-indigo-500/5 transition-colors">
                      <td className="px-6 py-5">
                        <div className="flex items-center gap-4">
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/10 text-indigo-600 shadow-sm">
                            <Building className="size-5" />
                          </div>
                          <span className="font-bold text-foreground text-sm">{e.entityName}</span>
                        </div>
                      </td>
                      <td className="px-6 py-5 text-xs font-bold text-muted-foreground/80">{entityLabel(e.entityType)}</td>
                      <td className="px-6 py-5">
                        <Badge variant={e.status === "ACTIVE" ? "default" : "secondary"} className={cn(
                          "rounded-full text-[10px] font-bold uppercase px-3 py-1",
                          e.status === "ACTIVE" ? "bg-emerald-500/10 text-emerald-700 border-emerald-500/20" : ""
                        )}>
                          {e.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-5">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-sm font-semibold text-indigo-600">{e.email || "—"}</span>
                          <span className="text-xs text-muted-foreground font-medium">{e.abn || "No ABN"}</span>
                        </div>
                      </td>
                      <td className="px-6 py-5 text-center font-black text-foreground text-sm">{stats?.worksheetIds.size ?? 0}</td>
                      <td className="px-6 py-5 text-center">
                        <span className={cn(
                          "inline-flex items-center rounded-full px-3 py-1 text-xs font-black",
                          openTasks > 0 ? "bg-amber-500/10 text-amber-600 shadow-sm" : "text-muted-foreground/30"
                        )}>
                          {openTasks}
                        </span>
                      </td>
                      <td className="px-6 py-5 text-right">
                        <div className="flex justify-end items-center gap-3 opacity-0 group-hover:opacity-100 transition-all duration-200 translate-x-2 group-hover:translate-x-0">
                          <Button
                            size="sm"
                            variant="default"
                            className="h-9 rounded-xl px-5 text-xs font-black bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/20"
                            onClick={() => {
                              setSelectedEntityId(e.id);
                              props.onViewEntity?.(e.id);
                            }}
                          >
                            Open Details
                          </Button>
                          <Button size="icon" variant="ghost" className="h-9 w-9 rounded-xl hover:bg-indigo-50 dark:hover:bg-indigo-500/10" title="Edit" onClick={() => setEditId(e.id)}>
                            <Pencil className="size-4 text-muted-foreground" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-9 w-9 rounded-xl hover:bg-red-50 text-red-500 dark:hover:bg-red-500/10" title="Delete" onClick={() => setDeleteId(e.id)}>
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
        ) : viewMode === "grid" ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filteredEntities.map((e) => {
              const stats = worksheetStatsByEntityId.get(e.id);
              return (
                <div key={e.id} className="group relative rounded-[32px] border border-border/60 bg-white dark:bg-slate-900/40 p-6 shadow-xl shadow-indigo-500/5 hover:shadow-indigo-500/10 transition-all cursor-pointer" onClick={() => { setSelectedEntityId(e.id); props.onViewEntity?.(e.id); }}>
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-500/20">
                      <Building className="size-6" />
                    </div>
                    <Badge variant={e.status === "ACTIVE" ? "default" : "secondary"} className="rounded-full text-[9px] font-black uppercase">{e.status}</Badge>
                  </div>
                  <h3 className="text-lg font-black text-foreground mb-1 line-clamp-1">{e.entityName}</h3>
                  <p className="text-xs font-bold text-muted-foreground mb-4">{entityLabel(e.entityType)}</p>
                  
                  <div className="grid grid-cols-2 gap-4 pt-4 border-t border-border/40">
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 mb-0.5">Tasks</p>
                      <p className="text-xl font-black text-foreground">{stats?.openTasks ?? 0}</p>
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-muted-foreground/60 mb-0.5">Worksheets</p>
                      <p className="text-xl font-black text-foreground">{stats?.worksheetIds.size ?? 0}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex h-64 items-center justify-center text-muted-foreground italic text-lg">
            Kanban view is coming soon... Use Table or Grid for now.
          </div>
        )}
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
          onCreated={(entity) => {
            setAddWizardOpen(false);
            setToast({ type: "success", text: `Entity ${entity.entityName} created` });
            void refetch();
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
