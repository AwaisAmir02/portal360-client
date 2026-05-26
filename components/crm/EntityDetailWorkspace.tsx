"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

import { Fragment, useEffect, useMemo, useState, type ComponentType, type ReactNode } from "react";
import {
  useCrmEntityBillingSummary,
  useCrmEntityDetail,
  useCrmEntities,
  useCrmHierarchy,
  useCrmMutations,
  useCrmTimeline,
} from "@/hooks/crm/use-crm";
import { useQuery } from "@tanstack/react-query";
import { getClientRecord } from "@/lib/crm/api";
import { apiErrorMessage } from "@/lib/api-client";
import { isPlanLimitError } from "@/lib/limit-errors";
import { PlanUpgradeModal } from "@/components/billing/PlanUpgradeModal";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import { useCreateWorksheetMutation } from "@/hooks/use-create-worksheet";
import { useTasksListItemsQuery, type ApiTaskRow } from "@/hooks/use-tasks-list";
import { cn } from "@/lib/utils";
import Link from "next/link";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { useCrmStore } from "@/lib/crm/store";
import { EntityEditForm } from "@/components/crm/EntityEditForm";
import { CrmVisualHierarchy } from "@/components/crm/CrmVisualHierarchy";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { VerifimeEntityKycCard } from "@/components/crm/verifime/VerifimeEntityKycCard";
import { CrmEntityFinancialsTab } from "@/components/crm/entity-detail/CrmEntityFinancialsTab";
import { CrmProtectedFieldInline } from "@/components/crm/CrmProtectedFieldInline";
import EntityComplianceTab from "@/components/compliance/EntityComplianceTab";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { CrmTimelineItem } from "@/lib/crm/types";
import { crmEntityLabel } from "@/lib/crm/display-labels";
import {
  AlertTriangle,
  BadgeDollarSign,
  Building2,
  Clock,
  ExternalLink,
  Globe,
  KeyRound,
  Landmark,
  LayoutGrid,
  ListTodo,
  Loader2,
  Mail,
  MapPin,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  StickyNote,
  Users,
  Pencil,
  Calendar,
  Wallet,
  CheckCircle2,
  Video,
  GitBranch,
  Search,
  Star,
  FileCheck2,
} from "lucide-react";

interface EntityDetailWorkspaceProps {
  onEditContact?: (id: string) => void;
  /** Opens the global “add contact” flow scoped to the current entity (set by parent). */
  onRequestAddContact?: () => void;
  /** When opened from the client workspace, scope hierarchy to that client’s linked entities. */
  scopedClientRecordId?: string | null;
  justCreated?: boolean;
}

function entityInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${(parts[0]![0] ?? "").toUpperCase()}${(parts[1]![0] ?? "").toUpperCase()}`;
}

function DetailRow({
  label,
  value,
  icon: Icon,
  isProtected,
  onRevealWithPassword,
}: {
  label: string;
  value?: string | null;
  icon?: ComponentType<{ className?: string }>;
  isProtected?: boolean;
  onRevealWithPassword?: (password: string) => Promise<string | null | undefined>;
}) {
  return (
    <div className="grid grid-cols-1 gap-1 border-b border-border/35 py-2.5 last:border-0 sm:grid-cols-[minmax(0,11rem)_1fr] sm:items-start sm:gap-4">
      <div className="flex items-center gap-2 text-muted-foreground">
        {Icon ? <Icon className="size-3.5 shrink-0 opacity-60" /> : null}
        <span className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground/85">{label}</span>
      </div>
      <div className="min-w-0 sm:text-right">
        {isProtected && onRevealWithPassword ? (
          <div className="text-sm font-semibold sm:inline-flex sm:max-w-full sm:justify-end">
            <CrmProtectedFieldInline
              label={label}
              displayValue={value}
              isProtected
              onReveal={onRevealWithPassword}
            />
          </div>
        ) : (
          <span className="break-words text-sm font-semibold leading-snug text-foreground">{value || "—"}</span>
        )}
      </div>
    </div>
  );
}

function activityTypeMeta(type: "TASK" | "MEETING" | "NOTE" | "EMAIL_LOG") {
  if (type === "TASK") return { label: "Task", dot: "bg-blue-500", icon: Clock };
  if (type === "MEETING") return { label: "Meeting", dot: "bg-violet-500", icon: Users };
  if (type === "EMAIL_LOG") return { label: "Email", dot: "bg-amber-500", icon: Mail };
  return { label: "Note", dot: "bg-slate-500", icon: StickyNote };
}

function TimelineEntryRow({ item }: { item: CrmTimelineItem }) {
  const meta = activityTypeMeta(item.type);
  const at = item.happenedAt;
  const when = at
    ? `${new Date(at).toLocaleDateString()} · ${new Date(at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`
    : "—";
  const snippet =
    [item.content, item.notes, item.body, item.description].find((s) => typeof s === "string" && String(s).trim()) ?? "";
  const preview = snippet.trim().length > 140 ? `${snippet.trim().slice(0, 140)}…` : snippet.trim();

  return (
    <div className="relative flex gap-4 pb-6 last:pb-0">
      <div
        className={cn(
          "flex size-10 shrink-0 items-center justify-center rounded-xl border border-border/80 bg-card shadow-sm",
        )}
      >
        <meta.icon className={cn("size-4", meta.dot.replace("bg-", "text-"))} />
      </div>
      <div className="min-w-0 flex-1 border-b border-border/40 pb-6 last:border-b-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
            {meta.label}
          </span>
          <span className="text-xs text-muted-foreground">{when}</span>
        </div>
        <p className="mt-1.5 text-sm font-semibold leading-snug text-foreground">{item.title}</p>
        {preview ? <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{preview}</p> : null}
      </div>
    </div>
  );
}

function EntityActivityComposerBar({
  activityType,
  onActivityTypeChange,
  activityTitle,
  onActivityTitleChange,
  activityPlaceholder,
  compact,
  disabled,
  isPosting,
  onPost,
  footer,
}: {
  activityType: "TASK" | "MEETING" | "NOTE" | "EMAIL_LOG";
  onActivityTypeChange: (t: "TASK" | "MEETING" | "NOTE" | "EMAIL_LOG") => void;
  activityTitle: string;
  onActivityTitleChange: (s: string) => void;
  activityPlaceholder: string;
  compact?: boolean;
  disabled: boolean;
  isPosting: boolean;
  onPost: () => void;
  footer?: ReactNode;
}) {
  return (
    <div className={cn("rounded-xl border border-border/60 bg-card p-3 shadow-sm", !compact && "p-4")}>
      {!compact ? (
        <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Add to CRM timeline</p>
      ) : null}
      <div className={cn("grid gap-2", !compact && "lg:grid-cols-[auto_minmax(0,1fr)_auto]", compact && "lg:grid-cols-[auto_minmax(0,1fr)_auto]")}>
        <div
          role="tablist"
          aria-label="Activity type"
          className="inline-flex w-fit shrink-0 gap-1 rounded-lg border border-border/60 bg-muted/25 p-1"
        >
          {(
            [
              { key: "NOTE" as const, label: "Note" },
              { key: "TASK" as const, label: "Task" },
              { key: "MEETING" as const, label: "Meeting" },
            ] as const
          ).map(({ key, label }) => (
            <Button
              key={key}
              type="button"
              role="tab"
              aria-selected={activityType === key}
              size="sm"
              variant={activityType === key ? "default" : "ghost"}
              className={cn(
                "h-8 rounded-md px-3 text-xs font-semibold",
                activityType === key && "bg-indigo-600 text-white hover:bg-indigo-600",
              )}
              onClick={() => onActivityTypeChange(key)}
            >
              {label}
            </Button>
          ))}
        </div>
        <Input
          placeholder={activityPlaceholder}
          className="h-9 min-w-0 rounded-lg border-border/60 bg-background text-sm"
          value={activityTitle}
          onChange={(e) => onActivityTitleChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && activityTitle.trim() && !disabled) {
              e.preventDefault();
              onPost();
            }
          }}
        />
        <Button
          type="button"
          size="sm"
          className="h-9 shrink-0 rounded-lg bg-indigo-600 px-5 font-semibold text-white hover:bg-indigo-700"
          disabled={disabled || !activityTitle.trim()}
          onClick={onPost}
        >
          {isPosting ? "Posting…" : "Post"}
        </Button>
      </div>
      {footer ? <div className="mt-3 text-[11px] leading-relaxed text-muted-foreground">{footer}</div> : null}
    </div>
  );
}

const entityTabTriggerCls =
  "gap-2 rounded-none border-b-2 border-transparent px-4 py-3 text-sm font-semibold text-muted-foreground shadow-none data-[state=active]:border-indigo-600 data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none";

type EntityMainTab = "overview" | "structure" | "tasks" | "meetings" | "notes" | "financials";
type TaskSortMode = "due" | "priority" | "updated" | "title";

function timelineSortKey(item: CrmTimelineItem): number {
  for (const c of [item.happenedAt, item.meetingDate, item.dueDate]) {
    if (!c) continue;
    const t = new Date(c).getTime();
    if (!Number.isNaN(t)) return t;
  }
  return 0;
}

function sortTimelineDesc(items: CrmTimelineItem[]): CrmTimelineItem[] {
  return [...items].sort((a, b) => {
    const d = timelineSortKey(b) - timelineSortKey(a);
    if (d !== 0) return d;
    return String(b.id).localeCompare(String(a.id));
  });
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

export function EntityDetailWorkspace({
  onEditContact,
  onRequestAddContact,
  scopedClientRecordId,
  justCreated,
}: EntityDetailWorkspaceProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { selectedEntityId, setSelectedEntityId } = useCrmStore();
  const { data: session } = usePortalSession();
  const { role } = derivePortalLabels(session);
  const isStaff = role === "USER" || role === "ADMIN";
  const { data: entitiesData } = useCrmEntities();
  const { data: worksheets = [] } = useWorksheetsListQuery();
  const createWorksheet = useCreateWorksheetMutation();
  const { data: allTasks = [] } = useTasksListItemsQuery({ pageSize: 500 });
  const entities = useMemo(() => entitiesData?.rows ?? [], [entitiesData]);
  const { data: entityRaw, isLoading: detailLoading } = useCrmEntityDetail(selectedEntityId ?? undefined);
  const { data: billing } = useCrmEntityBillingSummary(selectedEntityId ?? undefined, isStaff);
  const { data: timeline } = useCrmTimeline(selectedEntityId ?? undefined);
  const { data: hierarchyApi, isLoading: hierarchyLoading } = useCrmHierarchy();
  const { data: scopedClientPayload, isLoading: scopedClientLoading } = useQuery({
    queryKey: ["crm", "client-record", scopedClientRecordId],
    queryFn: () => getClientRecord(scopedClientRecordId!),
    enabled: Boolean(scopedClientRecordId?.trim()),
  });

  const structureHierarchyData = useMemo(() => {
    const hs = hierarchyApi?.entities ?? [];
    const ownershipsRaw = hierarchyApi?.ownerships ?? [];
    const engagementsRaw = hierarchyApi?.engagements ?? [];

    if (scopedClientRecordId?.trim() && scopedClientPayload?.record) {
      const cr = scopedClientPayload.record;
      const linked = new Set<string>();
      if (cr.primaryEntityId?.trim()) linked.add(cr.primaryEntityId.trim());
      for (const l of cr.entityLinks ?? []) {
        if (l.entity?.id) linked.add(l.entity.id);
      }
      const entities = hs.filter((e) => linked.has(e.id));
      const ownerships = ownershipsRaw.filter(
        (o) => linked.has(o.entityId) || (o.ownerEntityId && linked.has(o.ownerEntityId)),
      );
      const engagements = (engagementsRaw ?? []).filter((en) => en.entityId && linked.has(en.entityId));
      return {
        entities,
        hierarchyEntities: hs,
        ownerships,
        engagements,
        clientGroups: [scopedClientPayload.record],
      };
    }

    if (!selectedEntityId) {
      return {
        entities: hs,
        hierarchyEntities: hs,
        ownerships: ownershipsRaw,
        engagements: engagementsRaw ?? [],
        clientGroups: [],
      };
    }

    const subtreeIds = new Set<string>();
    const walkDown = (pid: string) => {
      subtreeIds.add(pid);
      for (const e of hs) {
        if (e.parentEntityId === pid) walkDown(e.id);
      }
    };
    walkDown(selectedEntityId);
    const entities = hs.filter((e) => subtreeIds.has(e.id));
    const ownerships = ownershipsRaw.filter(
      (o) => subtreeIds.has(o.entityId) || (o.ownerEntityId && subtreeIds.has(o.ownerEntityId)),
    );
    const engagements = (engagementsRaw ?? []).filter((en) => en.entityId && subtreeIds.has(en.entityId));
    return {
      entities,
      hierarchyEntities: hs,
      ownerships,
      engagements,
      clientGroups: [],
    };
  }, [hierarchyApi, selectedEntityId, scopedClientRecordId, scopedClientPayload?.record]);

  const entity = useMemo(() => (entityRaw ?? {}) as any, [entityRaw]);

  const { createTimelineItem, revealProtectedField, syncPortalLoginFromContact } = useCrmMutations();
  const [activityTitle, setActivityTitle] = useState("");
  const [activityType, setActivityType] = useState<"TASK" | "MEETING" | "NOTE" | "EMAIL_LOG">("NOTE");
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [planUpgradeOpen, setPlanUpgradeOpen] = useState(false);
  const [planUpgradeReason, setPlanUpgradeReason] = useState<string | null>(null);
  const [entitySwitcherOpen, setEntitySwitcherOpen] = useState(false);
  const [entitySwitcherSearch, setEntitySwitcherSearch] = useState("");
  const [editEntityOpen, setEditEntityOpen] = useState(false);
  const [portalSyncContactId, setPortalSyncContactId] = useState<string | null>(null);
  const [mainTab, setMainTab] = useState<EntityMainTab>("overview");

  const addressLine = [entity.street, entity.suburb, entity.state, entity.postcode].filter(Boolean).join(", ");
  /** Tasks lists worksheets by naming convention — DB worksheet has no entityId (see Prisma `Worksheet`). */
  const entityDisplayName = String(entity.entityName ?? "").trim();
  const entityWorksheets = useMemo(() => {
    if (!entityDisplayName) return [];
    const canonical = `${entityDisplayName} /`;
    const lower = entityDisplayName.toLowerCase();
    return worksheets
      .filter((w) => {
        const n = w.name.trim();
        if (n.startsWith(canonical)) return true;
        if (n.startsWith(`${entityDisplayName}/`)) return true;
        if (n.toLowerCase() === lower) return true;
        return false;
      })
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [worksheets, entityDisplayName]);
  const entityTasks = useMemo(() => {
    const ids = new Set(entityWorksheets.map((w) => w.id));
    return allTasks.filter((t) => ids.has(t.worksheetId));
  }, [allTasks, entityWorksheets]);

  const [taskSort, setTaskSort] = useState<TaskSortMode>("due");

  const productivityTasksOrdered = useMemo(() => {
    const copy = [...entityTasks] as ApiTaskRow[];
    const pri = (p: string | undefined) =>
      ({ URGENT: 0, HIGH: 1, MEDIUM: 2, LOW: 3 } as Record<string, number>)[p ?? ""] ?? 9;
    const incompleteFirst = (a: ApiTaskRow, b: ApiTaskRow) => {
      const ac = a.status === "COMPLETED" ? 1 : 0;
      const bc = b.status === "COMPLETED" ? 1 : 0;
      return ac - bc;
    };
    if (taskSort === "due") {
      copy.sort((a, b) => {
        const ic = incompleteFirst(a, b);
        if (ic !== 0) return ic;
        const da = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
        const db = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
        if (da !== db) return da - db;
        return a.title.localeCompare(b.title);
      });
    } else if (taskSort === "priority") {
      copy.sort((a, b) => {
        const ic = incompleteFirst(a, b);
        if (ic !== 0) return ic;
        const pd = pri(a.priority) - pri(b.priority);
        if (pd !== 0) return pd;
        const da = a.dueDate ? new Date(a.dueDate).getTime() : Infinity;
        const db = b.dueDate ? new Date(b.dueDate).getTime() : Infinity;
        return da - db;
      });
    } else if (taskSort === "updated") {
      copy.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    } else {
      copy.sort((a, b) => a.title.localeCompare(b.title));
    }
    return copy;
  }, [entityTasks, taskSort]);

  const contactsSorted = useMemo(() => {
    const list = [...(((entity as any).contacts ?? []) as any[])];
    list.sort((a: any, b: any) => {
      if (a.isPrimaryContact && !b.isPrimaryContact) return -1;
      if (!a.isPrimaryContact && b.isPrimaryContact) return 1;
      const an = `${a.lastName ?? ""} ${a.firstName ?? ""}`.trim().toLowerCase();
      const bn = `${b.lastName ?? ""} ${b.firstName ?? ""}`.trim().toLowerCase();
      return an.localeCompare(bn);
    });
    return list;
  }, [entity]);

  const activeTasksOpen = entityTasks.filter((t) => t.status !== "COMPLETED").length;
  const overdueTaskCount = entityTasks.filter((t) => t.dueDate && t.status !== "COMPLETED" && new Date(t.dueDate) < new Date()).length;
  const pendingClientApprovals = entityTasks.filter((t) => t.status !== "COMPLETED" && t.clientApproval === false).length;

  const outstandingBalanceDisplay = useMemo(() => {
    if (!billing) return "—";
    if (!billing.linked) return "Not linked";
    return formatBillingAmount(billing.unpaidTotal, billing.currency || entity.currency || "AUD");
  }, [billing, entity.currency]);

  const activityPlaceholder =
    activityType === "TASK"
      ? "Task title…"
      : activityType === "MEETING"
        ? "Meeting title or subject…"
        : "Note title or summary…";

  const entityGroups = useMemo(() => {
    if (scopedClientRecordId?.trim() && scopedClientPayload?.record) {
      const cr = scopedClientPayload.record;
      const linkedIds = new Set<string>();
      if (cr.primaryEntityId?.trim()) linkedIds.add(cr.primaryEntityId.trim());
      for (const l of cr.entityLinks ?? []) {
        if (l.entity?.id) linkedIds.add(l.entity.id);
      }
      const scoped = entities.filter((e) => linkedIds.has(e.id));
      const label = cr.clientName?.trim() || "Entities for this client";
      return [{ key: "__scoped_client__", name: label, entities: scoped }];
    }
    const map = new Map<string, { key: string; name: string; entities: typeof entities }>();
    for (const e of entities) {
      const contacts = (e as { contacts?: Array<{ id: string; firstName?: string; lastName?: string; isPrimaryContact?: boolean }> }).contacts ?? [];
      const primary = contacts.find((c) => c.isPrimaryContact) ?? contacts[0] ?? null;
      const key = primary?.id ?? "__none__";
      const name = primary ? `${primary.firstName ?? ""} ${primary.lastName ?? ""}`.trim() : "No primary contact";
      if (!map.has(key)) map.set(key, { key, name, entities: [] });
      map.get(key)!.entities.push(e);
    }
    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [entities, scopedClientRecordId, scopedClientPayload?.record]);

  const clientWorkspaceEntities = useMemo(() => {
    if (!scopedClientRecordId?.trim() || !scopedClientPayload?.record) return [];
    const cr = scopedClientPayload.record;
    const linkedIds = new Set<string>();
    if (cr.primaryEntityId?.trim()) linkedIds.add(cr.primaryEntityId.trim());
    for (const l of cr.entityLinks ?? []) {
      if (l.entity?.id) linkedIds.add(l.entity.id);
    }
    return entities
      .filter((e) => linkedIds.has(e.id))
      .sort((a, b) => (a.entityName ?? "").localeCompare(b.entityName ?? ""));
  }, [scopedClientRecordId, scopedClientPayload?.record, entities]);

  const primaryEntityIdForClient = (scopedClientPayload?.record?.primaryEntityId ?? "").trim();

  const entityCustomFieldRows = useMemo(() => {
    const raw = (entity as { customFieldValues?: unknown[] }).customFieldValues;
    if (!Array.isArray(raw)) return [];
    return raw.filter((x): x is { id: string; label: string; value: string | null } => {
      return (
        x != null &&
        typeof x === "object" &&
        "id" in x &&
        "label" in x &&
        typeof (x as { id: unknown }).id === "string"
      );
    });
  }, [entity]);

  const entitySwitcherFilteredGroups = useMemo(() => {
    const q = entitySwitcherSearch.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, "");
    if (!q) return entityGroups;
    return entityGroups
      .map((g) => ({
        ...g,
        entities: g.entities.filter((e) => {
          const name = (e.entityName ?? "").toLowerCase();
          const abnDigits = (e.abn ?? "").replace(/\D/g, "");
          if (name.includes(q)) return true;
          if (qDigits.length >= 3 && abnDigits.includes(qDigits)) return true;
          const email = (e.email ?? "").toLowerCase();
          return email.includes(q);
        }),
      }))
      .filter((g) => g.entities.length > 0);
  }, [entityGroups, entitySwitcherSearch]);

  const timelineSorted = useMemo(() => sortTimelineDesc(timeline ?? []), [timeline]);

  const postActivity = async () => {
    if (!selectedEntityId || !activityTitle.trim()) return;
    try {
      await createTimelineItem.mutateAsync({
        entityId: selectedEntityId,
        type: activityType,
        title: activityTitle.trim(),
      });
      setActivityTitle("");
      setToast({ type: "success", text: "Activity logged" });
      setTimeout(() => setToast(null), 2000);
    } catch (err) {
      setToast({ type: "error", text: apiErrorMessage(err) });
      setTimeout(() => setToast(null), 4000);
    }
  };

  const createEntityWorkspace = async () => {
    if (!entityDisplayName) return;
    const name = `${entityDisplayName} / General`;
    if (entityWorksheets.some((w) => w.name.trim().toLowerCase() === name.toLowerCase())) {
      router.push(`/tasks?q=${encodeURIComponent(entityDisplayName)}`);
      return;
    }
    try {
      await createWorksheet.mutateAsync({
        name,
        description: `Workspace for ${entityDisplayName}`,
      });
      setToast({ type: "success", text: "Entity workspace created" });
      setTimeout(() => setToast(null), 2400);
      router.push(`/tasks?q=${encodeURIComponent(entityDisplayName)}`);
    } catch (err) {
      if (isPlanLimitError(err)) {
        createWorksheet.reset();
        setPlanUpgradeReason(apiErrorMessage(err));
        setPlanUpgradeOpen(true);
        return;
      }
      setToast({ type: "error", text: apiErrorMessage(err) });
      setTimeout(() => setToast(null), 4000);
    }
  };

  const timelineMeetings = useMemo(() => timelineSorted.filter((i) => i.type === "MEETING"), [timelineSorted]);

  const timelineNotes = useMemo(
    () => timelineSorted.filter((i) => i.type === "NOTE" || i.type === "EMAIL_LOG"),
    [timelineSorted],
  );

  useEffect(() => {
    setMainTab("overview");
  }, [selectedEntityId]);

  useEffect(() => {
    if (!entitySwitcherOpen) setEntitySwitcherSearch("");
  }, [entitySwitcherOpen]);

  useEffect(() => {
    if (mainTab === "meetings") setActivityType("MEETING");
    else if (mainTab === "notes") setActivityType("NOTE");
  }, [mainTab]);

  if (detailLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <Loader2 className="size-10 animate-spin text-indigo-500" />
      </div>
    );
  }

  const displayTitle = entity.entityName || "Unnamed Entity";
  const entityImageUrl = typeof entity.imageUrl === "string" && entity.imageUrl.trim() ? entity.imageUrl.trim() : "";

  return (
    <div className="flex min-h-0 flex-col h-full bg-gradient-to-b from-slate-100/80 via-muted/20 to-background dark:from-slate-950 dark:via-slate-950 dark:to-slate-950">
      <div className="relative shrink-0 overflow-hidden border-b border-border/50 bg-gradient-to-br from-card via-card to-indigo-500/[0.06] shadow-sm dark:from-slate-900 dark:via-slate-900 dark:to-indigo-950/30">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_80%_50%_at_100%_-20%,rgba(99,102,241,0.12),transparent)] dark:bg-[radial-gradient(ellipse_80%_50%_at_100%_-20%,rgba(99,102,241,0.18),transparent)]" />
        <div className="relative flex flex-col gap-6 px-5 py-6 md:flex-row md:items-start md:justify-between md:px-8 md:py-7">
          <div className="flex min-w-0 gap-4 md:gap-5">
            <div className="flex shrink-0 flex-col items-center gap-2">
              <button
                type="button"
                className="group relative flex h-16 w-16 overflow-hidden rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-600 text-lg font-bold tracking-tight text-white shadow-lg shadow-indigo-500/25 outline-none ring-offset-background transition hover:ring-2 hover:ring-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 md:h-[4.5rem] md:w-[4.5rem] md:text-xl"
                onClick={() => setEditEntityOpen(true)}
                title="Change entity image"
              >
                {entityImageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- user-provided CRM image URL
                  <img src={entityImageUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  <span className="m-auto">{entityInitials(displayTitle)}</span>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-black/55 px-1.5 py-1 text-[10px] font-semibold leading-none text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  Image
                </span>
              </button>
              {isStaff ? (
                <button
                  type="button"
                  className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  onClick={() => setEditEntityOpen(true)}
                >
                  Change image
                </button>
              ) : null}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                Entity workspace
              </p>
              <h1 className="mt-1 break-words text-2xl font-bold tracking-tight text-foreground md:text-3xl">{displayTitle}</h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge
                  variant="outline"
                  className="rounded-full border-indigo-500/25 bg-indigo-500/10 text-[10px] font-bold uppercase text-indigo-800 dark:text-indigo-200"
                >
                  {(entity.entityType ?? "").replace(/_/g, " ")}
                </Badge>
                <Badge
                  variant="secondary"
                  className={cn(
                    "rounded-full text-[10px] font-bold uppercase",
                    entity.status === "ACTIVE" &&
                    "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200",
                  )}
                >
                  {entity.status}
                </Badge>
              </div>
              <div className="mt-3 flex flex-col gap-1.5 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-5 sm:gap-y-1">
                {entity.email?.trim() ? (
                  <span className="flex min-w-0 items-center gap-1.5">
                    <Mail className="size-3.5 shrink-0 opacity-70" />
                    <span className="truncate font-medium text-foreground/90">{entity.email}</span>
                  </span>
                ) : null}
                {addressLine ? (
                  <span className="flex min-w-0 items-center gap-1.5">
                    <MapPin className="size-3.5 shrink-0 opacity-70" />
                    <span className="line-clamp-2">{addressLine}</span>
                  </span>
                ) : null}
                {entity.currency ? (
                  <span className="flex items-center gap-1.5">
                    <Wallet className="size-3.5 shrink-0 opacity-70" />
                    <span className="font-medium tabular-nums text-foreground/90">{String(entity.currency)}</span>
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-stretch gap-2 md:justify-end">
            {isStaff && selectedEntityId ? (
              <Button
                type="button"
                variant="outline"
                className="h-9 rounded-xl border-border/60 bg-background/80 px-4 text-sm font-semibold shadow-sm backdrop-blur-sm dark:bg-slate-950/50"
                onClick={() => setEditEntityOpen(true)}
              >
                <Pencil className="mr-2 size-4 text-indigo-500" /> Edit
              </Button>
            ) : null}
            <Button
              variant="outline"
              className="h-9 rounded-xl border-border/60 bg-background/80 px-4 text-sm font-semibold shadow-sm backdrop-blur-sm dark:bg-slate-950/50"
              onClick={() => setEntitySwitcherOpen(true)}
            >
              <Users className="mr-2 size-4 text-indigo-500" /> Switch
            </Button>
            {isStaff && entityDisplayName ? (
              <Link
                href={`/tasks?q=${encodeURIComponent(entityDisplayName)}`}
                title="Opens Productivity Centre — when creating a worksheet, choose this entity so the title starts with “Entity / …”"
                className={cn(
                  buttonVariants({ variant: "default", size: "lg" }),
                  "inline-flex h-9 rounded-xl bg-indigo-600 px-5 text-sm font-semibold text-white shadow-md shadow-indigo-500/20 hover:bg-indigo-700",
                )}
              >
                <Plus className="mr-2 size-4" /> Tasks
              </Link>
            ) : null}
            {isStaff && entityDisplayName ? (
              <Button
                type="button"
                variant="outline"
                className="h-9 rounded-xl border-indigo-500/30 bg-background/80 px-4 text-sm font-semibold text-indigo-700 shadow-sm dark:bg-slate-950/50 dark:text-indigo-300"
                disabled={createWorksheet.isPending}
                onClick={() => void createEntityWorkspace()}
              >
                {createWorksheet.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Plus className="mr-2 size-4" />}
                Workspace
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      {clientWorkspaceEntities.length > 0 ? (
        <div className="shrink-0 border-b border-border/50 bg-gradient-to-r from-muted/40 via-background to-muted/30 px-4 py-3 dark:from-slate-900 dark:via-slate-950 dark:to-slate-900 md:px-8">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              Entities in this client — select to load details
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 rounded-lg text-[11px] font-semibold text-indigo-600 dark:text-indigo-400"
              onClick={() => setEntitySwitcherOpen(true)}
            >
              Search all…
            </Button>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin]">
            {clientWorkspaceEntities.map((e) => {
              const active = e.id === selectedEntityId;
              const isPrimary = Boolean(primaryEntityIdForClient && e.id === primaryEntityIdForClient);
              return (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => setSelectedEntityId(e.id)}
                  className={cn(
                    "flex min-w-0 max-w-[240px] shrink-0 flex-col items-start gap-0.5 rounded-xl border px-3 py-2 text-left transition-all",
                    active
                      ? "border-indigo-500/50 bg-indigo-600 text-white shadow-md shadow-indigo-500/20"
                      : "border-border/60 bg-card/90 hover:border-indigo-400/40 hover:bg-indigo-50/60 dark:bg-slate-950/80 dark:hover:bg-indigo-500/10",
                  )}
                >
                  <span className="flex w-full min-w-0 items-center gap-1.5">
                    {isPrimary ? (
                      <Star
                        className={cn(
                          "size-3.5 shrink-0",
                          active ? "fill-amber-200 text-amber-100" : "fill-amber-400 text-amber-600",
                        )}
                        aria-hidden
                      />
                    ) : null}
                    <span className="truncate text-sm font-bold">{crmEntityLabel(e)}</span>
                  </span>
                  <span
                    className={cn(
                      "truncate text-[10px] font-medium tabular-nums",
                      active ? "text-white/80" : "text-muted-foreground",
                    )}
                  >
                    {(e.entityType ?? "").replace(/_/g, " ")}
                    {(e.abn ?? "").trim() ? ` · ABN ${e.abn}` : ""}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      <Tabs
        value={mainTab}
        onValueChange={(v) => setMainTab(v as EntityMainTab)}
        className="flex min-h-0 flex-1 flex-col bg-muted/25 dark:bg-slate-950"
      >
        <div className="shrink-0 border-b border-border/60 bg-background px-4 md:px-8">
          <TabsList variant="line" className="h-auto min-h-11 w-full flex-wrap justify-start gap-1 rounded-none border-0 bg-transparent p-0">
            <TabsTrigger value="overview" className={entityTabTriggerCls}>
              <LayoutGrid className="size-4 shrink-0" />
              Overview
            </TabsTrigger>
            <TabsTrigger value="structure" className={entityTabTriggerCls}>
              <GitBranch className="size-4 shrink-0" />
              Structure
            </TabsTrigger>
            <TabsTrigger value="tasks" className={entityTabTriggerCls}>
              <ListTodo className="size-4 shrink-0" />
              Productivity tasks
              <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold tabular-nums text-muted-foreground">
                {entityTasks.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="meetings" className={entityTabTriggerCls}>
              <Video className="size-4 shrink-0" />
              Meetings
              <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold tabular-nums text-muted-foreground">
                {timelineMeetings.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="notes" className={entityTabTriggerCls}>
              <StickyNote className="size-4 shrink-0" />
              Notes
              <span className="ml-1 rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold tabular-nums text-muted-foreground">
                {timelineNotes.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="financials" className={entityTabTriggerCls}>
              <BadgeDollarSign className="size-4 shrink-0" />
              Financials
            </TabsTrigger>
            <TabsTrigger value="compliance" className={entityTabTriggerCls}>
              <FileCheck2 className="size-4 shrink-0" />
              Compliance
            </TabsTrigger>
          </TabsList>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          <TabsContent value="overview" className="m-0 mt-0 space-y-8 p-4 pb-12 md:p-8">
            <div className="-m-4 grid min-h-[720px] grid-cols-1 border-t border-border/50 bg-background md:-m-8 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)_340px]">
              <aside className="border-b border-border/60 bg-card/75 lg:border-b-0 lg:border-r">
                <div className="space-y-5 p-5 lg:sticky lg:top-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Entity details</p>
                    <h2 className="mt-1 break-words text-lg font-bold text-foreground">{displayTitle}</h2>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: "Tasks", value: activeTasksOpen },
                      { label: "Overdue", value: overdueTaskCount },
                      { label: "Approvals", value: pendingClientApprovals },
                      { label: "Balance", value: outstandingBalanceDisplay },
                    ].map((stat) => (
                      <div key={stat.label} className="rounded-lg border border-border/60 bg-background px-3 py-2">
                        <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{stat.label}</p>
                        <p className="mt-1 truncate text-base font-bold tabular-nums text-foreground">{stat.value}</p>
                      </div>
                    ))}
                  </div>
                  <section className="space-y-1">
                    <p className="pb-2 text-[10px] font-bold uppercase tracking-wider text-indigo-600">Registration</p>
                    <DetailRow label="Legal Name" value={entity.entityName} icon={Building2} />
                    <DetailRow label="Trading As" value={entity.tradingName} />
                    <DetailRow label="ABN" value={entity.abn} icon={Globe} />
                    <DetailRow label="ACN" value={entity.acn} icon={Landmark} />
                    <DetailRow label="Incorp Date" value={entity.incorporationDate ? new Date(entity.incorporationDate).toLocaleDateString() : null} icon={Calendar} />
                    <DetailRow label="Address" value={addressLine} icon={MapPin} />
                  </section>
                  <section className="space-y-1">
                    <p className="pb-2 text-[10px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400">Tax & banking</p>
                    <DetailRow
                      label="TFN"
                      value={entity.tfn}
                      icon={Shield}
                      isProtected
                      onRevealWithPassword={async (password) => {
                        if (!selectedEntityId) return null;
                        const res = (await revealProtectedField.mutateAsync({
                          attachTo: "ENTITY",
                          fieldKey: "tfn",
                          entityId: selectedEntityId,
                          password,
                        })) as { value?: string | null };
                        return res?.value ?? null;
                      }}
                    />
                    <DetailRow
                      label="AusKey"
                      value={entity.ausKey}
                      icon={KeyRound}
                      isProtected
                      onRevealWithPassword={async (password) => {
                        if (!selectedEntityId) return null;
                        const res = (await revealProtectedField.mutateAsync({
                          attachTo: "ENTITY",
                          fieldKey: "ausKey",
                          entityId: selectedEntityId,
                          password,
                        })) as { value?: string | null };
                        return res?.value ?? null;
                      }}
                    />
                    <DetailRow label="Bank" value={entity.bankName} icon={Landmark} />
                    <DetailRow label="BSB" value={entity.bsb} />
                    <DetailRow label="Account #" value={entity.accountNumber} />
                    <DetailRow label="BAS Frequency" value={entity.basFrequency} />
                  </section>
                </div>
              </aside>

              <main className="min-w-0 bg-muted/20">
                <div className="space-y-5 p-5">
                  <div className="rounded-xl border border-border/60 bg-card p-4 shadow-sm">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-foreground">Activity</h3>
                        <p className="text-xs text-muted-foreground">Tasks, meetings and notes for this entity.</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button variant="outline" size="sm" className="h-9 rounded-lg font-semibold" type="button">
                          <Mail className="mr-2 size-4 text-indigo-500" />
                          Email
                        </Button>
                        {entityDisplayName ? (
                          <Link href={`/tasks?q=${encodeURIComponent(entityDisplayName)}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 rounded-lg font-semibold")}>
                            <ExternalLink className="mr-2 size-4" />
                            Board
                          </Link>
                        ) : null}
                      </div>
                    </div>
                    <EntityActivityComposerBar
                      compact
                      activityType={activityType}
                      onActivityTypeChange={setActivityType}
                      activityTitle={activityTitle}
                      onActivityTitleChange={setActivityTitle}
                      activityPlaceholder={activityPlaceholder}
                      disabled={!selectedEntityId || createTimelineItem.isPending}
                      isPosting={createTimelineItem.isPending}
                      onPost={() => void postActivity()}
                    />
                  </div>

                  {isStaff && entityWorksheets.length === 0 ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-500/[0.08] px-4 py-3 text-sm dark:bg-amber-500/10">
                      <div>
                        <p className="font-semibold text-amber-950 dark:text-amber-100">Workspace not linked yet</p>
                        <p className="mt-1 text-muted-foreground">
                          Create <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">{entityDisplayName ? `${entityDisplayName} / General` : "Entity / General"}</code> for entity tasks.
                        </p>
                      </div>
                      <Button type="button" size="sm" className="rounded-xl bg-indigo-600 font-semibold text-white hover:bg-indigo-700" disabled={!entityDisplayName || createWorksheet.isPending} onClick={() => void createEntityWorkspace()}>
                        {createWorksheet.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Plus className="mr-2 size-4" />}
                        Create workspace
                      </Button>
                    </div>
                  ) : null}

                  <Card className="rounded-xl border-border/60 shadow-sm">
                    <CardHeader className="border-b border-border/40 pb-3">
                      <CardTitle className="text-sm font-bold text-foreground">Timeline</CardTitle>
                    </CardHeader>
                    <CardContent className="pt-4">
                      {!timelineSorted.length ? (
                        <div className="rounded-xl border border-dashed border-border/70 bg-background px-4 py-10 text-center text-sm text-muted-foreground">
                          No activity yet. Add a task, meeting or note above.
                        </div>
                      ) : (
                        <div>{timelineSorted.map((item) => <TimelineEntryRow key={item.id} item={item} />)}</div>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </main>

              <aside className="border-t border-border/60 bg-card/75 xl:border-l xl:border-t-0">
                <div className="space-y-5 p-5 xl:sticky xl:top-4">
                  <section>
                    <div className="mb-3 flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Contacts</p>
                        <p className="text-xs text-muted-foreground">{contactsSorted.length} linked</p>
                      </div>
                      <Button type="button" variant="outline" size="sm" className="h-8 rounded-lg text-xs font-semibold" onClick={() => onRequestAddContact?.()}>
                        <Plus className="mr-1.5 size-3.5" />
                        Add
                      </Button>
                    </div>
                    <div className="space-y-2">
                      {contactsSorted.length ? contactsSorted.map((c: any) => (
                        <button
                          key={c.id}
                          type="button"
                          className="w-full rounded-xl border border-border/60 bg-background p-3 text-left transition hover:border-indigo-400/40 hover:bg-indigo-50/60 dark:hover:bg-indigo-500/10"
                          onClick={() => onEditContact?.(c.id)}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-foreground">{`${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || "Contact"}</p>
                              <p className="truncate text-xs text-muted-foreground">{c.email || c.phone || "No contact detail"}</p>
                            </div>
                            <Badge variant={c.hasPortalAccess ? "default" : "outline"} className="shrink-0 rounded-full text-[9px] font-bold uppercase">
                              {c.hasPortalAccess ? "Portal" : c.role || "Contact"}
                            </Badge>
                          </div>
                        </button>
                      )) : (
                        <div className="rounded-xl border border-dashed border-border/70 bg-background px-4 py-8 text-center text-sm text-muted-foreground">
                          No contacts linked.
                        </div>
                      )}
                    </div>
                  </section>
                  {selectedEntityId ? (
                    <VerifimeEntityKycCard
                      crmEntityId={selectedEntityId}
                      clientRecordId={scopedClientRecordId}
                    />
                  ) : null}

                  <section className="rounded-xl border border-border/60 bg-background p-4">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Workspace</p>
                    <div className="mt-3 space-y-2 text-sm">
                      <div className="flex justify-between gap-3"><span className="text-muted-foreground">Worksheets</span><span className="font-bold tabular-nums text-foreground">{entityWorksheets.length}</span></div>
                      <div className="flex justify-between gap-3"><span className="text-muted-foreground">Open tasks</span><span className="font-bold tabular-nums text-foreground">{activeTasksOpen}</span></div>
                      <div className="flex justify-between gap-3"><span className="text-muted-foreground">Billing</span><span className="max-w-[150px] truncate font-bold text-foreground">{outstandingBalanceDisplay}</span></div>
                    </div>
                    <Button type="button" size="sm" className="mt-4 w-full rounded-xl bg-indigo-600 font-semibold text-white hover:bg-indigo-700" disabled={!entityDisplayName || createWorksheet.isPending} onClick={() => void createEntityWorkspace()}>
                      {createWorksheet.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Plus className="mr-2 size-4" />}
                      {entityWorksheets.length ? "Open workspace" : "Create workspace"}
                    </Button>
                    <Button type="button" variant="outline" size="sm" className="mt-2 w-full rounded-xl font-semibold" onClick={() => setMainTab("structure")}>
                      <GitBranch className="mr-2 size-4" />
                      Entity structure
                    </Button>
                  </section>
                </div>
              </aside>
            </div>
            <div className="hidden">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[
                  { label: "Active worksheet tasks", value: activeTasksOpen, icon: Clock, color: "text-blue-600", bg: "bg-blue-500/15" },
                  { label: "Overdue", value: overdueTaskCount, icon: AlertTriangle, color: "text-red-600", bg: "bg-red-500/15" },
                  { label: "Approvals pending", value: pendingClientApprovals, icon: CheckCircle2, color: "text-amber-600", bg: "bg-amber-500/15" },
                  { label: "Outstanding balance", value: outstandingBalanceDisplay, icon: Wallet, color: "text-emerald-600", bg: "bg-emerald-500/15" },
                ].map((stat, i) => (
                  <Card key={i} className="rounded-2xl border-border/50 shadow-sm">
                    <CardContent className="flex items-center gap-4 p-5">
                      <div className={cn("flex h-11 w-11 items-center justify-center rounded-xl", stat.bg)}>
                        <stat.icon className={cn("size-5", stat.color)} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{stat.label}</p>
                        <p className="text-2xl font-bold tabular-nums tracking-tight text-foreground">{stat.value}</p>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {isStaff && entityWorksheets.length === 0 ? (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/[0.08] px-4 py-3 text-sm dark:bg-amber-500/10">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="font-semibold text-amber-950 dark:text-amber-100">Workspace not linked yet</p>
                    <Button
                      type="button"
                      size="sm"
                      className="rounded-xl bg-indigo-600 font-semibold text-white hover:bg-indigo-700"
                      disabled={!entityDisplayName || createWorksheet.isPending}
                      onClick={() => void createEntityWorkspace()}
                    >
                      {createWorksheet.isPending ? <Loader2 className="mr-2 size-4 animate-spin" /> : <Plus className="mr-2 size-4" />}
                      Create workspace
                    </Button>
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    Each worksheet title should start with{" "}
                    <code className="rounded bg-muted px-1.5 py-0.5 text-xs font-medium">
                      {entityDisplayName ? `${entityDisplayName} / …` : "EntityName / …"}
                    </code>
                    . Pick the entity when creating a worksheet in{" "}
                    <Link href="/tasks" className="font-semibold text-indigo-600 underline underline-offset-2 dark:text-indigo-400">
                      Tasks
                    </Link>
                    .
                  </p>
                </div>
              ) : null}

              <div className="grid gap-8 xl:grid-cols-[minmax(0,1fr)_280px] xl:items-start">
                <div className="min-w-0 space-y-8">
                  <div className="grid gap-6 md:grid-cols-2">
                    <Card className="rounded-2xl border-border/60 shadow-sm">
                      <CardHeader className="border-b border-border/40 pb-3">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-indigo-600">Registration</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-1">
                        <DetailRow label="Legal Name" value={entity.entityName} icon={Building2} />
                        <DetailRow label="Trading As" value={entity.tradingName} />
                        <DetailRow label="ABN" value={entity.abn} icon={Globe} />
                        <DetailRow label="ACN" value={entity.acn} icon={Landmark} />
                        <DetailRow
                          label="Incorp Date"
                          value={entity.incorporationDate ? new Date(entity.incorporationDate).toLocaleDateString() : null}
                          icon={Calendar}
                        />
                        <DetailRow label="Address" value={addressLine} icon={MapPin} />
                      </CardContent>
                    </Card>

                    <Card className="rounded-2xl border-border/60 shadow-sm">
                      <CardHeader className="border-b border-border/40 pb-3">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-500">Tax & banking</CardTitle>
                      </CardHeader>
                      <CardContent className="pt-1">
                        <DetailRow
                          label="TFN"
                          value={entity.tfn}
                          icon={Shield}
                          isProtected
                          onRevealWithPassword={async (password) => {
                            if (!selectedEntityId) return null;
                            const res = (await revealProtectedField.mutateAsync({
                              attachTo: "ENTITY",
                              fieldKey: "tfn",
                              entityId: selectedEntityId,
                              password,
                            })) as { value?: string | null };
                            return res?.value ?? null;
                          }}
                        />
                        <DetailRow
                          label="AusKey"
                          value={entity.ausKey}
                          icon={KeyRound}
                          isProtected
                          onRevealWithPassword={async (password) => {
                            if (!selectedEntityId) return null;
                            const res = (await revealProtectedField.mutateAsync({
                              attachTo: "ENTITY",
                              fieldKey: "ausKey",
                              entityId: selectedEntityId,
                              password,
                            })) as { value?: string | null };
                            return res?.value ?? null;
                          }}
                        />
                        <DetailRow label="Bank" value={entity.bankName} icon={Landmark} />
                        <DetailRow label="BSB" value={entity.bsb} />
                        <DetailRow label="Account #" value={entity.accountNumber} />
                        <DetailRow label="BAS Frequency" value={entity.basFrequency} />
                      </CardContent>
                    </Card>
                  </div>

                  {entityCustomFieldRows.length > 0 ? (
                    <Card className="rounded-2xl border border-indigo-500/20 bg-indigo-500/[0.04] shadow-sm dark:border-indigo-500/25 dark:bg-indigo-500/[0.07]">
                      <CardHeader className="border-b border-border/40 pb-3">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
                          Custom fields
                        </CardTitle>
                        <p className="text-[11px] leading-relaxed text-muted-foreground">
                          Values on this entity. Configure definitions in CRM Settings → Custom fields.
                        </p>
                      </CardHeader>
                      <CardContent className="pt-1">
                        {entityCustomFieldRows.map((cf) => (
                          <DetailRow key={cf.id} label={cf.label} value={cf.value} />
                        ))}
                      </CardContent>
                    </Card>
                  ) : null}

                  <Card className="overflow-hidden rounded-2xl border-border/60 shadow-sm">
                    <CardHeader className="border-b border-border/40 bg-muted/20 pb-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Contacts</CardTitle>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-9 rounded-lg text-xs font-semibold"
                          onClick={() => onRequestAddContact?.()}
                        >
                          <Plus className="mr-2 size-4" /> Add contact
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="p-0">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/40">
                          <tr>
                            <th className="px-6 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Name</th>
                            <th className="px-6 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Role</th>
                            <th className="px-6 py-3 text-left text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Portal</th>
                            <th className="px-6 py-3 text-right text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border/40">
                          {contactsSorted.map((c: any) => {
                            const cfRows = Array.isArray(c.customFieldValues) ? c.customFieldValues : [];
                            return (
                              <Fragment key={c.id}>
                                <tr
                                  className="cursor-pointer transition-colors hover:bg-muted/20"
                                  onClick={() => onEditContact?.(c.id)}
                                >
                                  <td className="px-6 py-4">
                                    <p className="font-semibold text-foreground">
                                      {c.firstName} {c.lastName}
                                    </p>
                                    <p className="text-xs text-muted-foreground">{c.email}</p>
                                  </td>
                                  <td className="px-6 py-4">
                                    <span className="rounded-full bg-muted px-2.5 py-1 text-[11px] font-semibold uppercase text-muted-foreground">
                                      {c.role || "Contact"}
                                    </span>
                                  </td>
                                  <td className="px-6 py-4">
                                    <Badge
                                      variant={c.hasPortalAccess ? "default" : "outline"}
                                      className={cn(
                                        "rounded-full text-[10px] font-bold uppercase",
                                        c.hasPortalAccess ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300" : "",
                                      )}
                                    >
                                      {c.hasPortalAccess ? "Portal on" : "No portal"}
                                    </Badge>
                                  </td>
                                  <td className="px-6 py-4 text-right">
                                    <div className="flex flex-wrap justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                                      {isStaff && c.email?.trim() && c.hasPortalAccess ? (
                                        <Button
                                          type="button"
                                          size="sm"
                                          variant="outline"
                                          className="h-8 rounded-lg px-2 text-[11px] font-semibold"
                                          disabled={portalSyncContactId === c.id && syncPortalLoginFromContact.isPending}
                                          onClick={async () => {
                                            setPortalSyncContactId(c.id);
                                            try {
                                              await syncPortalLoginFromContact.mutateAsync(c.id);
                                              setToast({ type: "success", text: "Portal login synced from contact." });
                                              setTimeout(() => setToast(null), 2800);
                                            } catch (e) {
                                              setToast({ type: "error", text: apiErrorMessage(e) });
                                              setTimeout(() => setToast(null), 4500);
                                            } finally {
                                              setPortalSyncContactId(null);
                                            }
                                          }}
                                        >
                                          <RefreshCw
                                            className={cn(
                                              "mr-1 size-3.5",
                                              portalSyncContactId === c.id && syncPortalLoginFromContact.isPending && "animate-spin",
                                            )}
                                          />
                                          Sync
                                        </Button>
                                      ) : null}
                                      <Button type="button" size="icon" variant="ghost" className="h-8 w-8 rounded-lg" onClick={() => onEditContact?.(c.id)}>
                                        <Pencil className="size-4" />
                                      </Button>
                                      <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        className="h-8 w-8 rounded-lg"
                                        title="Practice & portal"
                                        onClick={() => onEditContact?.(c.id)}
                                      >
                                        <ShieldCheck className="size-4" />
                                      </Button>
                                    </div>
                                  </td>
                                </tr>
                                {cfRows.length > 0 ? (
                                  <tr className="bg-muted/25 hover:bg-muted/25 dark:bg-white/[0.02]">
                                    <td colSpan={4} className="px-6 py-2.5">
                                      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                                        Contact custom fields
                                      </p>
                                      <dl className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
                                        {cfRows.map((cf: { id: string; label: string; value: string | null }) => (
                                          <div key={cf.id} className="flex max-w-full gap-1.5">
                                            <dt className="shrink-0 font-semibold text-muted-foreground">{cf.label}:</dt>
                                            <dd className="min-w-0 break-words font-medium text-foreground">{cf.value ?? "—"}</dd>
                                          </div>
                                        ))}
                                      </dl>
                                    </td>
                                  </tr>
                                ) : null}
                              </Fragment>
                            );
                          })}
                        </tbody>
                      </table>
                    </CardContent>
                  </Card>

                  <div className="flex flex-wrap gap-2 border-b border-border/40 pb-6">
                    <Button variant="outline" size="sm" className="h-10 rounded-xl border-border/60 font-semibold" type="button">
                      <Mail className="mr-2 size-4 text-indigo-500" />
                      Email
                    </Button>
                    <Button variant="outline" size="sm" className="h-10 rounded-xl border-border/60 font-semibold" type="button">
                      <BadgeDollarSign className="mr-2 size-4 text-emerald-600" />
                      Billing
                    </Button>
                    {entityDisplayName ? (
                      <Link
                        href={`/tasks?q=${encodeURIComponent(entityDisplayName)}`}
                        className={cn(
                          buttonVariants({ variant: "outline", size: "sm" }),
                          "h-10 rounded-xl border-border/60 font-semibold",
                        )}
                      >
                        <ExternalLink className="mr-2 size-4" />
                        Productivity Centre
                      </Link>
                    ) : null}
                  </div>

                  <EntityActivityComposerBar
                    activityType={activityType}
                    onActivityTypeChange={setActivityType}
                    activityTitle={activityTitle}
                    onActivityTitleChange={setActivityTitle}
                    activityPlaceholder={activityPlaceholder}
                    disabled={!selectedEntityId || createTimelineItem.isPending}
                    isPosting={createTimelineItem.isPending}
                    onPost={() => void postActivity()}
                    footer={
                      <>
                        Worksheet execution tasks are on the{" "}
                        <button
                          type="button"
                          className="font-semibold text-indigo-600 underline underline-offset-2 dark:text-indigo-400"
                          onClick={() => setMainTab("tasks")}
                        >
                          Productivity tasks
                        </button>{" "}
                        tab.
                      </>
                    }
                  />

                  <Card className="rounded-2xl border-border/60 shadow-sm">
                    <CardHeader className="border-b border-border/40 pb-3">
                      <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Timeline — all activity</CardTitle>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Newest first (sorted by date; ties broken consistently).
                      </p>
                    </CardHeader>
                    <CardContent className="pt-4">
                      {!timelineSorted.length ? (
                        <div className="space-y-3 text-sm text-muted-foreground">
                          <p>
                            No CRM timeline entries yet — use <strong className="text-foreground">Add to CRM timeline</strong> above.
                          </p>
                          {entityTasks.length > 0 ? (
                            <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/[0.06] px-4 py-3 text-xs dark:bg-indigo-500/10">
                              <p>
                                You have <strong className="text-foreground">{entityTasks.length}</strong> worksheet task
                                {entityTasks.length === 1 ? "" : "s"} — open the{" "}
                                <button
                                  type="button"
                                  className="font-semibold text-indigo-600 underline underline-offset-2 dark:text-indigo-400"
                                  onClick={() => setMainTab("tasks")}
                                >
                                  Productivity tasks
                                </button>{" "}
                                tab to see them (separate from this CRM log).
                              </p>
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <div>{timelineSorted.map((item) => (
                          <TimelineEntryRow key={item.id} item={item} />
                        ))}</div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                <aside className="space-y-4 xl:sticky xl:top-6 xl:self-start">
                  <Card className="rounded-2xl border border-border/60 bg-card/95 shadow-md backdrop-blur-sm dark:border-white/10 dark:bg-slate-900/60">
                    <CardHeader className="border-b border-border/40 pb-3">
                      <CardTitle className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        At a glance
                      </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-3 pt-3 text-sm">
                      <div className="flex justify-between gap-2 border-b border-border/30 pb-2">
                        <span className="text-muted-foreground">Worksheets</span>
                        <span className="font-bold tabular-nums text-foreground">{entityWorksheets.length}</span>
                      </div>
                      <div className="flex justify-between gap-2 border-b border-border/30 pb-2">
                        <span className="text-muted-foreground">Tasks</span>
                        <span className="font-bold tabular-nums text-foreground">{entityTasks.length}</span>
                      </div>
                      <div className="flex justify-between gap-2 border-b border-border/30 pb-2">
                        <span className="text-muted-foreground">Contacts</span>
                        <span className="font-bold tabular-nums text-foreground">{contactsSorted.length}</span>
                      </div>
                      {entity.incorporationDate ? (
                        <div className="flex justify-between gap-2 border-b border-border/30 pb-2">
                          <span className="text-muted-foreground">Incorporated</span>
                          <span className="font-medium tabular-nums text-foreground">
                            {new Date(entity.incorporationDate).toLocaleDateString()}
                          </span>
                        </div>
                      ) : null}
                      {entity.hourlyRate != null && String(entity.hourlyRate).trim() !== "" ? (
                        <div className="flex justify-between gap-2">
                          <span className="text-muted-foreground">Hourly rate</span>
                          <span className="font-medium text-foreground">{String(entity.hourlyRate)}</span>
                        </div>
                      ) : null}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="mt-1 w-full rounded-xl font-semibold"
                        onClick={() => setMainTab("structure")}
                      >
                        <GitBranch className="mr-2 size-4" />
                        Entity structure
                      </Button>
                    </CardContent>
                  </Card>
                </aside>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="structure" className="m-0 mt-0 space-y-6 p-4 pb-12 md:p-8">
            <div>
              <h2 className="text-lg font-bold text-foreground">Entity structure</h2>
              <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
                {scopedClientRecordId
                  ? "Legal entities and contacts linked to this client record — same data as CRM Hierarchy, scoped to this group."
                  : "Legal entities under this entity (including subsidiaries) with ownership and contact links from the hierarchy API."}
              </p>
            </div>
            {hierarchyLoading || (Boolean(scopedClientRecordId?.trim()) && scopedClientLoading) ? (
              <div className="flex min-h-[320px] flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border/80 bg-muted/15">
                <Loader2 className="size-10 animate-spin text-indigo-500" />
                <p className="text-sm text-muted-foreground">Loading hierarchy…</p>
              </div>
            ) : (
              <div className="min-h-[520px] overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm">
                <CrmVisualHierarchy data={structureHierarchyData} />
              </div>
            )}
          </TabsContent>

          <TabsContent value="tasks" className="m-0 mt-0 space-y-6 p-4 pb-12 md:p-8">
            {isStaff && entityWorksheets.length === 0 ? (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/[0.08] px-4 py-3 text-sm dark:bg-amber-500/10">
                <p className="font-semibold text-amber-950 dark:text-amber-100">No worksheets matched this entity yet</p>
                <p className="mt-1 text-muted-foreground">
                  Use worksheet titles starting with{" "}
                  <code className="rounded bg-muted px-1.5 py-0.5 text-xs">{entityDisplayName ? `${entityDisplayName} / …` : "…"}</code>.
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-foreground">Productivity Centre tasks</h2>
                <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                  Execution work from worksheets linked to this entity by name — not the same as CRM timeline items on other tabs.
                </p>
              </div>
              {entityDisplayName ? (
                <Link
                  href={`/tasks?q=${encodeURIComponent(entityDisplayName)}`}
                  className={cn(buttonVariants({ variant: "default", size: "sm" }), "h-10 rounded-xl bg-indigo-600 font-semibold")}
                >
                  Open board
                  <ExternalLink className="ml-2 size-4 opacity-90" />
                </Link>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Label htmlFor="entity-task-sort" className="text-xs font-semibold text-muted-foreground">
                Sort by
              </Label>
              <SelectField
                id="entity-task-sort"
                value={taskSort}
                onChange={(e) => setTaskSort(e.target.value as TaskSortMode)}
                className="h-10 min-w-[220px] rounded-xl text-sm font-medium shadow-sm"
              >
                <option value="due">Due date (open first)</option>
                <option value="priority">Priority</option>
                <option value="updated">Recently updated</option>
                <option value="title">Title A–Z</option>
              </SelectField>
            </div>

            {!productivityTasksOrdered.length ? (
              <Card className="rounded-2xl border-dashed border-border/80 py-16 text-center shadow-none">
                <p className="text-sm font-medium text-muted-foreground">No tasks in matching worksheets.</p>
              </Card>
            ) : (
              <ul className="divide-y divide-border/50 rounded-2xl border border-border/60 bg-card">
                {productivityTasksOrdered.slice(0, 400).map((t) => {
                  const wsName = t.worksheet?.name ?? "Worksheet";
                  const due =
                    t.dueDate &&
                    `${new Date(t.dueDate).toLocaleDateString()} · ${new Date(t.dueDate).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
                  return (
                    <li key={t.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 first:rounded-t-2xl last:rounded-b-2xl">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-foreground">{t.title}</p>
                        <p className="mt-0.5 truncate text-xs text-muted-foreground">{wsName}</p>
                        {due ? <p className="mt-1 text-xs text-muted-foreground">Due {due}</p> : null}
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Badge variant="secondary" className="rounded-full text-[10px] font-bold uppercase">
                          {t.status.replace("_", " ")}
                        </Badge>
                        <Link
                          href={`/tasks?worksheet=${encodeURIComponent(t.worksheetId)}`}
                          className={cn(buttonVariants({ variant: "outline", size: "sm" }), "h-9 rounded-lg text-xs font-semibold")}
                        >
                          Open sheet
                        </Link>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
            {productivityTasksOrdered.length > 400 ? (
              <p className="text-center text-xs text-muted-foreground">Showing first 400 — open Productivity Centre for the rest.</p>
            ) : null}
          </TabsContent>

          <TabsContent value="meetings" className="m-0 mt-0 space-y-6 p-4 pb-12 md:p-8">
            <div>
              <h2 className="text-lg font-bold text-foreground">Meetings</h2>
              <p className="mt-1 text-sm text-muted-foreground">CRM meetings for this entity, newest first.</p>
            </div>
            {!timelineMeetings.length ? (
              <Card className="rounded-2xl border-dashed py-16 text-center shadow-none">
                <Video className="mx-auto mb-3 size-10 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  No meetings yet. Add from the{" "}
                  <button
                    type="button"
                    className="font-semibold text-indigo-600 underline underline-offset-2 dark:text-indigo-400"
                    onClick={() => setMainTab("overview")}
                  >
                    Overview
                  </button>
                  {" "}
                  tab.
                </p>
              </Card>
            ) : (
              <Card className="rounded-2xl border-border/60 shadow-sm">
                <CardContent className="pt-6">
                  {timelineMeetings.map((item) => (
                    <TimelineEntryRow key={item.id} item={item} />
                  ))}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="notes" className="m-0 mt-0 space-y-6 p-4 pb-12 md:p-8">
            <EntityActivityComposerBar
              compact
              activityType={activityType}
              onActivityTypeChange={setActivityType}
              activityTitle={activityTitle}
              onActivityTitleChange={setActivityTitle}
              activityPlaceholder={activityPlaceholder}
              disabled={!selectedEntityId || createTimelineItem.isPending}
              isPosting={createTimelineItem.isPending}
              onPost={() => void postActivity()}
            />
            <div>
              <h2 className="text-lg font-bold text-foreground">Notes & email log</h2>
              <p className="mt-1 text-sm text-muted-foreground">Notes and email-log entries, newest first.</p>
            </div>
            {!timelineNotes.length ? (
              <Card className="rounded-2xl border-dashed py-16 text-center shadow-none">
                <StickyNote className="mx-auto mb-3 size-10 text-muted-foreground/40" />
                <p className="text-sm text-muted-foreground">
                  No notes yet. Post above or use{" "}
                  <button
                    type="button"
                    className="font-semibold text-indigo-600 underline underline-offset-2 dark:text-indigo-400"
                    onClick={() => setMainTab("overview")}
                  >
                    Overview
                  </button>
                  .
                </p>
              </Card>
            ) : (
              <Card className="rounded-2xl border-border/60 shadow-sm">
                <CardContent className="pt-6">
                  {timelineNotes.map((item) => (
                    <TimelineEntryRow key={item.id} item={item} />
                  ))}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="financials" className="m-0 mt-0 p-4 pb-12 md:p-8">
            {selectedEntityId ? (
              <CrmEntityFinancialsTab entityId={selectedEntityId} />
            ) : (
              <p className="text-sm text-muted-foreground">Select an entity to view financial data.</p>
            )}
          </TabsContent>

          <TabsContent value="compliance" className="m-0 mt-0 p-4 pb-12 md:p-8">
            {selectedEntityId ? (
              <EntityComplianceTab
                entityId={selectedEntityId}
                entityName={entity.entityName}
                isStaff={isStaff}
                justCreated={justCreated}
              />
            ) : (
              <p className="text-sm text-muted-foreground">Select an entity to view compliance.</p>
            )}
          </TabsContent>
        </div>
      </Tabs>

      {/* MODALS */}
      <CrmModalShell
        open={entitySwitcherOpen}
        onClose={() => setEntitySwitcherOpen(false)}
        title="Switch entity"
        subtitle={
          scopedClientRecordId?.trim()
            ? "Only entities linked to this client record"
            : "Search by name, ABN, or email — pick a profile to open"
        }
        maxWidth="max-w-lg"
      >
        <div className="space-y-3 p-1">
          <div className="relative px-2 pt-1">
            <Search className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              value={entitySwitcherSearch}
              onChange={(ev) => setEntitySwitcherSearch(ev.target.value)}
              placeholder="Search entities…"
              className="h-11 rounded-xl border-border/60 bg-muted/30 pl-10 pr-3 text-sm"
              aria-label="Search entities"
              autoFocus
            />
          </div>
          <div className="max-h-[min(52vh,420px)] overflow-y-auto px-2 pb-2 space-y-3">
            {entitySwitcherFilteredGroups.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border/60 bg-muted/20 px-4 py-8 text-center text-sm text-muted-foreground">
                No entities match your search.
              </p>
            ) : (
              entitySwitcherFilteredGroups.map((group) => (
                <div key={group.key} className="space-y-1.5">
                  <p className="px-3 py-1.5 text-[10px] font-black uppercase tracking-widest text-muted-foreground/70 bg-muted/40 rounded-lg">
                    {group.name}
                  </p>
                  {group.entities.map((e) => (
                    <button
                      key={e.id}
                      type="button"
                      className={cn(
                        "w-full flex items-center justify-between gap-3 rounded-2xl px-4 py-3.5 text-left text-sm font-semibold transition-all",
                        e.id === selectedEntityId
                          ? "bg-indigo-600 text-white shadow-lg shadow-indigo-500/25"
                          : "border border-border/50 bg-card hover:border-indigo-300/50 hover:bg-indigo-50/80 dark:hover:bg-indigo-500/10",
                      )}
                      onClick={() => {
                        setSelectedEntityId(e.id);
                        setEntitySwitcherOpen(false);
                        setEntitySwitcherSearch("");
                        if (!scopedClientRecordId?.trim()) {
                          const next = new URLSearchParams(searchParams.toString());
                          next.set("entity", e.id);
                          router.replace(`${pathname}?${next.toString()}`, { scroll: false });
                        }
                      }}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block truncate">{crmEntityLabel(e)}</span>
                        {(e.abn ?? "").trim() ? (
                          <span
                            className={cn(
                              "mt-0.5 block truncate text-[11px] font-medium tabular-nums",
                              e.id === selectedEntityId ? "text-white/85" : "text-muted-foreground",
                            )}
                          >
                            ABN {e.abn}
                          </span>
                        ) : null}
                      </span>
                      {e.id === selectedEntityId ? <CheckCircle2 className="size-4 shrink-0" /> : null}
                    </button>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>
      </CrmModalShell>

      {isStaff && selectedEntityId ? (
        <CrmModalShell
          open={editEntityOpen}
          onClose={() => setEditEntityOpen(false)}
          title="Edit entity"
          subtitle="Registration, address, banking, and compliance — same fields as Add Entity."
          maxWidth="max-w-5xl"
          bodyClassName="max-h-[85vh] overflow-y-auto"
        >
          <EntityEditForm
            entityId={selectedEntityId}
            onClose={() => setEditEntityOpen(false)}
            onSaved={() => setEditEntityOpen(false)}
            onError={(msg) => {
              setToast({ type: "error", text: msg });
              setTimeout(() => setToast(null), 4000);
            }}
          />
        </CrmModalShell>
      ) : null}

      {toast && (
        <div className="fixed bottom-10 right-10 z-[100] animate-in slide-in-from-bottom-6">
          <div className={cn(
            "rounded-[24px] border px-8 py-4 text-sm font-black shadow-2xl transition-all",
            toast.type === "success" ? "bg-emerald-600 text-white border-emerald-500 shadow-emerald-500/20" : "bg-red-600 text-white border-red-500 shadow-red-500/20"
          )}>
            {toast.text}
          </div>
        </div>
      )}

      <PlanUpgradeModal
        open={planUpgradeOpen}
        onClose={() => { setPlanUpgradeOpen(false); setPlanUpgradeReason(null); }}
        reason={planUpgradeReason}
      />
    </div>
  );
}
