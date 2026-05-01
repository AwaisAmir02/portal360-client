"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useCrmV2EntityDetail, useCrmV2Timeline } from "@/hooks/crm-v2/use-crm-v2";
import { useCrmV2Entities } from "@/hooks/crm-v2/use-crm-v2";
import { useCrmV2Mutations } from "@/hooks/crm-v2/use-crm-v2";
import { apiErrorMessage } from "@/lib/api-client";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import { useCreateWorksheetMutation } from "@/hooks/use-create-worksheet";
import { useCreateTaskMutation } from "@/hooks/use-create-task";
import { useTasksListQuery, type ApiTaskRow } from "@/hooks/use-tasks-list";
import { getApiTaskPriorityPresentation, getApiTaskStatusPresentation } from "@/lib/api-task-display";
import type { CrmTimelineItem } from "@/lib/crm-v2/types";
import { cn } from "@/lib/utils";
import { useCrmV2Store } from "@/lib/crm-v2/store";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Button } from "@/components/ui/button";
import {
  Building2,
  Calendar,
  CheckSquare,
  ChevronDown,
  FileText,
  Globe,
  KeyRound,
  Landmark,
  Loader2,
  Mail,
  MapPin,
  Plus,
  StickyNote,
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

export function EntityDetailWorkspace() {
  const { selectedEntityId, setSelectedEntityId } = useCrmV2Store();
  const { data: session } = usePortalSession();
  const { role } = derivePortalLabels(session);
  const isStaff = role === "USER";
  const { data: entitiesData } = useCrmV2Entities();
  const { data: worksheets = [] } = useWorksheetsListQuery();
  const { data: allTasks = [], isLoading: tasksLoading } = useTasksListQuery();
  const createWorksheet = useCreateWorksheetMutation();
  const createTask = useCreateTaskMutation();
  const entities = useMemo(() => entitiesData?.rows ?? [], [entitiesData]);
  const { data: entityRaw, isLoading: detailLoading } = useCrmV2EntityDetail(selectedEntityId ?? undefined);
  const { data: timeline, isLoading: timelineLoading } = useCrmV2Timeline(selectedEntityId ?? undefined);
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
  } = useCrmV2Mutations();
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

  if (!selectedEntityId && entities.length === 0) {
    return (
      <section className="rounded-2xl border bg-white p-6 text-sm text-muted-foreground dark:border-white/10 dark:bg-slate-900">
        No entities found yet. Add one from Clients tab, then open detail workspace.
      </section>
    );
  }

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-950">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 dark:border-white/10 dark:bg-white/[0.03]">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">Entity profile</p>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            {detailLoading ? "…" : entity.entityName ?? "—"}
          </h3>
          {!detailLoading ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 ring-1 ring-emerald-200">
                {entity.status === "INACTIVE" ? "Inactive" : "Active"}
              </span>
              <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-medium text-amber-900 ring-1 ring-amber-200">
                {entity.entityType === "INDIVIDUAL"
                  ? "Individual"
                  : entity.entityType === "TRUST"
                    ? "Trust"
                    : "Primary Company"}
              </span>
            </div>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-muted-foreground">Switch entity</span>
          <SelectField
            className="h-9 min-w-[260px] text-xs"
            value={selectedEntityId ?? ""}
            onChange={(e) => setSelectedEntityId(e.target.value || null)}
          >
            <option value="">Select entity</option>
            {entities.map((e) => (
              <option key={e.id} value={e.id}>
                {e.entityName}
              </option>
            ))}
          </SelectField>
        </div>
      </div>

      {!detailLoading && selectedEntityId && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            {
              label: "Status",
              value: entity.status === "INACTIVE" ? "Inactive" : "Active",
              colorClass: entity.status === "INACTIVE"
                ? "bg-slate-500/15 text-slate-600 dark:text-slate-300"
                : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
            },
            {
              label: "Active Tasks",
              value: String(entityOpenTasks.filter((t) => t.status !== "COMPLETED" && !["OVERDUE"].includes(t.status as string)).length),
              colorClass: "bg-indigo-500/15 text-indigo-700 dark:text-indigo-400",
            },
            {
              label: "Overdue Tasks",
              value: String(entityOpenTasks.filter((t) => {
                if (!t.dueDate) return false;
                return new Date(t.dueDate) < new Date() && t.status !== "COMPLETED";
              }).length),
              colorClass: "bg-red-500/15 text-red-700 dark:text-red-400",
            },
            {
              label: "Contacts",
              value: String((entity.contacts ?? []).length),
              colorClass: "bg-violet-500/15 text-violet-700 dark:text-violet-400",
            },
          ].map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-border/60 bg-white p-4 shadow-sm dark:border-white/10 dark:bg-slate-900"
            >
              <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
              <p className={`mt-1 text-2xl font-bold tabular-nums ${card.colorClass}`}>{card.value}</p>
            </div>
          ))}
        </div>
      )}

      {!detailLoading && (entity as { notes?: string | null }).notes && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 px-4 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-900/20 dark:text-amber-300">
          <span className="font-semibold">Notes: </span>{(entity as { notes?: string | null }).notes}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(280px,340px)_minmax(0,1fr)_300px]">
        <div className="space-y-3 xl:sticky xl:top-20 xl:h-fit">
          <Card className="border-slate-200/80 bg-slate-50/60 dark:bg-slate-900">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 className="size-4 text-indigo-600" />
                Overview
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {detailLoading ? (
                <div className="space-y-2">
                  <div className="h-4 w-2/3 animate-pulse rounded bg-slate-200" />
                  <div className="h-3 w-full animate-pulse rounded bg-slate-200" />
                </div>
              ) : (
                <>
                  <p className="text-xs text-muted-foreground">
                    Trading as <span className="font-medium text-slate-800 dark:text-slate-200">{entity.tradingName || "—"}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Email{" "}
                    {entity.email ? (
                      <a className="text-indigo-600 hover:underline" href={`mailto:${entity.email}`}>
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

          <details open className="group rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold">
              Registration & compliance
              <ChevronDown className="size-4 shrink-0 transition group-open:rotate-180" />
            </summary>
            <div className="space-y-2 border-t px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
              <Row icon={<Landmark className="size-3.5" />} label="ABN" value={entity.abn || "—"} />
              <Row icon={<Landmark className="size-3.5" />} label="ACN" value={entity.acn || "—"} />
              <Row icon={<Landmark className="size-3.5" />} label="TFN" value={entity.tfn ? "••••••• (protected)" : "—"} />
              {entity.ausKey && (
                <Row icon={<KeyRound className="size-3.5" />} label="AUSkey" value="••••••• (protected)" />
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
              {entity.clientAlert?.trim() ? (
                <Row icon={<StickyNote className="size-3.5" />} label="Client alert" value={entity.clientAlert} />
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

          <details open className="group rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold">
              Address & financials
              <ChevronDown className="size-4 shrink-0 transition group-open:rotate-180" />
            </summary>
            <div className="space-y-2 border-t px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
              <Row icon={<Globe className="size-3.5" />} label="Registered address" value={addressLine || "—"} />
              <Row icon={<MapPin className="size-3.5" />} label="Country" value={entity.country || "—"} />
              <p>
                <span className="text-muted-foreground">Financial year:</span>{" "}
                {entity.financialYearType || "—"}
              </p>
              <p>
                <span className="text-muted-foreground">Currency:</span> {entity.currency || "AUD"}
              </p>
            </div>
          </details>

          <details className="group rounded-xl border border-slate-200/80 bg-white dark:border-white/10 dark:bg-slate-900">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold">
              Ownership
              <ChevronDown className="size-4 shrink-0 transition group-open:rotate-180" />
            </summary>
            <div className="space-y-2 border-t px-4 py-3 text-xs">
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

          <Card className="border-dashed border-indigo-200 bg-indigo-50/40">
            <CardHeader className="pb-1">
              <CardTitle className="text-sm">Worksheets</CardTitle>
            </CardHeader>
            <CardContent className="text-xs text-slate-600 dark:text-slate-400">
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
              <div className="mt-2 overflow-hidden rounded-2xl border border-border/60 bg-white/95 p-2 shadow-sm dark:border-white/10 dark:bg-neutral-900/95">
                <p className="px-1.5 pb-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  Tasks in these worksheets
                </p>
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
          <Card className="border-slate-200/80 dark:border-white/10">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Workspaces & worksheet tasks</CardTitle>
              <p className="text-xs text-muted-foreground">
                Worksheets whose name starts with{" "}
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {entity.entityName || "…"} /
                </span>{" "}
                — tasks from the Tasks module for those worksheets.
              </p>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Workspaces
                </p>
                <div className="overflow-hidden rounded-2xl border border-border/60 bg-white/95 shadow-sm dark:border-white/10 dark:bg-neutral-900/95">
                  <div className="overflow-x-auto">
                  <table className="w-full min-w-[520px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-border/60 bg-muted/30 text-[11px] font-bold uppercase tracking-wide text-muted-foreground dark:border-white/10">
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
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Tasks in these worksheets
                </p>
                <div className="max-h-[min(48vh,420px)] overflow-hidden rounded-2xl border border-border/60 bg-white/95 shadow-sm dark:border-white/10 dark:bg-neutral-900/95">
                  <div className="max-h-[min(48vh,420px)] overflow-x-auto overflow-y-auto">
                  <table className="w-full min-w-[860px] text-left text-sm">
                    <thead>
                      <tr className="sticky top-0 z-10 border-b border-border/60 bg-muted/30 text-[11px] font-bold uppercase tracking-wide text-muted-foreground dark:border-white/10">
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
        </div>

        <div className="space-y-4">
          <Card className="bg-slate-50/60 dark:bg-slate-900">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Users className="size-4 text-indigo-600" />
                Contacts
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-[11px] text-muted-foreground">
                Client portal sign-in uses the <strong>contact email</strong> and the portal password you set — not the company entity email alone.
              </p>
              <div className="rounded-xl border border-border/60 bg-background/70 p-3 text-xs text-muted-foreground dark:border-white/10 dark:bg-white/[0.03]">
                <p className="font-semibold text-foreground">Client portal access includes</p>
                <ul className="mt-1 space-y-1">
                  <li>- View only their own worksheets</li>
                  <li>- Create tasks for their own workspace</li>
                  <li>- Update their profile details in portal settings</li>
                </ul>
              </div>
              {(entity.contacts ?? []).slice(0, 6).map((c) => (
                <div key={c.id} className="rounded-lg border bg-white p-2 text-sm dark:border-white/10 dark:bg-slate-900">
                  <p className="font-medium">{c.firstName} {c.lastName || ""}</p>
                  <p className="text-xs text-muted-foreground">{c.email || ""}</p>
                  {isStaff && c.email?.trim() ? (
                    <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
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
              ))}
              {(entity.contacts ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground">No contacts linked.</p>
              ) : null}
            </CardContent>
          </Card>

          <Card className="bg-slate-50/60 dark:bg-slate-900">
            <CardHeader>
              <CardTitle className="text-base">Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="grid grid-cols-2 gap-2">
              <Button size="sm" variant="outline"><CheckSquare className="mr-1 size-4" />Task</Button>
              <Button size="sm" variant="outline"><Calendar className="mr-1 size-4" />Meeting</Button>
              <Button size="sm" variant="outline"><StickyNote className="mr-1 size-4" />Note</Button>
              <Button size="sm" variant="outline"><Mail className="mr-1 size-4" />Email</Button>
              <Button size="sm" variant="outline" className="col-span-2"><FileText className="mr-1 size-4" />Files & Integrations</Button>
            </CardContent>
          </Card>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <Card className="border-slate-200/80">
          <CardHeader className="pb-1">
            <CardTitle className="text-sm">Activity summary</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-wrap gap-4 text-sm">
            <div>
              <p className="text-2xl font-bold text-indigo-600">{entityWorksheets.length}</p>
              <p className="text-xs text-muted-foreground">Worksheets</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-600">{totalTaskItemsShown}</p>
              <p className="text-xs text-muted-foreground">Tasks (CRM + worksheets)</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-violet-600">{entityOpenTasks.length}</p>
              <p className="text-xs text-muted-foreground">Open worksheet tasks</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-slate-200/80">
          <CardHeader className="pb-1">
            <CardTitle className="text-sm">Dates</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            <p>
              Created:{" "}
              {entity.createdAt ? new Date(entity.createdAt).toLocaleDateString() : "—"}
            </p>
            <p className="mt-1">
              Updated:{" "}
              {entity.updatedAt ? new Date(entity.updatedAt).toLocaleDateString() : "—"}
            </p>
          </CardContent>
        </Card>
        <Card className="border-slate-200/80">
          <CardHeader className="pb-1">
            <CardTitle className="text-sm">Next steps</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-muted-foreground">
            <p>Use the Clients tab to return to the full list. Edit opens the complete entity form.</p>
            <p>Worksheets and their tasks now reflect from Tasks module for this entity.</p>
          </CardContent>
        </Card>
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
            <div className="mt-3 rounded-xl border border-border/60 bg-background/70 p-3 text-xs text-muted-foreground dark:border-white/10 dark:bg-white/[0.03]">
              <p className="font-semibold text-foreground">Portal permissions for this contact</p>
              <ul className="mt-1 space-y-1">
                <li>- Can open own worksheets and files shared with them</li>
                <li>- Can create tasks in their own workspace context</li>
                <li>- Can manage personal profile details</li>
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
    </section>
  );
}
