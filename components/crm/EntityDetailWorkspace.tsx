"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  useCrmEntityBillingSummary,
  useCrmEntityDetail,
  useCrmEntities,
  useCrmMutations,
  useCrmTimeline,
} from "@/hooks/crm/use-crm";
import { apiErrorMessage } from "@/lib/api-client";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import { useCreateWorksheetMutation } from "@/hooks/use-create-worksheet";
import { useCreateTaskMutation } from "@/hooks/use-create-task";
import { useTasksListQuery, type ApiTaskRow } from "@/hooks/use-tasks-list";
import { getApiTaskPriorityPresentation, getApiTaskStatusPresentation } from "@/lib/api-task-display";
import type { CrmTimelineItem } from "@/lib/crm/types";
import { cn } from "@/lib/utils";
import { useCrmStore } from "@/lib/crm/store";
import { AddClientWizard } from "@/components/crm/AddClientWizard";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { CrmProtectedFieldInline } from "@/components/crm/CrmProtectedFieldInline";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { EntityManager } from "@/components/crm/EntityManager";
import { VerificationPanel } from "@/components/crm/VerificationPanel";
import { Button } from "@/components/ui/button";
import {
  AlertTriangle,
  BadgeDollarSign,
  Building2,
  ChevronDown,
  Clock,
  DollarSign,
  Eye,
  Globe,
  KeyRound,
  Landmark,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Receipt,
  Shield,
  StickyNote,
  TrendingUp,
  User,
  Users,
} from "lucide-react";

function Row(props: { icon: ReactNode; label: string; value: string }) {
  return (
    <p className="flex gap-2">
      <span className="mt-0.5 text-slate-400">{props.icon}</span>
      <span>
        <span className="text-muted-foreground">{props.label}:</span> {props.value}
      </span>
    </p>
  );
}

function formatTaskAssignee(t: ApiTaskRow): string {
  const u = t.assignees?.[0]?.user;
  if (!u) return "—";
  const name =
    u.fullName?.trim() ||
    [u.firstName, u.lastName].filter(Boolean).join(" ").trim() ||
    u.email?.trim();
  return name || "—";
}

function activityTypeMeta(type: "TASK" | "MEETING" | "NOTE" | "EMAIL_LOG") {
  if (type === "TASK") return { label: "Task", dot: "bg-blue-500" };
  if (type === "MEETING") return { label: "Meeting", dot: "bg-violet-500" };
  if (type === "EMAIL_LOG") return { label: "Email", dot: "bg-amber-500" };
  return { label: "Note", dot: "bg-slate-500" };
}

function formatBillingAmount(n: number | null | undefined, currency: string) {
  if (n == null || Number.isNaN(n)) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: (currency || "AUD").length === 3 ? currency : "AUD",
    }).format(n);
  } catch {
    return String(n);
  }
}

export function EntityDetailWorkspace() {
  const { selectedEntityId, setSelectedEntityId } = useCrmStore();
  const { data: session } = usePortalSession();
  const { role } = derivePortalLabels(session);
  const isStaff = role === "USER";
  const { data: entitiesData, refetch: refetchEntities } = useCrmEntities();
  const { data: worksheets = [] } = useWorksheetsListQuery();
  const { data: allTasks = [], isLoading: tasksLoading } = useTasksListQuery();
  const createWorksheet = useCreateWorksheetMutation();
  const createTask = useCreateTaskMutation();
  const entities = useMemo(() => entitiesData?.rows ?? [], [entitiesData]);
  const { data: entityRaw, isLoading: detailLoading } = useCrmEntityDetail(selectedEntityId ?? undefined);
  const { data: billing, isLoading: billingLoading } = useCrmEntityBillingSummary(
    selectedEntityId ?? undefined,
    isStaff,
  );
  const { data: timeline, isLoading: timelineLoading } = useCrmTimeline(selectedEntityId ?? undefined);
  const entity = (entityRaw ?? {}) as {
    entityName?: string;
    tradingName?: string | null;
    email?: string | null;
    phone?: string | null;
    currency?: string | null;
    abn?: string | null;
    acn?: string | null;
    tfn?: string | null;
    ausKey?: string | null;
    trustSubType?: string | null;
    notes?: string | null;
    hourlyRate?: unknown;
    clientAlert?: string | null;
    basEnabled?: boolean;
    asicRenewalDate?: string | null;
    status?: string;
    entityType?: string;
    street?: string | null;
    suburb?: string | null;
    state?: string | null;
    postcode?: string | null;
    country?: string | null;
    financialYearType?: string | null;
    incorporationDate?: string | null;
    totalShares?: number | null;
    createdAt?: string;
    updatedAt?: string;
    ownerships?: Array<{
      id: string;
      ownershipPercentage?: unknown;
      percentage?: unknown;
      ownerContact?: { firstName?: string; lastName?: string; role?: string | null } | null;
      ownerEntity?: { id: string; entityName: string } | null;
    }>;
    contacts?: Array<{
      id: string;
      firstName: string;
      lastName?: string | null;
      email?: string | null;
      phone?: string | null;
      role?: string | null;
      hasPortalAccess?: boolean;
    }>;
  };
  const {
    createTimelineItem,
    updateEntityContact,
    syncPortalLoginFromContact,
    sendPortalInvite,
    revealProtectedField,
  } = useCrmMutations();
  const [activityTitle, setActivityTitle] = useState("");
  const [activityType, setActivityType] = useState<"TASK" | "MEETING" | "NOTE" | "EMAIL_LOG">("NOTE");
  const [timelineFilter, setTimelineFilter] = useState<"ALL" | "TASK" | "MEETING" | "NOTE" | "EMAIL_LOG">("ALL");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [workspaceName, setWorkspaceName] = useState("");
  const [portalModal, setPortalModal] = useState<{
    contactId: string;
    email: string;
    title: string;
  } | null>(null);
  const [portalPass, setPortalPass] = useState("");
  const [portalPass2, setPortalPass2] = useState("");
  const [portalEnableAccess, setPortalEnableAccess] = useState(true);
  const [portalSendInvite, setPortalSendInvite] = useState(false);
  const [openAddEntityModal, setOpenAddEntityModal] = useState(false);
  const [entitySwitcherOpen, setEntitySwitcherOpen] = useState(false);

  const entityListPosition = useMemo(() => {
    if (!selectedEntityId || entities.length <= 1) return null;
    const idx = entities.findIndex((e) => e.id === selectedEntityId);
    if (idx < 0) return null;
    return { index: idx + 1, total: entities.length };
  }, [entities, selectedEntityId]);

  useEffect(() => {
    if (!selectedEntityId && entities.length > 0) {
      setSelectedEntityId(entities[0].id);
    }
  }, [selectedEntityId, entities, setSelectedEntityId]);

  const addressLine = [entity.street, entity.suburb, entity.state, entity.postcode]
    .filter(Boolean)
    .join(", ");
  const entityPrefix = `${entity.entityName ?? ""} / `;
  const entityWorksheets = useMemo(
    () => worksheets.filter((w) => w.name.startsWith(entityPrefix)),
    [worksheets, entityPrefix],
  );
  const entityTasks = useMemo(() => {
    const ids = new Set(entityWorksheets.map((w) => w.id));
    return allTasks.filter((t) => ids.has(t.worksheetId));
  }, [allTasks, entityWorksheets]);
  const entityOpenTasks = entityTasks.filter((t) => t.status !== "COMPLETED");
  const overdueTaskCount = entityTasks.filter((t) => {
    if (!t.dueDate || t.status === "COMPLETED") return false;
    return new Date(t.dueDate) < new Date();
  }).length;
  const activeTasksOpen = entityTasks.filter((t) => {
    if (t.status === "COMPLETED") return false;
    if (t.dueDate && new Date(t.dueDate) < new Date()) return false;
    return true;
  }).length;
  const pendingClientApprovals = entityTasks.filter(
    (t) => t.status !== "COMPLETED" && t.clientApproval === false,
  ).length;
  const protEntity = useMemo(
    () =>
      new Set((entity as { protectionMeta?: { entityKeys: string[] } }).protectionMeta?.entityKeys ?? []),
    [entity],
  );

  // All entities that share the same primary contact as this entity (same "client person")
  const clientContactName = useMemo(() => {
    if (!entity.contacts?.length) return null;
    const primary = entity.contacts.find((c) => (c as any).isPrimaryContact) ?? entity.contacts[0];
    if (!primary) return null;
    return `${primary.firstName} ${primary.lastName ?? ""}`.trim() || null;
  }, [entity.contacts]);

  const relatedEntities = useMemo(() => {
    if (!selectedEntityId || !entity.contacts?.length) return [];
    const primary = entity.contacts.find((c) => (c as any).isPrimaryContact) ?? entity.contacts[0];
    if (!primary?.email) return [];
    const pEmail = primary.email.toLowerCase().trim();
    const pFirst = (primary.firstName ?? "").toLowerCase().trim();
    const pLast = (primary.lastName ?? "").toLowerCase().trim();
    return entities.filter((e) => {
      if (e.id === selectedEntityId) return false;
      const ec = (e as any).contacts ?? [];
      return ec.some((c: any) => {
        const cEmail = (c.email ?? "").toLowerCase().trim();
        const cFirst = (c.firstName ?? "").toLowerCase().trim();
        const cLast = (c.lastName ?? "").toLowerCase().trim();
        // Require email AND full name to avoid cross-client false positives
        return cEmail === pEmail && cFirst === pFirst && cLast === pLast;
      });
    });
  }, [entities, selectedEntityId, entity.contacts]);

  // All entities grouped by primary contact (for the entity switcher panel)
  const entityGroups = useMemo(() => {
    const map = new Map<string, { key: string; name: string; entities: typeof entities }>();
    for (const e of entities) {
      const contacts = (e as any).contacts ?? [];
      const primary = contacts.find((c: any) => c.isPrimaryContact) ?? contacts[0] ?? null;
      const key = (primary?.id as string) ?? "__none__";
      const name = primary
        ? `${primary.firstName ?? ""} ${primary.lastName ?? ""}`.trim()
        : "No primary contact";
      if (!map.has(key)) map.set(key, { key, name, entities: [] });
      map.get(key)!.entities.push(e);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [entities]);

  const revealEntityField = async (fieldKey: string, password: string) => {
    if (!selectedEntityId) return null;
    const res = (await revealProtectedField.mutateAsync({
      attachTo: "ENTITY",
      fieldKey,
      password,
      entityId: selectedEntityId,
    })) as { value?: string | null };
    return res?.value ?? null;
  };

  const entityTasksSorted = useMemo(() => {
    return [...entityTasks].sort((a, b) => {
      const da = a.dueDate ? new Date(a.dueDate).getTime() : Number.POSITIVE_INFINITY;
      const db = b.dueDate ? new Date(b.dueDate).getTime() : Number.POSITIVE_INFINITY;
      if (da !== db) return da - db;
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [entityTasks]);

  type ActivityFeedRow =
    | { kind: "crm"; item: CrmTimelineItem }
    | { kind: "worksheetTask"; task: ApiTaskRow };

  const mergedActivityFeed = useMemo((): ActivityFeedRow[] => {
    const crmRows: ActivityFeedRow[] = (timeline ?? []).map((item) => ({
      kind: "crm",
      item,
    }));
    const taskRows: ActivityFeedRow[] = entityTasks.map((task) => ({
      kind: "worksheetTask",
      task,
    }));
    return [...crmRows, ...taskRows].sort((a, b) => {
      const ta =
        a.kind === "crm"
          ? new Date(a.item.happenedAt).getTime()
          : new Date(a.task.updatedAt).getTime();
      const tb =
        b.kind === "crm"
          ? new Date(b.item.happenedAt).getTime()
          : new Date(b.task.updatedAt).getTime();
      return tb - ta;
    });
  }, [timeline, entityTasks]);

  const filteredActivityFeed = useMemo(() => {
    if (timelineFilter === "ALL") return mergedActivityFeed;
    if (timelineFilter === "TASK") {
      return mergedActivityFeed.filter((row) =>
        row.kind === "crm" ? row.item.type === "TASK" : true,
      );
    }
    return mergedActivityFeed.filter((row) => row.kind === "crm" && row.item.type === timelineFilter);
  }, [mergedActivityFeed, timelineFilter]);

  const groupedActivityFeed = useMemo(() => {
    return filteredActivityFeed.reduce<Record<string, ActivityFeedRow[]>>((acc, row) => {
      const raw =
        row.kind === "crm" ? row.item.happenedAt : row.task.updatedAt;
      const d = new Date(raw).toLocaleDateString();
      acc[d] = [...(acc[d] ?? []), row];
      return acc;
    }, {});
  }, [filteredActivityFeed]);

  const activityTabCounts = useMemo(() => {
    const base = { TASK: 0, MEETING: 0, NOTE: 0, EMAIL_LOG: 0 };
    for (const item of timeline ?? []) base[item.type] += 1;
    const ws = entityTasks.length;
    return {
      ALL: (timeline ?? []).length + ws,
      TASK: base.TASK + ws,
      MEETING: base.MEETING,
      NOTE: base.NOTE,
      EMAIL_LOG: base.EMAIL_LOG,
    };
  }, [timeline, entityTasks]);

  const crmTimelineTaskCount = (timeline ?? []).filter((t) => t.type === "TASK").length;
  const totalTaskItemsShown = crmTimelineTaskCount + entityTasks.length;

  const EntityGlyph = useMemo(() => {
    const t = entity.entityType;
    if (t === "INDIVIDUAL") return User;
    if (t === "TRUST") return Shield;
    return Building2;
  }, [entity.entityType]);

  if (!selectedEntityId && entities.length === 0) {
    return (
      <section className="rounded-2xl border border-dashed border-border/80 bg-muted/20 px-8 py-12 text-center dark:border-white/[0.12] dark:bg-white/[0.02]">
        <Building2 className="mx-auto size-9 text-muted-foreground/70" strokeWidth={1.25} />
        <p className="mt-5 font-medium text-foreground">Nothing to show yet</p>
        <p className="mx-auto mt-2 max-w-sm text-sm text-muted-foreground">
          Add a client under Clients, then come back here.
        </p>
      </section>
    );
  }

  return (
    <Tabs defaultValue="overview" className="w-full">
      <div className="flex items-center justify-between border-b border-border/40 px-4 md:px-6">
        <TabsList className="h-14 bg-transparent p-0">
          <TabsTrigger
            value="overview"
            className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-indigo-600 rounded-none px-4 font-medium"
          >
            Dashboard
          </TabsTrigger>
          <TabsTrigger
            value="entity-manager"
            className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-indigo-600 rounded-none px-4 font-medium"
          >
            All Entities
            {relatedEntities.length > 0 && (
              <span className="ml-2 rounded-full bg-indigo-100 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                {relatedEntities.length + 1}
              </span>
            )}
          </TabsTrigger>
          <TabsTrigger
            value="verification"
            className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-indigo-600 rounded-none px-4 font-medium"
          >
            Verification
          </TabsTrigger>
        </TabsList>
      </div>

      <TabsContent value="overview" className="mt-0">
        <section className="crm-detail-shell space-y-6">
          <div className="crm-hero-sheen" aria-hidden />
      <div className="relative z-[1] space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-5 rounded-xl border border-border/70 bg-muted/20 px-4 py-5 dark:border-white/[0.09] dark:bg-white/[0.02]">
        <div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-start">
          {!detailLoading ? (
            <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl border border-border/80 bg-background shadow-inner dark:border-white/[0.1] dark:bg-slate-900/80">
              <EntityGlyph className="size-7 text-foreground/80" strokeWidth={1.4} />
            </div>
          ) : (
            <div className="size-14 shrink-0 animate-pulse rounded-2xl bg-muted dark:bg-slate-800" aria-hidden />
          )}
          <div className="min-w-0 flex-1">
          <p className="crm-section-title">Profile</p>
          <h3 className="mt-1.5 text-2xl font-semibold tracking-tight text-foreground md:text-[1.65rem] md:leading-snug">
            {detailLoading ? "…" : entity.entityName ?? "—"}
          </h3>
          {!detailLoading && (entity.currency || entity.financialYearType) ? (
            <p className="mt-2 text-[11px] text-muted-foreground">
              {[entity.currency, entity.financialYearType?.replaceAll("_", " ")]
                .filter(Boolean)
                .join(" · ")}
            </p>
          ) : null}
          {!detailLoading && entity.tradingName?.trim() && entity.tradingName.trim() !== (entity.entityName ?? "").trim() ? (
            <p className="mt-1 text-sm text-muted-foreground">
              Trading as <span className="font-medium text-foreground">{entity.tradingName}</span>
            </p>
          ) : null}
          {!detailLoading && entityListPosition ? (
            <p className="mt-2 max-w-lg text-xs text-muted-foreground">
              {entityListPosition.index} of {entityListPosition.total} in this workspace.
            </p>
          ) : !detailLoading && entities.length > 1 ? (
            <p className="mt-2 max-w-lg text-xs text-muted-foreground">{entities.length} entities — choose one above.</p>
          ) : null}
          {!detailLoading ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <span className="rounded-md border border-border/80 bg-background px-2 py-0.5 text-[11px] text-muted-foreground dark:border-white/[0.1] dark:bg-slate-900">
                {entity.status === "INACTIVE" ? "Inactive" : "Active"}
              </span>
              <span className="rounded-md border border-border/80 bg-background px-2 py-0.5 text-[11px] text-muted-foreground dark:border-white/[0.1] dark:bg-slate-900">
                {entity.entityType === "INDIVIDUAL"
                  ? "Individual"
                  : entity.entityType === "TRUST"
                    ? "Trust"
                    : "Company"}
              </span>
            </div>
          ) : null}
          </div>
        </div>
        <div className="flex w-full min-w-[min(100%,280px)] flex-col gap-2 sm:w-auto sm:items-end">
          <span className="text-xs text-muted-foreground">Switch entity</span>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            {/* Grouped entity switcher — replaces the flat SelectField */}
            <div className="relative">
              <button
                type="button"
                className="flex h-10 min-w-[min(100%,280px)] items-center justify-between gap-2 rounded-lg border border-border/70 bg-background px-3 text-sm hover:border-indigo-400 dark:border-white/[0.1] dark:bg-slate-950 dark:hover:border-indigo-500/60"
                onClick={() => setEntitySwitcherOpen((v) => !v)}
                aria-haspopup="listbox"
                aria-expanded={entitySwitcherOpen}
              >
                <span className="truncate text-left font-medium text-foreground">
                  {entity.entityType === "INDIVIDUAL" ? "👤" : entity.entityType === "TRUST" ? "🛡️" : "🏢"}{" "}
                  {entity.entityName ?? "Select entity…"}
                </span>
                <ChevronDown
                  className={`size-4 shrink-0 text-muted-foreground transition-transform ${entitySwitcherOpen ? "rotate-180" : ""}`}
                />
              </button>

              {entitySwitcherOpen && (
                <>
                  {/* Backdrop */}
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setEntitySwitcherOpen(false)}
                  />
                  {/* Panel */}
                  <div className="absolute right-0 top-full z-50 mt-1.5 w-[min(100vw-2rem,380px)] rounded-xl border border-border/70 bg-background shadow-xl ring-1 ring-black/5 dark:border-white/[0.12] dark:bg-slate-950 dark:ring-white/5">
                    <div className="border-b border-border/50 px-3 py-2 dark:border-white/[0.08]">
                      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                        Select entity by client
                      </p>
                    </div>
                    <div className="max-h-[min(60vh,400px)] overflow-y-auto p-2">
                      {entityGroups.length === 0 ? (
                        <p className="px-3 py-4 text-center text-sm text-muted-foreground">No entities.</p>
                      ) : (
                        entityGroups.map((group) => (
                          <div key={group.key} className="mb-1">
                            <p className="flex items-center gap-1.5 px-2 py-1.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                              <Users className="size-3" />
                              {group.name}
                            </p>
                            <div className="space-y-0.5">
                              {group.entities.map((e) => {
                                const isSelected = e.id === selectedEntityId;
                                const icon =
                                  e.entityType === "INDIVIDUAL"
                                    ? "👤"
                                    : e.entityType === "TRUST"
                                      ? "🛡️"
                                      : "🏢";
                                const typeLabel = (e.entityType ?? "")
                                  .replace(/_/g, " ")
                                  .replace(/\b\w/g, (l) => l.toUpperCase());
                                return (
                                  <button
                                    key={e.id}
                                    type="button"
                                    role="option"
                                    aria-selected={isSelected}
                                    className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                                      isSelected
                                        ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300"
                                        : "hover:bg-muted/60 dark:hover:bg-white/[0.05]"
                                    }`}
                                    onClick={() => {
                                      setSelectedEntityId(e.id);
                                      setEntitySwitcherOpen(false);
                                    }}
                                  >
                                    <span className="shrink-0">{icon}</span>
                                    <span className="min-w-0 flex-1 truncate font-medium">{e.entityName}</span>
                                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground dark:bg-white/10">
                                      {typeLabel}
                                    </span>
                                    {isSelected && (
                                      <span className="shrink-0 rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                                        Viewing
                                      </span>
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {isStaff ? (
              <Button
                type="button"
                size="sm"
                className="h-10 shrink-0 gap-1.5 whitespace-nowrap bg-foreground px-4 text-background hover:bg-foreground/90 dark:bg-foreground dark:text-background"
                onClick={() => setOpenAddEntityModal(true)}
              >
                <Plus className="size-4" />
                Add entity
              </Button>
            ) : null}
          </div>
          {isStaff ? (
            <p className="max-w-[280px] text-[11px] leading-snug text-muted-foreground sm:text-right">
              Entities are grouped by client. <span className="text-foreground">Add entity</span> to add another structure.
            </p>
          ) : null}
        </div>
        
      </div>

      {!detailLoading && selectedEntityId && (
        <>
          {/* Team-visible alert (entity.clientAlert), distinct from internal notes */}
          {(entity as { clientAlert?: string | null }).clientAlert?.trim() && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-300/70 bg-gradient-to-r from-amber-50 to-amber-50/60 px-4 py-3 text-sm text-amber-900 shadow-sm dark:border-amber-500/30 dark:from-amber-900/20 dark:to-transparent dark:text-amber-300">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-500" />
              <div className="min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800/90 dark:text-amber-200/90">Alert</p>
                <p className="mt-1 whitespace-pre-wrap break-words">
                  {(entity as { clientAlert?: string | null }).clientAlert}
                </p>
              </div>
            </div>
          )}

          {/* ── Client Entities strip — all entities for the same person ── */}
          {relatedEntities.length > 0 && (
            <div className="rounded-xl border border-indigo-200/60 bg-indigo-500/[0.04] px-4 py-3 dark:border-indigo-500/20">
              <p className="mb-2.5 text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                {clientContactName ? `${clientContactName} — ` : ""}Client group · {relatedEntities.length + 1} entities
              </p>
              <div className="flex flex-wrap gap-2">
                {/* Current entity — highlighted */}
                <div className="flex items-center gap-2 rounded-lg border-2 border-indigo-500 bg-white px-3 py-1.5 shadow-sm dark:border-indigo-400 dark:bg-neutral-900">
                  <span className="text-[9px] font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-400">
                    Viewing
                  </span>
                  <span className="text-sm font-semibold text-foreground">{entity.entityName}</span>
                  <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-medium text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                    {(entity.entityType ?? "").replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
                  </span>
                </div>
                {/* Other entities — clickable to navigate */}
                {relatedEntities.map((rel) => {
                  const typeLabel = (rel.entityType ?? "")
                    .replace(/_/g, " ")
                    .replace(/\b\w/g, (l: string) => l.toUpperCase());
                  const isActive = rel.status === "ACTIVE";
                  return (
                    <button
                      key={rel.id}
                      type="button"
                      className="flex items-center gap-2 rounded-lg border border-border/70 bg-white px-3 py-1.5 shadow-sm transition hover:border-indigo-300 hover:shadow-md dark:border-white/10 dark:bg-neutral-900 dark:hover:border-indigo-500/50"
                      onClick={() => setSelectedEntityId(rel.id)}
                    >
                      <span className="text-sm font-medium text-foreground">{rel.entityName}</span>
                      <span className="rounded bg-muted px-1.5 py-0.5 text-[10px] text-muted-foreground dark:bg-white/10">
                        {typeLabel}
                      </span>
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-semibold ${
                          isActive
                            ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {isActive ? "Active" : "Inactive"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* At a Glance — unified card row including billing */}
          <div className="flex items-center gap-3 pt-0.5">
            <span className="crm-section-title shrink-0">At a glance</span>
            <div className="h-px min-w-[2rem] flex-1 bg-border/80 dark:bg-white/[0.08]" aria-hidden />
            {billingLoading && isStaff && (
              <Loader2 className="size-3.5 animate-spin text-muted-foreground" />
            )}
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
            {/* Billing YTD */}
            {isStaff && (
              <div className="crm-entity-stat group relative overflow-hidden">
                <div className="mb-2 flex size-8 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-400">
                  <BadgeDollarSign className="size-4" />
                </div>
                <p className="crm-section-title">Billed YTD</p>
                <p className="mt-1.5 text-xl font-bold tabular-nums tracking-tight text-foreground xl:text-2xl">
                  {billingLoading ? <span className="text-muted-foreground text-sm">…</span>
                    : billing?.linked ? formatBillingAmount(billing.billedYtd, billing.currency)
                    : <span className="text-xs text-muted-foreground">Not linked</span>}
                </p>
              </div>
            )}
            {/* Lifetime billed */}
            {isStaff && (
              <div className="crm-entity-stat group relative overflow-hidden">
                <div className="mb-2 flex size-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <TrendingUp className="size-4" />
                </div>
                <p className="crm-section-title">Lifetime billed</p>
                <p className="mt-1.5 text-xl font-bold tabular-nums tracking-tight text-foreground xl:text-2xl">
                  {billingLoading ? <span className="text-muted-foreground text-sm">…</span>
                    : billing?.linked ? formatBillingAmount(billing.billedLifetime, billing.currency)
                    : <span className="text-xs text-muted-foreground">—</span>}
                </p>
              </div>
            )}
            {/* Unpaid invoices */}
            {isStaff && (
              <div className="crm-entity-stat group relative overflow-hidden">
                <div className="mb-2 flex size-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400">
                  <Receipt className="size-4" />
                </div>
                <p className="crm-section-title">Unpaid invoices</p>
                <p className={cn(
                  "mt-1.5 text-xl font-bold tabular-nums tracking-tight xl:text-2xl",
                  billing?.linked && (billing.unpaidTotal ?? 0) > 0
                    ? "text-amber-600 dark:text-amber-400"
                    : "text-foreground"
                )}>
                  {billingLoading ? <span className="text-muted-foreground text-sm">…</span>
                    : billing?.linked ? formatBillingAmount(billing.unpaidTotal, billing.currency)
                    : <span className="text-xs text-muted-foreground">—</span>}
                </p>
              </div>
            )}
            {/* Active tasks */}
            <div className="crm-entity-stat group relative overflow-hidden">
              <div className="mb-2 flex size-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:bg-sky-500/15 dark:text-sky-400">
                <StickyNote className="size-4" />
              </div>
              <p className="crm-section-title">Active tasks</p>
              <p className="mt-1.5 text-xl font-bold tabular-nums tracking-tight text-foreground xl:text-2xl">
                {activeTasksOpen}
              </p>
            </div>
            {/* Overdue tasks */}
            <div className="crm-entity-stat group relative overflow-hidden">
              <div className={cn(
                "mb-2 flex size-8 items-center justify-center rounded-lg",
                overdueTaskCount > 0
                  ? "bg-red-500/10 text-red-600 dark:bg-red-500/15 dark:text-red-400"
                  : "bg-muted/60 text-muted-foreground"
              )}>
                <Clock className="size-4" />
              </div>
              <p className="crm-section-title">Overdue tasks</p>
              <p className={cn(
                "mt-1.5 text-xl font-bold tabular-nums tracking-tight xl:text-2xl",
                overdueTaskCount > 0 ? "text-red-600 dark:text-red-400" : "text-foreground"
              )}>
                {overdueTaskCount}
              </p>
            </div>
          </div>
        </>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(240px,280px)_minmax(0,1fr)]">
        <div className="space-y-3 xl:sticky xl:top-20 xl:h-fit">
          <Card className="border-border/70 bg-card shadow-sm dark:border-white/[0.08] dark:bg-slate-950">
            <CardHeader className="border-b border-border/50 pb-3 dark:border-white/[0.06]">
              <CardTitle className="flex items-center gap-2 text-base font-medium">
                <Building2 className="size-4 text-muted-foreground" strokeWidth={1.5} />
                Overview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-4 text-sm">
              {detailLoading ? (
                <div className="space-y-2">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-muted" />
                  <div className="h-3 w-full animate-pulse rounded bg-muted" />
                </div>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground">
                    Trading as <span className="font-medium text-slate-800 dark:text-slate-200">{entity.tradingName || "—"}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Email{" "}
                    {entity.email ? (
                      <a
                        className="font-medium text-foreground underline-offset-4 hover:underline"
                        href={`mailto:${entity.email}`}
                      >
                        {entity.email}
                      </a>
                    ) : (
                      "—"
                    )}{" "}
                    · Phone {entity.phone || "—"}
                  </p>
                </>
              )}
            </CardContent>
          </Card>

          {((entity as any).parentEntityId || entities.some(e => e.parentEntityId === selectedEntityId)) ? (
            <Card className="border-border/70 bg-card shadow-sm dark:border-white/[0.08] dark:bg-slate-950">
              <CardHeader className="border-b border-border/50 pb-3 dark:border-white/[0.06]">
                <CardTitle className="flex items-center gap-2 text-base font-medium">
                  <Users className="size-4 text-muted-foreground" strokeWidth={1.5} />
                  Client Group / Structure
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 pt-4 text-[13px]">
                {(() => {
                  const parentId = (entity as any).parentEntityId || selectedEntityId;
                  const parent = entities.find(e => e.id === parentId);
                  const children = entities.filter(e => e.parentEntityId === parentId);
                  
                  return (
                    <div className="space-y-2">
                      {parent && (
                        <div 
                          className="flex items-center gap-2 cursor-pointer transition-colors hover:text-foreground"
                          onClick={() => setSelectedEntityId(parentId)}
                        >
                          <Building2 className={selectedEntityId === parentId ? "size-3.5 text-indigo-600" : "size-3.5 text-muted-foreground"} />
                          <span className={selectedEntityId === parentId ? "font-bold text-foreground" : "text-muted-foreground"}>
                            {parent.entityName} (Parent)
                          </span>
                        </div>
                      )}
                      <div className="ml-1.5 space-y-2 border-l border-border/60 pl-3.5 pt-1 dark:border-white/10">
                        {children.map(child => (
                          <div 
                            key={child.id} 
                            className="flex items-center gap-2 cursor-pointer transition-colors hover:text-foreground relative"
                            onClick={() => setSelectedEntityId(child.id)}
                          >
                            <div className="absolute -left-3.5 top-1/2 h-px w-2.5 bg-border/60 dark:bg-white/10" />
                            <span className={selectedEntityId === child.id ? "font-bold text-foreground" : "text-muted-foreground"}>
                              {child.entityName}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          ) : null}

          <details open className="group crm-detail-panel">
            <summary>
              <span>Registration &amp; compliance</span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
            </summary>
            <div className="space-y-2 text-slate-600 dark:text-slate-400">
              <Row icon={<Landmark className="size-3.5" />} label="ABN" value={entity.abn || "—"} />
              <Row icon={<Building2 className="size-3.5" />} label="ACN" value={entity.acn || "—"} />
              {(entity.tfn || protEntity.has("tfn")) && (
                <CrmProtectedFieldInline
                  label="TFN"
                  icon={<Landmark className="size-3.5" />}
                  displayValue={entity.tfn}
                  isProtected={protEntity.has("tfn")}
                  onReveal={(pw) => revealEntityField("tfn", pw)}
                />
              )}
              {(entity as { accountNumber?: string | null }).accountNumber || protEntity.has("accountNumber") ? (
                <CrmProtectedFieldInline
                  label="Account number"
                  icon={<Landmark className="size-3.5" />}
                  displayValue={(entity as { accountNumber?: string | null }).accountNumber}
                  isProtected={protEntity.has("accountNumber")}
                  onReveal={(pw) => revealEntityField("accountNumber", pw)}
                />
              ) : null}
              {(entity.ausKey || protEntity.has("ausKey")) && (
                <CrmProtectedFieldInline
                  label="AUSkey"
                  icon={<KeyRound className="size-3.5" />}
                  displayValue={entity.ausKey}
                  isProtected={protEntity.has("ausKey")}
                  onReveal={(pw) => revealEntityField("ausKey", pw)}
                />
              )}
              {entity.trustSubType && (
                <Row icon={<Building2 className="size-3.5" />} label="Trust Sub-Type" value={entity.trustSubType.replaceAll("_", " ")} />
              )}
              {entity.hourlyRate != null && String(entity.hourlyRate).trim() !== "" ? (
                <Row
                  icon={<Landmark className="size-3.5" />}
                  label="Hourly rate"
                  value={String(entity.hourlyRate)}
                />
              ) : null}
              {entity.notes?.trim() ? (
                <Row icon={<StickyNote className="size-3.5" />} label="Internal notes" value={entity.notes} />
              ) : null}
              <p>
                <span className="text-muted-foreground">GST / BAS:</span>{" "}
                <span className="rounded bg-slate-100 px-1.5 py-0.5">
                  {entity.basEnabled ? "Registered" : "Not registered"}
                </span>
              </p>
              <p>
                <span className="text-muted-foreground">ASIC:</span>{" "}
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-800">
                  {entity.asicRenewalDate ? "Renewal tracked" : "—"}
                </span>
              </p>
            </div>
          </details>

          <details open className="group crm-detail-panel">
            <summary>
              <span>Address &amp; financials</span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
            </summary>
            <div className="space-y-2 text-slate-600 dark:text-slate-400">
              <Row icon={<Globe className="size-3.5" />} label="Registered address" value={addressLine || "—"} />
              <Row icon={<MapPin className="size-3.5" />} label="Country" value={entity.country || "—"} />
              <p className="flex items-center gap-2">
                <span className="text-muted-foreground"><Clock className="size-3.5" /></span>
                <span className="text-muted-foreground">Financial year:</span>{" "}
                {entity.financialYearType || "—"}
              </p>
              <p className="flex items-center gap-2">
                <span className="text-muted-foreground"><DollarSign className="size-3.5" /></span>
                <span className="text-muted-foreground">Currency:</span> {entity.currency || "AUD"}
              </p>
            </div>
          </details>

          <details className="group crm-detail-panel">
            <summary>
              <span>Ownership</span>
              <ChevronDown className="size-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
            </summary>
            <div className="space-y-2 text-xs">
              {(entity.ownerships ?? []).length === 0 ? (
                <p className="text-muted-foreground">No ownership rows.</p>
              ) : (
                (entity.ownerships ?? []).map((o) => (
                  <div key={o.id} className="flex justify-between gap-2 rounded-lg bg-slate-50 px-2 py-1.5 dark:bg-white/[0.04]">
                    <span>
                      {o.ownerContact
                        ? `${o.ownerContact.firstName ?? ""} ${o.ownerContact.lastName ?? ""}`.trim()
                        : o.ownerEntity?.entityName ?? "Owner"}
                    </span>
                    <span className="text-muted-foreground">
                      {o.ownerContact?.role ?? (o.ownerEntity ? "Entity" : "")}{" "}
                      {o.percentage != null || o.ownershipPercentage != null
                        ? `${String(o.percentage ?? o.ownershipPercentage)}%`
                        : ""}
                    </span>
                  </div>
                ))
              )}
              {entity.totalShares != null ? (
                <p className="text-muted-foreground">Total shares: {entity.totalShares}</p>
              ) : null}
            </div>
          </details>

          <Card className="border-border/70 bg-card shadow-sm dark:border-white/[0.08] dark:bg-slate-950">
            <CardHeader className="border-b border-border/50 pb-3 dark:border-white/[0.06]">
              <CardTitle className="text-sm font-medium">Worksheets</CardTitle>
              <p className="mt-1 text-[11px] font-normal text-muted-foreground">
                Linked to this entity name prefix.
              </p>
            </CardHeader>
            <CardContent className="pt-4 text-xs text-slate-600 dark:text-slate-400">
              <p className="mb-2">{entityWorksheets.length} worksheet(s) linked with this entity.</p>
              <div className="space-y-2">
                {entityWorksheets.slice(0, 4).map((w) => (
                  <p
                    key={w.id}
                    className="rounded border border-slate-200 bg-white px-2 py-1 text-xs dark:border-white/10 dark:bg-slate-900"
                  >
                    {w.name.replace(entityPrefix, "")}
                  </p>
                ))}
                {entityWorksheets.length === 0 ? (
                  <p className="text-muted-foreground">No worksheet yet.</p>
                ) : null}
              </div>
              <div className="mt-2 overflow-hidden rounded-xl border border-border/70 bg-muted/15 p-2 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <p className="crm-section-title px-1.5 pb-2">Tasks in worksheets</p>
                {entityTasks.length === 0 ? (
                  <p className="px-1.5 pb-1 text-xs text-muted-foreground">No tasks yet.</p>
                ) : (
                  <div className="divide-y divide-border/40 dark:divide-white/5">
                    {entityTasks.slice(0, 4).map((t) => {
                      const st = getApiTaskStatusPresentation(t);
                      const pr = getApiTaskPriorityPresentation(t.priority);
                      return (
                        <div key={t.id} className="flex items-start justify-between gap-2 px-1.5 py-2">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-medium text-foreground">{t.title}</p>
                            {t.description ? (
                              <p className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">
                                {t.description}
                              </p>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                                st.className,
                              )}
                            >
                              {st.label}
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                                pr.className,
                              )}
                            >
                              {pr.label}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              {isStaff ? (
                <div className="mt-2 space-y-2">
                  <Input
                    className="h-8 text-xs"
                    placeholder="Workspace name (e.g. BAS April 2026)"
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full"
                    type="button"
                    disabled={
                      createWorksheet.isPending ||
                      createTask.isPending ||
                      !workspaceName.trim() ||
                      !entity.entityName
                    }
                    onClick={async () => {
                      if (!workspaceName.trim() || !entity.entityName) return;
                      const finalName = `${entity.entityName} / ${workspaceName.trim()}`;
                      try {
                        const created = (await createWorksheet.mutateAsync({
                          name: finalName,
                          description: `CRM entity workspace for ${entity.entityName}`,
                        })) as { id?: string };
                        if (created?.id) {
                          await createTask.mutateAsync({
                            title: `Kickoff - ${entity.entityName}`,
                            worksheetId: created.id,
                            description: "Initial onboarding task for this entity workspace.",
                          });
                        }
                        setWorkspaceName("");
                        setToast({ type: "success", text: "Workspace + starter task created." });
                        setTimeout(() => setToast(null), 1800);
                      } catch {
                        setToast({ type: "error", text: "Workspace create failed." });
                        setTimeout(() => setToast(null), 1800);
                      }
                    }}
                  >
                    <Plus className="mr-1 size-3.5" />
                    {createWorksheet.isPending || createTask.isPending
                      ? "Creating..."
                      : "Create workspace + task"}
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        </div>

        <div className="min-w-0 space-y-4">
          <Card className="border-border/70 shadow-sm dark:border-white/[0.08] dark:bg-slate-950">
            <CardHeader className="border-b border-border/50 pb-3 dark:border-white/[0.06]">
              <CardTitle className="text-base font-medium">Workspaces &amp; tasks</CardTitle>
              <p className="text-xs text-muted-foreground">
                Worksheets whose name starts with{" "}
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {entity.entityName || "…"} /
                </span>{" "}
                — tasks from the Tasks module for those worksheets.
              </p>
            </CardHeader>
            <CardContent className="space-y-4 pt-4">
              <div>
                <p className="crm-section-title mb-2 block">Workspaces</p>
                <div className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm dark:border-white/[0.08] dark:bg-slate-950">
                  <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-border/60 bg-muted/40 text-[11px] font-medium text-muted-foreground dark:border-white/10">
                        <th className="px-4 py-3">Workspace</th>
                        <th className="px-4 py-3">Created</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entityWorksheets.length === 0 ? (
                        <tr>
                          <td colSpan={2} className="px-3 py-4 text-sm text-muted-foreground">
                            No worksheet yet. Create one from the left or from Tasks.
                          </td>
                        </tr>
                      ) : (
                        entityWorksheets.map((w) => (
                          <tr
                            key={w.id}
                            className="border-b border-border/40 transition-colors hover:bg-muted/40 dark:border-white/5"
                          >
                            <td className="px-4 py-3 font-medium text-foreground">
                              {w.name.replace(entityPrefix, "") || w.name}
                            </td>
                            <td className="px-4 py-3 text-xs text-muted-foreground">
                              {w.createdAt
                                ? new Date(w.createdAt).toLocaleDateString()
                                : "—"}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                  </div>
                </div>
              </div>
              <div>
                <p className="crm-section-title mb-2 block">Tasks in these worksheets</p>
                <div className="max-h-[min(48vh,420px)] overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm dark:border-white/[0.08] dark:bg-slate-950">
                  <div className="max-h-[min(48vh,420px)] overflow-x-auto overflow-y-auto">
                  <table className="w-full min-w-[860px] text-left text-sm">
                    <thead>
                      <tr className="sticky top-0 z-10 border-b border-border/60 bg-muted/40 text-[11px] font-medium text-muted-foreground dark:border-white/10">
                        <th className="px-4 py-3">Task</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Priority</th>
                        <th className="px-4 py-3">Due</th>
                        <th className="px-4 py-3">Worksheet</th>
                        <th className="px-4 py-3">Assignee</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entityTasksSorted.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-4 py-4 text-sm text-muted-foreground">
                            No tasks in these worksheets yet.
                          </td>
                        </tr>
                      ) : (
                        entityTasksSorted.map((t) => {
                          const wsRow = entityWorksheets.find((w) => w.id === t.worksheetId);
                          const fullName = wsRow?.name ?? t.worksheet?.name ?? "—";
                          const shortWs =
                            fullName.startsWith(entityPrefix) && entityPrefix.trim()
                              ? fullName.slice(entityPrefix.length)
                              : fullName;
                          const st = getApiTaskStatusPresentation(t);
                          const pr = getApiTaskPriorityPresentation(t.priority);
                          return (
                            <tr
                              key={t.id}
                              className="border-b border-border/40 transition-colors hover:bg-muted/40 dark:border-white/5"
                            >
                              <td className="max-w-[280px] px-4 py-3">
                                <div className="font-medium text-foreground">{t.title}</div>
                                {t.description ? (
                                  <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                                    {t.description}
                                  </div>
                                ) : null}
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={cn(
                                    "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                                    st.className,
                                  )}
                                >
                                  {st.label}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <span
                                  className={cn(
                                    "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                                    pr.className,
                                  )}
                                >
                                  {pr.label}
                                </span>
                              </td>
                              <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">
                                {t.dueDate
                                  ? new Date(t.dueDate).toLocaleDateString()
                                  : "—"}
                              </td>
                              <td className="max-w-[180px] truncate px-4 py-3 text-xs text-muted-foreground">
                                {shortWs}
                              </td>
                              <td className="max-w-[160px] truncate px-4 py-3 text-xs text-muted-foreground">
                                {formatTaskAssignee(t)}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Activity Timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap gap-2">
                <SelectField
                  className="h-10 text-xs"
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value as "TASK" | "MEETING" | "NOTE" | "EMAIL_LOG")}
                >
                  <option value="NOTE">Note</option>
                  <option value="TASK">Task</option>
                  <option value="MEETING">Meeting</option>
                  <option value="EMAIL_LOG">Email Log</option>
                </SelectField>
                <Input
                  className="h-10 min-w-[220px] flex-1 text-xs"
                  placeholder="Quick add activity"
                  value={activityTitle}
                  onChange={(e) => setActivityTitle(e.target.value)}
                />
                <Button
                  size="sm"
                  className="h-10"
                  onClick={async () => {
                    if (!selectedEntityId || !activityTitle.trim()) return;
                    try {
                      await createTimelineItem.mutateAsync({
                        entityId: selectedEntityId,
                        type: activityType,
                        title: activityTitle.trim(),
                      });
                      setActivityTitle("");
                      setToast({ type: "success", text: "Activity added." });
                      setTimeout(() => setToast(null), 1800);
                    } catch {
                      setToast({ type: "error", text: "Failed to add activity." });
                      setTimeout(() => setToast(null), 1800);
                    }
                  }}
                >
                  Add
                </Button>
              </div>

              <div className="flex flex-wrap gap-2">
                {(["ALL", "TASK", "MEETING", "NOTE", "EMAIL_LOG"] as const).map((tab) => (
                  <Button
                    key={tab}
                    size="sm"
                    variant={timelineFilter === tab ? "default" : "outline"}
                    onClick={() => setTimelineFilter(tab)}
                    className="gap-1.5"
                  >
                    {tab === "ALL" ? "All" : activityTypeMeta(tab).label}
                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {activityTabCounts[tab]}
                    </span>
                  </Button>
                ))}
              </div>

              <div className="max-h-[62vh] space-y-3 overflow-auto pr-1">
                {timelineLoading || tasksLoading ? (
                  <div className="space-y-2">
                    <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
                    <div className="h-14 animate-pulse rounded-xl bg-slate-100" />
                  </div>
                ) : Object.keys(groupedActivityFeed).length === 0 ? (
                  <p className="text-sm text-muted-foreground">No activities yet.</p>
                ) : (
                  Object.entries(groupedActivityFeed).map(([day, rows]) => (
                    <div key={day} className="space-y-2">
                      <p className="text-xs font-semibold text-muted-foreground">{day}</p>
                      {rows!.map((row) => {
                        if (row.kind === "crm") {
                          const item = row.item;
                          const meta = activityTypeMeta(item.type);
                          return (
                            <div
                              key={item.id}
                              className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 dark:border-white/10 dark:bg-slate-900/60"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                  {item.title}
                                </p>
                                <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                                  <span className={`size-1.5 rounded-full ${meta.dot}`} />
                                  {meta.label}
                                </span>
                              </div>
                              <p className="mt-1 text-[11px] text-muted-foreground">
                                {new Date(item.happenedAt).toLocaleTimeString()}
                              </p>
                              {item.content || item.notes ? (
                                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                                  {item.content ?? item.notes}
                                </p>
                              ) : null}
                            </div>
                          );
                        }
                        const t = row.task;
                        const st = getApiTaskStatusPresentation(t);
                        const pr = getApiTaskPriorityPresentation(t.priority);
                        const wsRow = entityWorksheets.find((w) => w.id === t.worksheetId);
                        const fullName = wsRow?.name ?? t.worksheet?.name ?? "—";
                        const shortWs =
                          fullName.startsWith(entityPrefix) && entityPrefix.trim()
                            ? fullName.slice(entityPrefix.length)
                            : fullName;
                        return (
                          <div
                            key={`ws-task-${t.id}`}
                            className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 dark:border-white/10 dark:bg-slate-900/60"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                                {t.title}
                              </p>
                              <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-slate-700">
                                <span className="size-1.5 rounded-full bg-blue-500" />
                                Task
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-muted-foreground">
                              {new Date(t.updatedAt).toLocaleTimeString()}
                              {shortWs && shortWs !== "—" ? (
                                <span>
                                  {" "}
                                  · Worksheet: <span className="font-medium text-slate-600 dark:text-slate-300">{shortWs}</span>
                                </span>
                              ) : null}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                                  st.className,
                                )}
                              >
                                {st.label}
                              </span>
                              <span
                                className={cn(
                                  "inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                                  pr.className,
                                )}
                              >
                                {pr.label}
                              </span>
                              <span className="text-[11px] text-muted-foreground">
                                {formatTaskAssignee(t)}
                              </span>
                            </div>
                            {t.description ? (
                              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                                {t.description}
                              </p>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-gradient-to-b from-card to-muted/20 shadow-sm dark:border-white/10 dark:from-slate-950 dark:to-slate-950/80">
            <CardHeader className="space-y-1 pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                  <Users className="size-4" />
                </span>
                Contacts
              </CardTitle>
              <p className="text-xs text-muted-foreground">
                Portal login uses the <span className="font-medium text-foreground">contact email</span> + password you set (not the entity email alone).
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex items-start gap-2 rounded-xl border border-border/50 bg-muted/20 p-3 text-xs text-muted-foreground dark:border-white/5">
                <Shield className="mt-0.5 size-3.5 shrink-0 text-indigo-600 dark:text-indigo-400" />
                <div>
                  <p className="font-medium text-foreground">What contacts can do in the portal</p>
                  <ul className="mt-1.5 list-inside list-disc space-y-0.5">
                    <li>View worksheets shared with them</li>
                    <li>Create tasks in their workspace</li>
                    <li>Update their profile in portal settings</li>
                  </ul>
                </div>
              </div>
              <div className="max-h-[min(52vh,480px)] space-y-2 overflow-y-auto pr-0.5">
              {(entity.contacts ?? []).map((c) => {
                const initials =
                  `${c.firstName?.[0] ?? ""}${(c.lastName?.[0] ?? c.firstName?.[1]) ?? ""}`.toUpperCase() || "?";
                return (
                <div
                  key={c.id}
                  className="flex gap-3 rounded-xl border border-border/50 bg-background/90 p-3 text-sm shadow-sm dark:border-white/10 dark:bg-slate-900/80"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-xs font-bold text-white shadow-inner">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                  <p className="font-semibold text-foreground">
                    {`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "—"}
                  </p>
                  {c.role ? (
                    <span className="mt-0.5 inline-block rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                      {c.role}
                    </span>
                  ) : null}
                  {c.email ? (
                    <a
                      className="mt-1 flex items-center gap-1.5 truncate text-xs text-indigo-600 hover:underline dark:text-indigo-400"
                      href={`mailto:${c.email}`}
                    >
                      <Mail className="size-3.5 shrink-0" />
                      {c.email}
                    </a>
                  ) : (
                    <p className="mt-1 text-xs text-muted-foreground">No email</p>
                  )}
                  {c.phone ? (
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Phone className="size-3.5 shrink-0" />
                      {c.phone}
                    </p>
                  ) : null}
                  {isStaff && c.email?.trim() ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-border/50 pt-2">
                      <span
                        className={cn(
                          "rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase",
                          c.hasPortalAccess
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200"
                            : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
                        )}
                      >
                        Portal {c.hasPortalAccess ? "on" : "off"}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="h-7 gap-1 text-[11px]"
                        onClick={() => {
                          setPortalPass("");
                          setPortalPass2("");
                          setPortalEnableAccess(true);
                          setPortalSendInvite(!c.hasPortalAccess);
                          setPortalModal({
                            contactId: c.id,
                            email: c.email!.trim(),
                            title: c.hasPortalAccess ? "Reset portal password" : "Enable portal login",
                          });
                        }}
                      >
                        <KeyRound className="size-3" />
                        {c.hasPortalAccess ? "Reset password" : "Set portal password"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-7 text-[11px] text-muted-foreground"
                        disabled={updateEntityContact.isPending}
                        onClick={() => {
                          void (async () => {
                            try {
                              await updateEntityContact.mutateAsync({
                                contactId: c.id,
                                payload: {
                                  hasPortalAccess: !c.hasPortalAccess,
                                  portalPassword: !c.hasPortalAccess ? undefined : "",
                                },
                              });
                              setToast({
                                type: "success",
                                text: !c.hasPortalAccess
                                  ? "Portal access enabled."
                                  : "Portal access disabled.",
                              });
                              setTimeout(() => setToast(null), 2500);
                            } catch (e) {
                              setToast({ type: "error", text: apiErrorMessage(e) });
                              setTimeout(() => setToast(null), 5000);
                            }
                          })();
                        }}
                      >
                        {!c.hasPortalAccess ? "Enable access" : "Disable access"}
                      </Button>
                      {c.hasPortalAccess ? (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="h-7 text-[11px] text-muted-foreground"
                          disabled={syncPortalLoginFromContact.isPending}
                          onClick={() => {
                            void (async () => {
                              try {
                                await syncPortalLoginFromContact.mutateAsync(c.id);
                                setToast({
                                  type: "success",
                                  text: "Login account synced. Try signing in again with this contact email.",
                                });
                                setTimeout(() => setToast(null), 3500);
                              } catch (e) {
                                setToast({ type: "error", text: apiErrorMessage(e) });
                                setTimeout(() => setToast(null), 5000);
                              }
                            })();
                          }}
                        >
                          {syncPortalLoginFromContact.isPending ? (
                            <Loader2 className="size-3 animate-spin" />
                          ) : (
                            "Repair login sync"
                          )}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                  </div>
                </div>
                );
              })}
              {(entity.contacts ?? []).length === 0 ? (
                <p className="rounded-lg border border-dashed border-border/60 py-8 text-center text-xs text-muted-foreground">
                  No contacts linked yet — add via Add Client wizard, CRM Contacts tab, or{" "}
                  <span className="font-medium text-foreground">Entity Manager → Edit</span> to create, link from
                  directory, or set ownership.
                </p>
              ) : null}
              </div>
            </CardContent>
          </Card>

        </div>
      </div>

      <div className="rounded-xl border border-border/70 bg-muted/20 px-4 py-3 dark:border-white/[0.08] dark:bg-white/[0.02]">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-x-6">
          <p className="text-xs text-muted-foreground">
            Created {entity.createdAt ? new Date(entity.createdAt).toLocaleDateString() : "—"}
            <span className="text-border"> · </span>
            Updated {entity.updatedAt ? new Date(entity.updatedAt).toLocaleDateString() : "—"}
          </p>
          <p className="text-sm tabular-nums text-foreground">
            <span className="font-medium">{entityWorksheets.length}</span>
            <span className="text-muted-foreground"> worksheets</span>
            <span className="mx-2 text-border">·</span>
            <span className="font-medium">{totalTaskItemsShown}</span>
            <span className="text-muted-foreground"> tasks</span>
            <span className="mx-2 text-border">·</span>
            <span className="font-medium">{entityOpenTasks.length}</span>
            <span className="text-muted-foreground"> open</span>
          </p>
        </div>
      </div>

      {portalModal ? (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="portal-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-950">
            <h2 id="portal-modal-title" className="text-base font-semibold">
              {portalModal.title}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Email for login: <span className="font-medium text-foreground">{portalModal.email}</span>
            </p>
            <div className="mt-3 rounded-lg border border-border/70 bg-muted/30 p-3 text-xs text-muted-foreground dark:border-white/10 dark:bg-white/[0.03]">
              <p className="font-medium text-foreground">What they can do</p>
              <ul className="mt-2 list-inside list-disc space-y-1">
                <li>Worksheets and files shared with them</li>
                <li>Tasks in their workspace</li>
                <li>Own profile details</li>
              </ul>
            </div>
            <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={portalEnableAccess}
                onChange={(e) => setPortalEnableAccess(e.target.checked)}
              />
              Portal access enabled
            </label>
            <label className="mt-3 block text-xs text-muted-foreground">
              New password
              <Input
                type="password"
                autoComplete="new-password"
                className="mt-1"
                value={portalPass}
                onChange={(e) => setPortalPass(e.target.value)}
                disabled={!portalEnableAccess}
              />
            </label>
            <label className="mt-2 block text-xs text-muted-foreground">
              Confirm password
              <Input
                type="password"
                autoComplete="new-password"
                className="mt-1"
                value={portalPass2}
                onChange={(e) => setPortalPass2(e.target.value)}
                disabled={!portalEnableAccess}
              />
            </label>
            <label className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
              <input
                type="checkbox"
                checked={portalSendInvite}
                onChange={(e) => setPortalSendInvite(e.target.checked)}
                disabled={!portalEnableAccess}
              />
              Send portal invite email
            </label>
            <div className="mt-4 flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setPortalModal(null);
                  setPortalPass("");
                  setPortalPass2("");
                  setPortalEnableAccess(true);
                  setPortalSendInvite(false);
                }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="bg-indigo-600 text-white hover:bg-indigo-700"
                disabled={updateEntityContact.isPending || sendPortalInvite.isPending}
                onClick={() => {
                  if (portalEnableAccess && portalPass.length < 6) {
                    setToast({ type: "error", text: "Password must be at least 6 characters." });
                    setTimeout(() => setToast(null), 3000);
                    return;
                  }
                  if (portalEnableAccess && portalPass !== portalPass2) {
                    setToast({ type: "error", text: "Passwords do not match." });
                    setTimeout(() => setToast(null), 3000);
                    return;
                  }
                  void (async () => {
                    try {
                      await updateEntityContact.mutateAsync({
                        contactId: portalModal.contactId,
                        payload: {
                          hasPortalAccess: portalEnableAccess,
                          portalPassword: portalEnableAccess ? portalPass : "",
                        },
                      });
                      if (portalEnableAccess && portalSendInvite) {
                        await sendPortalInvite.mutateAsync(portalModal.email);
                      }
                      setPortalModal(null);
                      setPortalPass("");
                      setPortalPass2("");
                      setPortalEnableAccess(true);
                      setPortalSendInvite(false);
                      setToast({
                        type: "success",
                        text: portalEnableAccess
                          ? portalSendInvite
                            ? "Portal access saved and invite sent."
                            : "Portal access/password saved."
                          : "Portal access disabled.",
                      });
                      setTimeout(() => setToast(null), 4000);
                    } catch (e) {
                      setToast({ type: "error", text: apiErrorMessage(e) });
                      setTimeout(() => setToast(null), 5000);
                    }
                  })();
                }}
              >
                {updateEntityContact.isPending || sendPortalInvite.isPending ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  "Save"
                )}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          className={`fixed bottom-4 right-4 z-[250] rounded-xl border px-4 py-3 text-sm shadow-lg ${
            toast.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {toast.text}
        </div>
      ) : null}
      </div>
    </section>

    {isStaff ? (
      <CrmModalShell
        open={openAddEntityModal}
        onClose={() => setOpenAddEntityModal(false)}
        title="Add entity"
        subtitle="Adds another legal entity in this workspace (company, trust, individual). Contacts can be shared or new."
        maxWidth="max-w-5xl"
        bodyClassName="max-h-[85vh] space-y-3"
        panelClassName="shadow-[0_25px_80px_-20px_rgba(67,56,202,0.35)] ring-1 ring-indigo-500/10 dark:shadow-[0_25px_80px_-20px_rgba(0,0,0,0.65)]"
      >
        {openAddEntityModal ? (
          <AddClientWizard
            key="detail-add-entity"
            onCreated={(opts) => {
              if (!opts?.keepOpen) setOpenAddEntityModal(false);
              void refetchEntities();
              if (opts?.lastEntityId) setSelectedEntityId(opts.lastEntityId);
            }}
          />
        ) : null}
      </CrmModalShell>
    ) : null}
    </TabsContent>

    <TabsContent value="entity-manager" className="mt-0 p-4 md:p-6">
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-foreground">
              {clientContactName ? `${clientContactName} — All Entities` : "All Entities (this client)"}
            </h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              All legal entities belonging to this client. Click any row to open its detail.
            </p>
          </div>
          {isStaff && (
            <Button
              size="sm"
              className="gap-1.5 bg-indigo-600 text-white hover:bg-indigo-700"
              onClick={() => setOpenAddEntityModal(true)}
            >
              <Plus className="size-3.5" /> Add entity
            </Button>
          )}
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-border/60 bg-muted/10 dark:border-white/10">
          <table className="w-full text-sm">
            <thead className="border-b border-border/60 bg-muted/60 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground dark:border-white/10 dark:bg-white/[0.03]">
              <tr>
                <th className="px-4 py-3">Entity</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">ABN</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {/* Current entity row */}
              {(() => {
                const typeLabel = (entity.entityType ?? "")
                  .replace(/_/g, " ")
                  .replace(/\b\w/g, (l: string) => l.toUpperCase());
                return (
                  <tr className="border-b border-border/40 bg-indigo-50/60 dark:border-white/[0.06] dark:bg-indigo-500/[0.05]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="flex size-7 items-center justify-center rounded-lg bg-indigo-500/15 text-[10px] font-bold text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-300">
                          {(entity.entityName ?? "?").slice(0, 2).toUpperCase()}
                        </span>
                        <div>
                          <p className="font-semibold text-foreground">{entity.entityName}</p>
                          {(entity as any).tradingName && (entity as any).tradingName !== entity.entityName && (
                            <p className="text-[10px] text-muted-foreground">t/a {(entity as any).tradingName}</p>
                          )}
                        </div>
                        <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                          Viewing
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{typeLabel}</td>
                    <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{entity.abn || "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        entity.status === "ACTIVE"
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                          : "bg-muted text-muted-foreground"
                      }`}>
                        {entity.status === "ACTIVE" ? "Active" : entity.status ?? "Unknown"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{entity.email || "—"}</td>
                    <td className="px-4 py-3 text-right">
                      <span className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">Current</span>
                    </td>
                  </tr>
                );
              })()}

              {/* Related entities */}
              {relatedEntities.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-sm text-muted-foreground">
                    No other entities found for this client. Use <strong>Add entity</strong> to create more.
                  </td>
                </tr>
              ) : (
                relatedEntities.map((rel) => {
                  const relTypeLabel = (rel.entityType ?? "")
                    .replace(/_/g, " ")
                    .replace(/\b\w/g, (l: string) => l.toUpperCase());
                  const wsCount = (() => {
                    const prefix = `${rel.entityName} / `;
                    return worksheets.filter((w) => w.name.startsWith(prefix)).length;
                  })();
                  const relInitials = rel.entityName.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
                  return (
                    <tr
                      key={rel.id}
                      className="border-b border-border/40 transition-colors hover:bg-muted/40 dark:border-white/[0.05] dark:hover:bg-white/[0.03] cursor-pointer"
                      onClick={() => setSelectedEntityId(rel.id)}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-muted/80 text-[10px] font-bold text-muted-foreground dark:bg-white/10">
                            {relInitials || "?"}
                          </span>
                          <div>
                            <p className="font-medium text-foreground">{rel.entityName}</p>
                            {(rel as any).tradingName && (rel as any).tradingName !== rel.entityName && (
                              <p className="text-[10px] text-muted-foreground">t/a {(rel as any).tradingName}</p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{relTypeLabel}</td>
                      <td className="px-4 py-3 font-mono text-xs text-muted-foreground">{(rel as any).abn || "—"}</td>
                      <td className="px-4 py-3">
                        <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          rel.status === "ACTIVE"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                            : "bg-muted text-muted-foreground"
                        }`}>
                          {rel.status === "ACTIVE" ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">{(rel as any).email || "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {wsCount > 0 && (
                            <span className="text-[11px] text-muted-foreground mr-2">{wsCount} ws</span>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-7 gap-1 text-xs"
                            onClick={(ev) => { ev.stopPropagation(); setSelectedEntityId(rel.id); }}
                          >
                            <Eye className="size-3.5" /> Open
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Child entities (parentEntityId) section */}
        {(() => {
          const children = entities.filter((e) => (e as any).parentEntityId === selectedEntityId);
          if (!children.length) return null;
          return (
            <div className="space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                Child / subsidiary entities ({children.length})
              </p>
              <div className="overflow-x-auto rounded-xl border border-border/60 dark:border-white/10">
                <table className="w-full text-sm">
                  <tbody>
                    {children.map((child) => {
                      const childTypeLabel = (child.entityType ?? "")
                        .replace(/_/g, " ")
                        .replace(/\b\w/g, (l: string) => l.toUpperCase());
                      return (
                        <tr
                          key={child.id}
                          className="border-b border-border/40 last:border-0 cursor-pointer hover:bg-muted/40 dark:border-white/[0.05] dark:hover:bg-white/[0.03] transition-colors"
                          onClick={() => setSelectedEntityId(child.id)}
                        >
                          <td className="px-4 py-3">
                            <p className="font-medium text-foreground">{child.entityName}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">{childTypeLabel}</td>
                          <td className="px-4 py-3">
                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              child.status === "ACTIVE"
                                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                                : "bg-muted text-muted-foreground"
                            }`}>
                              {child.status === "ACTIVE" ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button size="sm" variant="outline" className="h-7 gap-1 text-xs"
                              onClick={(ev) => { ev.stopPropagation(); setSelectedEntityId(child.id); }}>
                              <Eye className="size-3.5" /> Open
                            </Button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </div>
    </TabsContent>

    <TabsContent value="verification" className="mt-0 p-4 md:p-6">
      <VerificationPanel entityId={selectedEntityId ?? null} />
    </TabsContent>
    </Tabs>
  );
}
