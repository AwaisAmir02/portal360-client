"use client";

import Link from "next/link";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Loader2, Plus, Upload } from "lucide-react";
import { CsvImportModal } from "@/components/import/CsvImportModal";
import { taskKpis } from "@/lib/task-kpis";
import type { PortalTask } from "@/components/tasks/task-types";
import { TaskCard } from "@/components/tasks/TaskCard";
import {
  TaskFiltersToolbar,
  type TaskViewMode,
} from "@/components/tasks/TaskFiltersToolbar";
import { TaskKpiStrip } from "@/components/tasks/TaskKpiStrip";
import { TaskListView } from "@/components/tasks/TaskListView";
import { TaskKanbanView } from "@/components/tasks/TaskKanbanView";
import { TaskDetailModal } from "@/components/tasks/TaskDetailModal";
import { TaskStatusDistribution } from "@/components/tasks/TaskStatusDistribution";
import { SegmentedTaskPeriodChart } from "@/components/tasks/TaskPeriodChart";
import {
  TaskAnalyticsHighlights,
  TaskPriorityDistribution,
  TaskTeamBreakdown,
  TaskWorksheetBreakdown,
} from "@/components/tasks/TaskAnalyticsPanels";
import type { DashboardPeriod } from "@/lib/dashboard-chart-data";
import {
  useTasksListQuery,
  useUpdateTaskMutation,
  type ApiTaskRow,
} from "@/hooks/use-tasks-list";

import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import { useCreateWorksheetMutation } from "@/hooks/use-create-worksheet";
import { useUpdateWorksheetMutation } from "@/hooks/use-update-worksheet";
import { useCreateTaskMutation } from "@/hooks/use-create-task";
import { useDuplicateTaskMutation } from "@/hooks/use-duplicate-task";
import { useChecklistTemplatesQuery } from "@/hooks/use-checklist-templates";
import { useTaskTemplatesQuery } from "@/hooks/use-task-templates";
import { useTeamMembersQuery, type TeamMemberRow } from "@/hooks/use-team-members";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import { mapApiTaskToPortal } from "@/lib/map-api-task";
import { canReceiveTaskAssignment } from "@/lib/task-assignees";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { PlanUpgradeModal } from "@/components/billing/PlanUpgradeModal";
import { AutomationWorkbench } from "@/components/automation/AutomationWorkbench";
import { AlertDialog } from "@/components/common/AppDialog";
import {
  TaskCalendarView,
  TaskGanttView,
  TaskTeamView,
  type TaskWorksheetViewItem,
} from "@/components/tasks/TaskWorksheetViews";
import { cn } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/api-client";
import { isWorksheetLimitError } from "@/lib/limit-errors";

function teamMemberLabel(m: TeamMemberRow) {
  return (
    m.fullName?.trim() ||
    [m.firstName, m.lastName].filter(Boolean).join(" ").trim() ||
    m.email
  );
}

function filterTasks(
  tasks: PortalTask[],
  q: string,
  worksheet: string,
  status: string,
  priority: string,
  scope: string,
): PortalTask[] {
  const qq = q.trim().toLowerCase();
  return tasks.filter((t) => {
    if (
      qq &&
      !t.title.toLowerCase().includes(qq) &&
      !t.code.toLowerCase().includes(qq) &&
      !(t.description?.toLowerCase().includes(qq))
    ) {
      return false;
    }
    if (worksheet !== "all") {
      const suffix = worksheet.includes(" / ") ? worksheet.split(" / ").slice(1).join(" / ") : worksheet;
      if (t.worksheet !== worksheet && t.worksheet !== suffix) return false;
    }
    if (status !== "all" && t.status !== status) return false;
    if (priority !== "all" && t.priority !== priority) return false;
    if (scope === "due_7d" && (t.status === "completed" || t.daysOffset < 0 || t.daysOffset > 7)) return false;
    return true;
  });
}

export type TaskManagementViewProps = {
  /** When opening `/tasks?worksheet=Name`, pre-select that worksheet filter. */
  initialWorksheetFilter?: string;
  /** When opening `/tasks?q=...`, pre-fill search. */
  initialSearchQuery?: string;
  /** Supports deep-linking between task board and automation studio. */
  initialSection?: string;
  /** Supports deep-linking between task board and analytics panel. */
  initialPanel?: string;
  /** Optional deep-link status filter (`completed`, `in_progress`, `pending`, `review`, `overdue`). */
  initialStatusFilter?: string;
  /** Optional deep-link assigned filter (`all`, `me`, `unassigned`). */
  initialAssignedFilter?: string;
  /** Optional deep-link scope filter (`all`, `due_7d`). */
  initialScopeFilter?: string;
};

type WorksheetCoreView = "overview" | "kanban" | "gantt";
type WorksheetExtraView = "grid" | "list" | "calendar" | "team";
type WorksheetView = WorksheetCoreView | WorksheetExtraView;

const EXTRA_VIEW_OPTIONS: Array<{ id: WorksheetExtraView; label: string }> = [
  { id: "grid", label: "Grid" },
  { id: "list", label: "List" },
  { id: "calendar", label: "Calendar" },
  { id: "team", label: "Team" },
];
const WORKSHEET_EXTRA_VIEWS_KEY = "portal360-task-worksheet-extra-views";
const WORKSHEET_ACTIVE_VIEW_KEY = "portal360-task-worksheet-active-view";

export function TaskManagementView({
  initialWorksheetFilter,
  initialSearchQuery,
  initialSection,
  initialPanel,
  initialStatusFilter,
  initialAssignedFilter,
  initialScopeFilter,
}: TaskManagementViewProps = {}) {
  const { data: session, isPending: sessionPending } = usePortalSession();
  const { role, userId } = React.useMemo(() => derivePortalLabels(session), [session]);
  /** CLIENT users cannot create; everyone else sees forms — API enforces USER-only for POST. */
  const showCreateForms = role !== "CLIENT";
  const section = initialSection === "automation" ? "automation" : "tasks";
  const panel = initialPanel === "analytics" ? "analytics" : "tasks";
  const initialStatus = ["all", "completed", "in_progress", "pending", "review", "overdue"].includes(
    initialStatusFilter ?? "",
  )
    ? (initialStatusFilter as string)
    : "all";
  const initialAssigned = ["all", "me", "unassigned"].includes(initialAssignedFilter ?? "")
    ? (initialAssignedFilter as string)
    : "all";
  const initialScope = ["all", "due_7d"].includes(initialScopeFilter ?? "")
    ? (initialScopeFilter as string)
    : "all";

  const [assigned, setAssigned] = React.useState(initialAssigned);
  const tasksListFilters = React.useMemo(() => {
    if (assigned === "me" && userId) return { assignedToUserId: userId };
    return undefined;
  }, [assigned, userId]);
  const { data: apiTasks, isLoading, isError, refetch } = useTasksListQuery(tasksListFilters);
  const { data: worksheets = [], isLoading: wsLoading } = useWorksheetsListQuery();
  const { data: crmEntitiesData } = useCrmEntities();
  const createWs = useCreateWorksheetMutation();
  const updateWs = useUpdateWorksheetMutation();
  const createTask = useCreateTaskMutation();
  const duplicateTask = useDuplicateTaskMutation();
  const updateTask = useUpdateTaskMutation();
  const { data: checklistTemplates = [] } = useChecklistTemplatesQuery(showCreateForms);
  const { data: taskPresets = [] } = useTaskTemplatesQuery(showCreateForms);
  const { data: teamMembers = [], isLoading: teamLoading } = useTeamMembersQuery({
    enabled: showCreateForms,
  });

  const [newWsName, setNewWsName] = React.useState("");
  const [newWsClientName, setNewWsClientName] = React.useState("");
  const [newTaskTitle, setNewTaskTitle] = React.useState("");
  const [newTaskDescription, setNewTaskDescription] = React.useState("");
  const [newTaskWorksheetId, setNewTaskWorksheetId] = React.useState("");
  const [newTaskAssigneeIds, setNewTaskAssigneeIds] = React.useState<string[]>([]);
  /** Checklist template id (lines), not task preset */
  const [newTaskChecklistTemplateId, setNewTaskChecklistTemplateId] = React.useState<string>("");
  const [newTaskPresetId, setNewTaskPresetId] = React.useState<string>("");
  const [createWsOpen, setCreateWsOpen] = React.useState(false);
  const [createTaskOpen, setCreateTaskOpen] = React.useState(false);
  const [showTaskImport, setShowTaskImport] = React.useState(false);
  const [editWsOpen, setEditWsOpen] = React.useState(false);
  const [editWsName, setEditWsName] = React.useState("");
  const [createWsError, setCreateWsError] = React.useState<string | null>(null);
  const [planUpgradeOpen, setPlanUpgradeOpen] = React.useState(false);
  const [planUpgradeReason, setPlanUpgradeReason] = React.useState<string | null>(null);

  const [modalTask, setModalTask] = React.useState<PortalTask | null>(null);
  const [query, setQuery] = React.useState("");
  const [view, setView] = React.useState<TaskViewMode>("grid");
  const [filtersOpen, setFiltersOpen] = React.useState(true);
  const [workspace, setWorkspace] = React.useState("all");
  const [status, setStatus] = React.useState(initialStatus);
  const [priority, setPriority] = React.useState("all");
  const [startDate, setStartDate] = React.useState<Date | null>(null);
  const [dueDate, setDueDate] = React.useState<Date | null>(null);
  const [scope, setScope] = React.useState(initialScope);
  const [period, setPeriod] = React.useState<DashboardPeriod>("Weekly");
  const [statsOpen, setStatsOpen] = React.useState(false);
  const [sheetExtraViewsByWorksheet, setSheetExtraViewsByWorksheet] = React.useState<
    Record<string, WorksheetExtraView[]>
  >({});
  const [sheetActiveViewByWorksheet, setSheetActiveViewByWorksheet] = React.useState<
    Record<string, WorksheetView>
  >({});
  const [sheetViewMenuOpen, setSheetViewMenuOpen] = React.useState(false);
  const sheetViewMenuRef = React.useRef<HTMLDivElement | null>(null);
  const [duplicatingTaskId, setDuplicatingTaskId] = React.useState<string | null>(null);
  const [duplicateSuccess, setDuplicateSuccess] = React.useState(false);

  const handleCreateWorksheet = React.useCallback(async () => {
    const ws = newWsName.trim();
    if (!ws) return;
    const finalName = newWsClientName.trim() ? `${newWsClientName.trim()} / ${ws}` : ws;
    try {
      setCreateWsError(null);
      await createWs.mutateAsync({ name: finalName });
      setNewWsName("");
      setNewWsClientName("");
      setCreateWsOpen(false);
    } catch (error) {
      if (isWorksheetLimitError(error)) {
        createWs.reset();
        setPlanUpgradeReason(apiErrorMessage(error));
        setPlanUpgradeOpen(true);
        setCreateWsOpen(false);
        return;
      }
      setCreateWsError(apiErrorMessage(error));
    }
  }, [
    createWs,
    newWsClientName,
    newWsName,
    setCreateWsError,
    setCreateWsOpen,
    setPlanUpgradeOpen,
    setPlanUpgradeReason,
  ]);
  const crmEntities = React.useMemo(
    () =>
      (crmEntitiesData?.rows ?? []) as Array<{
        id: string;
        entityName?: string;
        entityType?: string;
        contacts?: Array<{ id: string; firstName?: string; lastName?: string; isPrimaryContact?: boolean }>;
      }>,
    [crmEntitiesData?.rows],
  );

  // Group entities by their primary contact (client person) for the worksheet dropdown
  const crmClientGroups = React.useMemo(() => {
    const map = new Map<string, { key: string; name: string; entities: typeof crmEntities }>();
    const entityNames = new Set<string>();

    for (const e of crmEntities) {
      if (!e.entityName?.trim()) continue;
      entityNames.add(e.entityName.trim());
      const contacts = (e as any).contacts ?? [];
      const primary = contacts.find((c: any) => c.isPrimaryContact) ?? contacts[0] ?? null;
      const key = (primary?.id as string) ?? `__e_${e.id}`;
      const name = primary
        ? `${primary.firstName ?? ""} ${primary.lastName ?? ""}`.trim() || e.entityName
        : e.entityName ?? "Unknown";
      if (!map.has(key)) map.set(key, { key, name, entities: [] });
      map.get(key)!.entities.push(e);
    }

    // Worksheet-only prefixes that have no CRM entity yet
    for (const w of worksheets) {
      const prefix = w.name.split(" / ")[0]?.trim();
      if (prefix && !entityNames.has(prefix)) {
        const key = `ws-${prefix}`;
        if (!map.has(key)) {
          map.set(key, { key, name: prefix, entities: [{ id: key, entityName: prefix, entityType: undefined }] });
        }
      }
    }

    return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [crmEntities, worksheets]);

  const apiTasksForView = React.useMemo((): ApiTaskRow[] => {
    if (!apiTasks?.length) return [];
    if (assigned !== "unassigned") return apiTasks;
    return apiTasks.filter((t) => {
      const hasJoin = Boolean(t.assignees && t.assignees.length > 0);
      const primary = t.assignedTo?.trim();
      return !primary && !hasJoin;
    });
  }, [apiTasks, assigned]);

  const portalTasks = React.useMemo(() => {
    if (!apiTasksForView.length) return [];
    return apiTasksForView.map(mapApiTaskToPortal);
  }, [apiTasksForView]);

  const worksheetOptions = React.useMemo(() => {
    const byName = new Map<string, string>();
    for (const w of worksheets) {
      byName.set(w.name, w.name);
    }
    for (const t of portalTasks) {
      if (t.worksheet) byName.set(t.worksheet, t.worksheet);
    }
    const sorted = Array.from(byName.keys()).sort((a, b) => a.localeCompare(b));
    return [
      { value: "all", label: "All worksheets" },
      ...sorted.map((n) => ({ value: n, label: n })),
    ];
  }, [portalTasks, worksheets]);

  React.useEffect(() => {
    if (!newTaskWorksheetId && worksheets.length === 1) {
      setNewTaskWorksheetId(worksheets[0].id);
    }
  }, [worksheets, newTaskWorksheetId]);

  React.useEffect(() => {
    if (!initialWorksheetFilter?.trim()) return;
    setWorkspace(initialWorksheetFilter.trim());
  }, [initialWorksheetFilter]);

  React.useEffect(() => {
    if (!initialSearchQuery?.trim()) return;
    setQuery(initialSearchQuery.trim());
  }, [initialSearchQuery]);

  React.useEffect(() => {
    if (!createWsOpen) return;
    setCreateWsError(null);
  }, [createWsOpen]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const rawExtra = window.localStorage.getItem(WORKSHEET_EXTRA_VIEWS_KEY);
      const rawActive = window.localStorage.getItem(WORKSHEET_ACTIVE_VIEW_KEY);
      if (rawExtra) {
        const parsed = JSON.parse(rawExtra) as Record<string, WorksheetExtraView[]>;
        if (parsed && typeof parsed === "object") {
          setSheetExtraViewsByWorksheet(parsed);
        }
      }
      if (rawActive) {
        const parsed = JSON.parse(rawActive) as Record<string, WorksheetView>;
        if (parsed && typeof parsed === "object") {
          setSheetActiveViewByWorksheet(parsed);
        }
      }
    } catch {
      // ignore local storage corruption
    }
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(
        WORKSHEET_EXTRA_VIEWS_KEY,
        JSON.stringify(sheetExtraViewsByWorksheet),
      );
      window.localStorage.setItem(
        WORKSHEET_ACTIVE_VIEW_KEY,
        JSON.stringify(sheetActiveViewByWorksheet),
      );
    } catch {
      // ignore local storage write failures
    }
  }, [sheetExtraViewsByWorksheet, sheetActiveViewByWorksheet]);

  React.useEffect(() => {
    if (!["all", "completed", "in_progress", "pending", "review", "overdue"].includes(initialStatusFilter ?? "")) {
      return;
    }
    setStatus(initialStatusFilter ?? "all");
  }, [initialStatusFilter]);

  React.useEffect(() => {
    if (!["all", "me", "unassigned"].includes(initialAssignedFilter ?? "")) {
      return;
    }
    setAssigned(initialAssignedFilter ?? "all");
  }, [initialAssignedFilter]);

  React.useEffect(() => {
    if (!["all", "due_7d"].includes(initialScopeFilter ?? "")) {
      return;
    }
    setScope(initialScopeFilter ?? "all");
  }, [initialScopeFilter]);

  const filtered = React.useMemo(
    () => filterTasks(portalTasks, query, workspace, status, priority, scope),
    [portalTasks, query, workspace, status, priority, scope],
  );

  const kpisAll = React.useMemo(() => taskKpis(portalTasks), [portalTasks]);
  const kpisFiltered = React.useMemo(() => taskKpis(filtered), [filtered]);
  const apiTaskById = React.useMemo(() => {
    const m = new Map<string, ApiTaskRow>();
    for (const row of apiTasksForView) m.set(row.id, row);
    return m;
  }, [apiTasksForView]);
  const filteredTaskIds = React.useMemo(() => new Set(filtered.map((task) => task.id)), [filtered]);
  const analyticsRows = React.useMemo(
    () => apiTasksForView.filter((row) => filteredTaskIds.has(row.id)),
    [apiTasksForView, filteredTaskIds],
  );

  const filteredWorksheetItems = React.useMemo<TaskWorksheetViewItem[]>(
    () =>
      filtered.map((task) => {
        const row = apiTaskById.get(task.id);
        return {
          task,
          dueDate: row?.dueDate ? new Date(row.dueDate) : null,
          startDate: row?.startDate ? new Date(row.startDate) : null,
          assignees: task.assignees ?? [],
        };
      }),
    [filtered, apiTaskById],
  );

  const selectedWorksheetForLinks = React.useMemo(() => {
    const candidate =
      workspace !== "all" ? workspace.trim() : initialWorksheetFilter?.trim();
    if (!candidate || candidate === "all") return "";
    return candidate;
  }, [workspace, initialWorksheetFilter]);
  const selectedWorksheetRow = React.useMemo(() => {
    if (!selectedWorksheetForLinks) return null;
    return (
      worksheets.find((w) => w.name === selectedWorksheetForLinks) ??
      worksheets.find((w) => {
        const suffix = w.name.includes(" / ") ? w.name.split(" / ").slice(1).join(" / ") : w.name;
        return suffix === selectedWorksheetForLinks;
      }) ??
      null
    );
  }, [selectedWorksheetForLinks, worksheets]);
  const isWorksheetScoped = selectedWorksheetForLinks.length > 0;
  const activeWorksheetView = isWorksheetScoped
    ? (sheetActiveViewByWorksheet[selectedWorksheetForLinks] ?? "overview")
    : null;
  const worksheetExtraViews = isWorksheetScoped
    ? (sheetExtraViewsByWorksheet[selectedWorksheetForLinks] ?? [])
    : [];
  const resolvedTaskView: TaskViewMode = isWorksheetScoped
    ? activeWorksheetView === "kanban"
      ? "kanban"
      : activeWorksheetView === "list"
        ? "list"
        : "grid"
    : view;
  const toolbarActiveStandardView: TaskViewMode | null =
    isWorksheetScoped &&
      (activeWorksheetView === "calendar" ||
        activeWorksheetView === "team" ||
        activeWorksheetView === "gantt")
      ? null
      : resolvedTaskView;
  const toolbarExtraViews = isWorksheetScoped
    ? worksheetExtraViews
      .filter((v): v is "calendar" | "team" => v === "calendar" || v === "team")
      .map((id) => ({
        id,
        label: EXTRA_VIEW_OPTIONS.find((x) => x.id === id)?.label ?? id,
      }))
    : [];
  const toolbarActiveExtraViewId =
    activeWorksheetView === "calendar" || activeWorksheetView === "team"
      ? activeWorksheetView
      : null;
  const isCustomWorksheetView =
    isWorksheetScoped &&
    (activeWorksheetView === "calendar" ||
      activeWorksheetView === "team" ||
      activeWorksheetView === "gantt");

  React.useEffect(() => {
    if (!isWorksheetScoped) {
      setSheetViewMenuOpen(false);
      return;
    }
    setSheetActiveViewByWorksheet((prev) => {
      if (prev[selectedWorksheetForLinks]) return prev;
      return { ...prev, [selectedWorksheetForLinks]: "overview" };
    });
  }, [isWorksheetScoped, selectedWorksheetForLinks]);

  React.useEffect(() => {
    if (!sheetViewMenuOpen) return;
    const onDoc = (e: MouseEvent) => {
      const el = sheetViewMenuRef.current;
      if (!el) return;
      if (el.contains(e.target as Node)) return;
      setSheetViewMenuOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [sheetViewMenuOpen]);

  const tasksTabHref = selectedWorksheetForLinks
    ? `/tasks?worksheet=${encodeURIComponent(selectedWorksheetForLinks)}`
    : "/tasks";
  const analyticsTabHref = selectedWorksheetForLinks
    ? `/tasks?panel=analytics&worksheet=${encodeURIComponent(selectedWorksheetForLinks)}`
    : "/tasks?panel=analytics";

  if (isLoading || sessionPending) {
    return (
      <div className="flex min-h-[400px] flex-col items-center justify-center gap-3 p-8">
        <Loader2 className="size-10 animate-spin text-[#6366F1]" />
        <p className="text-sm text-muted-foreground">
          Loading workspace…
        </p>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
        <p className="font-semibold text-foreground">Could not load tasks</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Check that you are signed in and the backend is running.
        </p>
        <Button className="mt-4" variant="outline" onClick={() => void refetch()}>
          Retry
        </Button>
      </div>
    );
  }

  const sectionTabClass = (active: boolean) =>
    active
      ? "inline-flex items-center rounded-xl bg-[#6366F1] px-4 py-2 text-sm font-semibold text-white shadow-sm"
      : "inline-flex items-center rounded-xl border border-border/60 bg-card px-4 py-2 text-sm font-medium text-muted-foreground transition hover:border-[#6366F1]/30 hover:text-foreground dark:border-white/10";
  const worksheetViewTabClass = (active: boolean) =>
    active
      ? "inline-flex items-center rounded-lg border border-[#6366F1]/40 bg-[#6366F1]/10 px-3 py-1.5 text-xs font-semibold text-[#6366F1]"
      : "inline-flex items-center rounded-lg border border-border/60 bg-background px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-[#6366F1]/30 hover:text-foreground dark:border-white/10";

  const setWorksheetView = (viewId: WorksheetView) => {
    if (!isWorksheetScoped) return;
    setSheetActiveViewByWorksheet((prev) => ({
      ...prev,
      [selectedWorksheetForLinks]: viewId,
    }));
  };

  const addWorksheetExtraView = (viewId: WorksheetExtraView) => {
    if (!isWorksheetScoped) return;
    setSheetExtraViewsByWorksheet((prev) => {
      const curr = prev[selectedWorksheetForLinks] ?? [];
      if (curr.includes(viewId)) return prev;
      return {
        ...prev,
        [selectedWorksheetForLinks]: [...curr, viewId],
      };
    });
    setWorksheetView(viewId);
    setSheetViewMenuOpen(false);
  };

  if (section === "automation") {
    return (
      <motion.div
        className="w-full space-y-5 p-4 md:p-6 lg:p-8"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#6366F1]">
              Productivity Centre
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-foreground dark:text-white">
              Automation Studio
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Build workflow automations inside Productivity Centre, then connect templates from task data sources.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={tasksTabHref} className={sectionTabClass(false)}>
            Task
          </Link>
          <Link href={analyticsTabHref} className={sectionTabClass(false)}>
            Analytics
          </Link>
        </div>

        <p className="text-xs text-muted-foreground">
          Task and checklist templates are workspace-level presets. Pick the target worksheet in Automation Studio to
          apply actions to the right sheet.
        </p>

        <AutomationWorkbench preferredWorksheetName={selectedWorksheetForLinks || undefined} />
      </motion.div>
    );
  }

  //clean up filters...
  const handleClearFilters = () => {
    setQuery("");
    setWorkspace("all");
    setStatus("all");
    setPriority("all");
    setAssigned("all");
    setScope("all");
    setStartDate(null); // Date reset
    setDueDate(null);   // Date reset
  };


  return (
    <>
    <motion.div
      className="w-full space-y-4 p-4 md:p-5 lg:p-6"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground dark:text-white">
            {panel === "analytics" ? "Task analytics" : "Task management"}
          </h1>
        </div>
        {panel === "tasks" && showCreateForms ? (
          <div className="flex flex-wrap items-center gap-2">
            {selectedWorksheetRow ? (
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => {
                  setEditWsName(selectedWorksheetRow.name);
                  setEditWsOpen(true);
                }}
              >
                Edit sheet name
              </Button>
            ) : null}
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={() => setShowTaskImport(true)}
            >
              <Upload className="mr-1 size-3.5" />
              Import CSV
            </Button>
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              disabled={wsLoading || worksheets.length === 0 || createTask.isPending}
              onClick={() => {
                if (!newTaskWorksheetId && worksheets.length > 0) {
                  setNewTaskWorksheetId(worksheets[0].id);
                }
                setCreateTaskOpen(true);
              }}
            >
              Create task
            </Button>
            <Button
              type="button"
              className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
              disabled={createWs.isPending}
              onClick={() => setCreateWsOpen(true)}
            >
              Create worksheet
            </Button>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Link href={tasksTabHref} className={sectionTabClass(panel === "tasks")}>
          Task
        </Link>
        <Link href={analyticsTabHref} className={sectionTabClass(panel === "analytics")}>
          Analytics
        </Link>
      </div>

      {panel === "tasks" && !showCreateForms ? (
        <p className="rounded-xl border border-border/60 bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
          Worksheet and task creation is limited to the workspace owner.
        </p>
      ) : null}

      {panel === "tasks" && isWorksheetScoped ? (
        <div className="rounded-2xl border border-border/60 bg-card/70 p-3 dark:border-white/10 dark:bg-neutral-900/70">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className={worksheetViewTabClass(activeWorksheetView === "overview")}
              onClick={() => setWorksheetView("overview")}
            >
              Overview
            </button>
            <button
              type="button"
              className={worksheetViewTabClass(activeWorksheetView === "kanban")}
              onClick={() => setWorksheetView("kanban")}
            >
              Kanban
            </button>
            <button
              type="button"
              className={worksheetViewTabClass(activeWorksheetView === "gantt")}
              onClick={() => setWorksheetView("gantt")}
            >
              Gantt
            </button>

            <div className="relative ml-auto" ref={sheetViewMenuRef}>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-lg border border-border/60 bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
                onClick={() => setSheetViewMenuOpen((v) => !v)}
              >
                <Plus className="size-3.5" />
                View
                <ChevronDown className={cn("size-3.5 transition", sheetViewMenuOpen && "rotate-180")} />
              </button>
              {sheetViewMenuOpen ? (
                <div className="absolute right-0 top-[calc(100%+6px)] z-30 min-w-40 rounded-lg border border-border/70 bg-card p-1 shadow-lg dark:border-white/10">
                  {EXTRA_VIEW_OPTIONS.map((opt) => {
                    const already = worksheetExtraViews.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={cn(
                          "flex w-full items-center justify-between rounded-md px-2 py-1.5 text-left text-xs",
                          already
                            ? "cursor-pointer text-[#6366F1] hover:bg-[#6366F1]/10"
                            : "text-foreground hover:bg-muted",
                        )}
                        onClick={() => addWorksheetExtraView(opt.id)}
                      >
                        <span>{opt.label}</span>
                        {already ? <span className="text-[10px]">Added</span> : null}
                      </button>
                    );
                  })}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      <CrmModalShell
        open={createWsOpen}
        onClose={() => {
          setCreateWsOpen(false);
          setCreateWsError(null);
        }}
        title="Create worksheet"
        subtitle="Add a worksheet, then create tasks under it."
        maxWidth="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              disabled={createWs.isPending}
              onClick={() => setCreateWsOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
              disabled={newWsName.trim().length < 2 || createWs.isPending}
              onClick={() => void handleCreateWorksheet()}
            >
              {createWs.isPending ? "Creating…" : "Create"}
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <label className="space-y-1.5">
            <p className="text-sm font-medium">Client entity</p>
            <p className="text-xs text-muted-foreground">
              Worksheet will be prefixed with the entity name (e.g.{" "}
              <span className="font-medium text-foreground">
                {newWsClientName ? `${newWsClientName} / ` : "EntityName / "}
              </span>
              {newWsName.trim() || "Worksheet name"})
            </p>
            <SelectField
              value={newWsClientName}
              onChange={(e) => setNewWsClientName(e.target.value)}
            >
              <option value="">— No client prefix —</option>
              {crmClientGroups.map((group) => (
                <optgroup key={group.key} label={group.name}>
                  {group.entities.map((e) => (
                    <option key={e.id} value={e.entityName ?? ""}>
                      {e.entityType === "INDIVIDUAL"
                        ? "👤"
                        : e.entityType === "TRUST"
                          ? "🛡️"
                          : e.entityType
                            ? "🏢"
                            : "📄"}{" "}
                      {e.entityName}
                    </option>
                  ))}
                </optgroup>
              ))}
            </SelectField>
          </label>
          <label className="space-y-1.5">
            <p className="text-sm font-medium">Worksheet name</p>
            <Input
              placeholder="e.g. Operations"
              value={newWsName}
              onChange={(e) => setNewWsName(e.target.value)}
            />
          </label>
          {createWsError ? (
            <p className="text-sm text-destructive">{createWsError}</p>
          ) : createWs.isError ? (
            <p className="text-sm text-destructive">
              {(createWs.error as Error | undefined)?.message ?? "Could not create worksheet."}
            </p>
          ) : null}
        </div>
      </CrmModalShell>

      <CrmModalShell
        open={editWsOpen}
        onClose={() => setEditWsOpen(false)}
        title="Edit worksheet"
        subtitle="Rename this worksheet."
        maxWidth="max-w-xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={() => setEditWsOpen(false)}
              disabled={updateWs.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
              disabled={!editWsName.trim() || updateWs.isPending || !selectedWorksheetRow}
              onClick={() => {
                if (!selectedWorksheetRow) return;
                void updateWs
                  .mutateAsync({
                    id: selectedWorksheetRow.id,
                    patch: { name: editWsName.trim() },
                  })
                  .then(() => {
                    setEditWsOpen(false);
                  });
              }}
            >
              {updateWs.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <label className="space-y-1.5">
            <p className="text-sm font-medium">Worksheet name</p>
            <Input
              value={editWsName}
              onChange={(e) => setEditWsName(e.target.value)}
            />
          </label>
          {updateWs.isError ? (
            <p className="text-sm text-destructive">
              {(updateWs.error as Error | undefined)?.message ?? "Could not update worksheet."}
            </p>
          ) : null}
        </div>
      </CrmModalShell>

      <CrmModalShell
        open={createTaskOpen}
        onClose={() => setCreateTaskOpen(false)}
        title="Create task"
        subtitle="Title, optional description, worksheet, and assign members."
        maxWidth="max-w-2xl"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              disabled={createTask.isPending}
              onClick={() => setCreateTaskOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
              disabled={newTaskTitle.trim().length < 2 || !newTaskWorksheetId || createTask.isPending}
              onClick={() => {
                const title = newTaskTitle.trim();
                if (title.length < 2 || !newTaskWorksheetId) return;
                void createTask
                  .mutateAsync({
                    title,
                    worksheetId: newTaskWorksheetId,
                    ...(newTaskDescription.trim() ? { description: newTaskDescription.trim() } : {}),
                    ...(newTaskAssigneeIds.length ? { assignedToIds: newTaskAssigneeIds } : {}),
                    ...(newTaskChecklistTemplateId.trim()
                      ? { checklistTemplateId: newTaskChecklistTemplateId.trim() }
                      : {}),
                    ...(newTaskPresetId.trim() ? { taskTemplateId: newTaskPresetId.trim() } : {}),
                  })
                  .then(() => {
                    setNewTaskTitle("");
                    setNewTaskDescription("");
                    setNewTaskAssigneeIds([]);
                    setNewTaskChecklistTemplateId("");
                    setNewTaskPresetId("");
                    setCreateTaskOpen(false);
                  });
              }}
            >
              {createTask.isPending ? "Creating…" : "Create task"}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <label className="space-y-1.5">
            <p className="text-sm font-medium">Task preset (optional)</p>
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm dark:border-white/10 dark:bg-neutral-900"
              value={newTaskPresetId}
              onChange={(e) => {
                const id = e.target.value;
                setNewTaskPresetId(id);
                if (!id) return;
                const t = taskPresets.find((x) => x.id === id);
                if (!t) return;
                setNewTaskTitle(t.title);
                setNewTaskDescription(t.description ?? "");
                if (t.checklistTemplateId) setNewTaskChecklistTemplateId(t.checklistTemplateId);
              }}
            >
              <option value="">None — fill manually</option>
              {taskPresets.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-muted-foreground">
              Fills title, description, and checklist from Settings → Tasks. You can edit before creating.
            </p>
          </label>
          <label className="space-y-1.5">
            <p className="text-sm font-medium">Task title</p>
            <Input
              placeholder="e.g. Prepare roadmap"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
            />
          </label>
          <label className="space-y-1.5">
            <p className="text-sm font-medium">Description (optional)</p>
            <textarea
              className="min-h-[96px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm placeholder:text-muted-foreground dark:border-white/10 dark:bg-neutral-900"
              placeholder="Add details…"
              value={newTaskDescription}
              onChange={(e) => setNewTaskDescription(e.target.value)}
            />
          </label>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-foreground">Worksheet</p>
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm dark:border-white/10 dark:bg-neutral-900"
                value={newTaskWorksheetId}
                onChange={(e) => setNewTaskWorksheetId(e.target.value)}
                disabled={wsLoading || worksheets.length === 0}
              >
                {worksheets.length === 0 ? (
                  <option value="">Create a worksheet first</option>
                ) : (
                  worksheets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-foreground">Assign to (optional)</p>
              {teamLoading ? (
                <p className="text-xs text-muted-foreground">Loading team…</p>
              ) : teamMembers.filter((m) => m.isActive && canReceiveTaskAssignment(m)).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No assignable staff yet — add internal staff from{" "}
                  <a className="font-medium text-[#6366F1] underline" href="/team">
                    Team
                  </a>
                  . Client portal logins cannot be assigned tasks.
                </p>
              ) : (
                <div className="max-h-44 space-y-2 overflow-y-auto rounded-lg border border-border/60 bg-muted/10 p-2">
                  {teamMembers
                    .filter((m) => m.isActive && canReceiveTaskAssignment(m))
                    .map((m) => {
                      const checked = newTaskAssigneeIds.includes(m.id);
                      return (
                        <label
                          key={m.id}
                          className="flex cursor-pointer items-start gap-2 rounded-md px-1 py-0.5 text-sm hover:bg-muted/50"
                        >
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={checked}
                            onChange={() => {
                              setNewTaskAssigneeIds((prev) =>
                                checked ? prev.filter((id) => id !== m.id) : [...prev, m.id],
                              );
                            }}
                          />
                          <span className="min-w-0">
                            <span className="font-medium">{teamMemberLabel(m)}</span>
                            <span className="block truncate text-xs text-muted-foreground">{m.email}</span>
                          </span>
                        </label>
                      );
                    })}
                </div>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-medium text-foreground">Checklist template (optional)</p>
            <select
              className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm dark:border-white/10 dark:bg-neutral-900"
              value={newTaskChecklistTemplateId}
              onChange={(e) => setNewTaskChecklistTemplateId(e.target.value)}
            >
              <option value="">None</option>
              {checklistTemplates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-muted-foreground">
              Create templates under{" "}
              <a className="font-medium text-[#6366F1] underline" href="/settings?tab=tasks">
                Settings → Tasks
              </a>
              .
            </p>
          </div>

          {createTask.isError ? (
            <p className="text-sm text-destructive">
              {(createTask.error as Error | undefined)?.message ?? "Could not create task."}
            </p>
          ) : null}
        </div>
      </CrmModalShell>

      {panel === "tasks" ? (
        <div className="space-y-2">
          <div className="flex items-center justify-end">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="rounded-xl"
              onClick={() => setStatsOpen((v) => !v)}
            >
              {statsOpen ? "Hide stats" : "Show stats"}
            </Button>
          </div>
          {statsOpen ? (
            <TaskKpiStrip
              total={kpisAll.total}
              inProgress={kpisAll.inProgress}
              completed={kpisAll.completed}
              pending={kpisAll.pending}
              overdue={kpisAll.overdue}
            />
          ) : null}
        </div>
      ) : null}

      {panel === "analytics" ? (
        <div className="space-y-4">
          <TaskAnalyticsHighlights tasks={analyticsRows} />

          <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
            <SegmentedTaskPeriodChart period={period} onPeriodChange={setPeriod} tasks={analyticsRows} />
            <TaskStatusDistribution
              counts={{
                completed: kpisFiltered.completed,
                inProgress: kpisFiltered.inProgress,
                review: kpisFiltered.review,
                pending: kpisFiltered.pending,
                overdue: kpisFiltered.overdue,
              }}
            />
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <TaskWorksheetBreakdown tasks={analyticsRows} />
            <TaskPriorityDistribution tasks={analyticsRows} />
          </div>

          <div className="grid gap-4">
            <TaskTeamBreakdown tasks={analyticsRows} />
          </div>
        </div>
      ) : null}

      {panel === "tasks" ? (
        <>
          <TaskFiltersToolbar
            query={query}
            onQueryChange={setQuery}
            view={resolvedTaskView}
            onViewChange={(v) => {
              if (!isWorksheetScoped) {
                setView(v);
                return;
              }
              if (v === "kanban") {
                setWorksheetView("kanban");
                return;
              }
              if (v === "list") {
                setWorksheetView("list");
                return;
              }
              setWorksheetView("grid");
            }}
            activeStandardView={toolbarActiveStandardView}
            extraViewOptions={toolbarExtraViews}
            activeExtraViewId={toolbarActiveExtraViewId}
            onExtraViewSelect={(id) => {
              if (id === "calendar" || id === "team") {
                setWorksheetView(id);
              }
            }}
            showViewToggle
            filtersOpen={filtersOpen}
            onToggleFilters={() => setFiltersOpen((v) => !v)}
            workspaceOptions={worksheetOptions}
            workspace={workspace}
            onWorkspace={setWorkspace}
            status={status}
            onStatus={setStatus}
            priority={priority}
            onPriority={setPriority}
            assigned={assigned}
            onAssigned={setAssigned}
            scope={scope}
            onScope={setScope}
            onClearFilters={handleClearFilters}
          />

          <AnimatePresence mode="wait">
            {isWorksheetScoped && activeWorksheetView === "calendar" ? (
              <motion.div
                key="calendar"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <TaskCalendarView items={filteredWorksheetItems} onOpenTask={setModalTask} />
              </motion.div>
            ) : isWorksheetScoped && activeWorksheetView === "team" ? (
              <motion.div
                key="team"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <TaskTeamView items={filteredWorksheetItems} onOpenTask={setModalTask} />
              </motion.div>
            ) : isWorksheetScoped && activeWorksheetView === "gantt" ? (
              <motion.div
                key="gantt"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <TaskGanttView items={filteredWorksheetItems} onOpenTask={setModalTask} />
              </motion.div>
            ) : resolvedTaskView === "grid" ? (
              <motion.div
                key="grid"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3"
              >
                {filtered.map((task, i) => (
                  <TaskCard
                    key={task.id}
                    task={task}
                    index={i}
                    onView={setModalTask}
                    isDuplicating={duplicatingTaskId === task.id}
                    onDuplicate={
                      showCreateForms
                        ? async (t) => {
                          setDuplicatingTaskId(t.id);
                          try {
                            await duplicateTask.mutateAsync(t.id);
                            setDuplicateSuccess(true);
                            setTimeout(() => setDuplicateSuccess(false), 3000);
                          } catch (error) {
                            // Error will be handled by mutation state
                          } finally {
                            setDuplicatingTaskId(null);
                          }
                        }
                        : undefined
                    }
                  />
                ))}
              </motion.div>
            ) : resolvedTaskView === "list" ? (
              <motion.div
                key="list"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <TaskListView tasks={filtered} onOpenTask={setModalTask} />
              </motion.div>
            ) : (
              <motion.div
                key="kanban"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="space-y-2"
              >
                <p className="text-xs text-muted-foreground">
                  Drag cards between columns to update status. Use the copy icon to duplicate a task (same worksheet).
                </p>
                <TaskKanbanView
                  tasks={filtered}
                  canMove
                  adjustDueDateOnStatusMove={role === "USER"}
                  onOpenTask={setModalTask}
                  duplicatingTaskId={duplicatingTaskId}
                  onDuplicateTask={
                    showCreateForms
                      ? async (t) => {
                        setDuplicatingTaskId(t.id);
                        try {
                          await duplicateTask.mutateAsync(t.id);
                          setDuplicateSuccess(true);
                          setTimeout(() => setDuplicateSuccess(false), 3000);
                        } catch (error) {
                          // Error will be handled by mutation state
                        } finally {
                          setDuplicatingTaskId(null);
                        }
                      }
                      : undefined
                  }
                  updateTask={updateTask}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {duplicateTask.isError ? (
            <p className="text-sm text-destructive">
              {(duplicateTask.error as Error | undefined)?.message ?? "Could not duplicate task."}
            </p>
          ) : null}

          {filtered.length === 0 && !isCustomWorksheetView ? (
            <div className="rounded-2xl border border-dashed border-border/70 py-16 text-center text-sm text-muted-foreground">
              {portalTasks.length === 0
                ? showCreateForms
                  ? "No tasks yet. Create a worksheet above, then add a task."
                  : "No tasks in your worksheet yet."
                : "No tasks match your filters."}
            </div>
          ) : null}

          <p className="text-center text-[11px] text-muted-foreground">
            Showing {filtered.length} of {portalTasks.length} tasks
          </p>

          <TaskDetailModal
            task={modalTask}
            open={modalTask !== null}
            onClose={() => setModalTask(null)}
            role={role}
            teamMembers={teamMembers}
          />
          <PlanUpgradeModal
            open={planUpgradeOpen}
            onClose={() => {
              setPlanUpgradeOpen(false);
              setPlanUpgradeReason(null);
            }}
            reason={planUpgradeReason}
          />
          <AlertDialog
            open={duplicateSuccess}
            onOpenChange={(v) => !v && setDuplicateSuccess(false)}
            title="Task Duplicated"
            description="The task has been successfully duplicated. You can find it in your task list."
          />
        </>
      ) : null}
    </motion.div>
    {showTaskImport && (
      <CsvImportModal
        open={showTaskImport}
        resourceType="tasks"
        onClose={() => setShowTaskImport(false)}
        onSuccess={() => setShowTaskImport(false)}
      />
    )}
    </>
  );
}
