"use client";

import Link from "next/link";
import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2, Upload } from "lucide-react";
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
  useTasksListItemsQuery,
  useUpdateTaskMutation,
  type ApiTaskRow,
} from "@/hooks/use-tasks-list";
import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import { useCreateWorksheetMutation } from "@/hooks/use-create-worksheet";
import { useUpdateWorksheetMutation } from "@/hooks/use-update-worksheet";
import { useCreateTaskMutation } from "@/hooks/use-create-task";
import { useDuplicateTaskMutation } from "@/hooks/use-duplicate-task";
import { useDeleteTaskMutation } from "@/hooks/use-delete-task";
import { useChecklistTemplatesQuery } from "@/hooks/use-checklist-templates";
import { useTaskTemplatesQuery } from "@/hooks/use-task-templates";
import { useTeamMembersQuery, type TeamMemberRow } from "@/hooks/use-team-members";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import { mapApiTaskToPortal } from "@/lib/map-api-task";
import { canReceiveTaskAssignment } from "@/lib/task-assignees";
import { useTaskStatusesQuery } from "@/hooks/use-task-statuses";
import { useTransitionTaskStatusMutation } from "@/hooks/use-approvals";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { WorksheetShareDialog } from "@/components/worksheets/WorksheetShareDialog";
import { PlanUpgradeModal } from "@/components/billing/PlanUpgradeModal";
import { AssigneeDropdown } from "@/components/common/AssigneeDropdown";
import { AutomationWorkbench } from "@/components/automation/AutomationWorkbench";
import { AlertDialog, ConfirmDialog } from "@/components/common/AppDialog";
import {
  TaskCalendarView,
  TaskGanttView,
  TaskTeamView,
  type TaskWorksheetViewItem,
} from "@/components/tasks/TaskWorksheetViews";
import { cn } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/api-client";
import { isPlanLimitError } from "@/lib/limit-errors";
import { TaskGanttChart } from "./TaskGanttChart";

function filterTasks(
  tasks: PortalTask[],
  q: string,
  worksheet: string,
  status: string,
  priority: string,
  scope: string,
  recurring: string,
  selectedTagIds: string[],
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
      const suffix = worksheet.includes(" / ")
        ? worksheet.split(" / ").slice(1).join(" / ")
        : worksheet;
      if (t.worksheet !== worksheet && t.worksheet !== suffix) return false;
    }
    if (status !== "all" && t.status !== status) return false;
    if (priority !== "all" && t.priority !== priority) return false;
    if (
      scope === "due_7d" &&
      (t.status === "completed" || t.daysOffset < 0 || t.daysOffset > 7)
    )
      return false;
    if (recurring === "recurring" && !t.seriesId) return false;
    if (recurring === "non_recurring" && t.seriesId) return false;
    if (selectedTagIds.length > 0) {
      const taskTagIds = (t.tags ?? []).map((tagRel: any) => tagRel.tagId || tagRel.tag?.id).filter(Boolean);
      const hasAll = selectedTagIds.every((id) => taskTagIds.includes(id));
      if (!hasAll) return false;
    }
    return true;
  });
}

export type TaskManagementViewProps = {
  initialWorksheetFilter?: string;
  initialSearchQuery?: string;
  initialSection?: string;
  initialPanel?: string;
  initialStatusFilter?: string;
  initialAssignedFilter?: string;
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

// ─── Minimal Create Task Modal ────────────────────────────────────────────────
// Clean, single-scroll, ClickUp-inspired — no recurring, no lodgement.
// Fields: title · description · due date · worksheet · assignee · checklist template
// ─────────────────────────────────────────────────────────────────────────────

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

  const {
    data: apiTasks = [],
    total: tasksTotal = 0,
    hasMore: tasksHasMore,
    isLoading,
    isError,
    refetch,
  } = useTasksListItemsQuery({ ...tasksListFilters, pageSize: 500 });
  const { data: worksheets = [], isLoading: wsLoading } = useWorksheetsListQuery();
  const { data: crmEntitiesData } = useCrmEntities();
  const createWs = useCreateWorksheetMutation();
  const updateWs = useUpdateWorksheetMutation();
  const createTask = useCreateTaskMutation();
  const duplicateTask = useDuplicateTaskMutation();
  const deleteTask = useDeleteTaskMutation();
  const updateTask = useUpdateTaskMutation();
  const transitionTaskStatus = useTransitionTaskStatusMutation();
  const { data: customStatuses = [] } = useTaskStatusesQuery(showCreateForms);
  // const { data: checklistTemplates = [] } = useChecklistTemplatesQuery(showCreateForms);
  const { data: checklistTemplates = [] } = useTaskTemplatesQuery(showCreateForms);
  const { data: teamMembers = [], isLoading: teamLoading } = useTeamMembersQuery({
    enabled: showCreateForms,
  });


  // ── Worksheet create state ──
  const [newWsName, setNewWsName] = React.useState("");
  const [newWsClientName, setNewWsClientName] = React.useState("");
  const [createWsError, setCreateWsError] = React.useState<string | null>(null);

  // ── Create task state (simplified — no recurring, no lodgement) ──
  const [newTaskTitle, setNewTaskTitle] = React.useState("");
  const [newTaskDescription, setNewTaskDescription] = React.useState("");
  const [newTaskWorksheetId, setNewTaskWorksheetId] = React.useState("");
  const [newTaskAssigneeIds, setNewTaskAssigneeIds] = React.useState<string[]>([]);
  const [newTaskDueDate, setNewTaskDueDate] = React.useState("");
  const [newTaskChecklistTemplateId, setNewTaskChecklistTemplateId] = React.useState("");
  const [newTaskSubtaskTemplateId, setNewTaskSubtaskTemplateId] = React.useState("");

  // ── Modal open states ──
  const [createWsOpen, setCreateWsOpen] = React.useState(false);
  const [createTaskOpen, setCreateTaskOpen] = React.useState(false);
  const [showTaskImport, setShowTaskImport] = React.useState(false);
  const [editWsOpen, setEditWsOpen] = React.useState(false);
  const [editWsName, setEditWsName] = React.useState("");
  const [shareWsOpen, setShareWsOpen] = React.useState(false);
  const [planUpgradeOpen, setPlanUpgradeOpen] = React.useState(false);
  const [planUpgradeReason, setPlanUpgradeReason] = React.useState<string | null>(null);

  // ── View / filter state ──
  const [modalTask, setModalTask] = React.useState<PortalTask | null>(null);
  const [query, setQuery] = React.useState("");
  const [view, setView] = React.useState<TaskViewMode>("grid");
  const [filtersOpen, setFiltersOpen] = React.useState(true);
  const [workspace, setWorkspace] = React.useState("all");
  const [status, setStatus] = React.useState(initialStatus);
  const [recurring, setRecurring] = React.useState("all");
  const [selectedTagIds, setSelectedTagIds] = React.useState<string[]>([]);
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
  const [duplicatingTaskId, setDuplicatingTaskId] = React.useState<string | null>(null);
  const [duplicateSuccess, setDuplicateSuccess] = React.useState(false);
  const [deletingTaskId, setDeletingTaskId] = React.useState<string | null>(null);
  const [deleteConfirmTask, setDeleteConfirmTask] = React.useState<PortalTask | null>(null);
  const [toast, setToast] = React.useState<{ type: "success" | "error"; text: string } | null>(null);


  const showToast = (next: { type: "success" | "error"; text: string }, ms = 3200) => {
    setToast(next);
    setTimeout(() => setToast(null), ms);
  };

  // Default due date to today when modal opens
  // React.useEffect(() => {
  //   if (createTaskOpen && !newTaskDueDate) {
  //     setNewTaskDueDate(new Date().toISOString().split("T")[0]);
  //   }
  // }, [createTaskOpen, newTaskDueDate]);

  // Reset task form when modal closes
  const resetTaskForm = React.useCallback(() => {
    setNewTaskTitle("");
    setNewTaskDescription("");
    setNewTaskAssigneeIds([]);
    setNewTaskDueDate("");
    setNewTaskChecklistTemplateId("");
    setNewTaskSubtaskTemplateId("");
  }, []);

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
      if (isPlanLimitError(error)) {
        // createWs.reset();
        showToast({ type: "error", text: "Worksheet limit reached. Please upgrade your plan." });
        // setPlanUpgradeReason(apiErrorMessage(error));
        // setPlanUpgradeOpen(true);
        // setCreateWsOpen(false);
        return;
      }
      setCreateWsError(apiErrorMessage(error));
    }
  }, [createWs, newWsClientName, newWsName]);

  const crmEntities = React.useMemo(
    () =>
      (crmEntitiesData?.rows ?? []) as Array<{
        id: string;
        entityName?: string;
        entityType?: string;
        contacts?: Array<{
          id: string;
          firstName?: string;
          lastName?: string;
          isPrimaryContact?: boolean;
        }>;
      }>,
    [crmEntitiesData?.rows],
  );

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
    for (const w of worksheets) {
      const prefix = w.name.split(" / ")[0]?.trim();
      if (prefix && !entityNames.has(prefix)) {
        const key = `ws-${prefix}`;
        if (!map.has(key)) {
          map.set(key, {
            key,
            name: prefix,
            entities: [{ id: key, entityName: prefix, entityType: undefined }],
          });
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

  const portalTasks = React.useMemo(
    () => (apiTasksForView.length ? apiTasksForView.map(mapApiTaskToPortal) : []),
    [apiTasksForView],
  );

  const worksheetOptions = React.useMemo(() => {
    const byName = new Map<string, string>();
    for (const w of worksheets) byName.set(w.name, w.name);
    for (const t of portalTasks) if (t.worksheet) byName.set(t.worksheet, t.worksheet);
    const sorted = Array.from(byName.keys()).sort((a, b) => a.localeCompare(b));
    return [
      { value: "all", label: "All worksheets" },
      ...sorted.map((n) => ({ value: n, label: n })),
    ];
  }, [portalTasks, worksheets]);

  // React.useEffect(() => {
  //   if (!newTaskWorksheetId && worksheets.length === 1) {
  //     setNewTaskWorksheetId(worksheets[0].id);
  //   }
  // }, [worksheets, newTaskWorksheetId]);

  React.useEffect(() => {
    if (initialWorksheetFilter?.trim()) setWorkspace(initialWorksheetFilter.trim());
  }, [initialWorksheetFilter]);

  React.useEffect(() => {
    if (initialSearchQuery?.trim()) setQuery(initialSearchQuery.trim());
  }, [initialSearchQuery]);

  React.useEffect(() => {
    if (!createWsOpen) setCreateWsError(null);
  }, [createWsOpen]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const rawExtra = window.localStorage.getItem(WORKSHEET_EXTRA_VIEWS_KEY);
      const rawActive = window.localStorage.getItem(WORKSHEET_ACTIVE_VIEW_KEY);
      if (rawExtra) {
        const parsed = JSON.parse(rawExtra) as Record<string, WorksheetExtraView[]>;
        if (parsed && typeof parsed === "object") setSheetExtraViewsByWorksheet(parsed);
      }
      if (rawActive) {
        const parsed = JSON.parse(rawActive) as Record<string, WorksheetView>;
        if (parsed && typeof parsed === "object") setSheetActiveViewByWorksheet(parsed);
      }
    } catch { }
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(WORKSHEET_EXTRA_VIEWS_KEY, JSON.stringify(sheetExtraViewsByWorksheet));
      window.localStorage.setItem(WORKSHEET_ACTIVE_VIEW_KEY, JSON.stringify(sheetActiveViewByWorksheet));
    } catch { }
  }, [sheetExtraViewsByWorksheet, sheetActiveViewByWorksheet]);

  React.useEffect(() => {
    if (["all", "completed", "in_progress", "pending", "review", "overdue"].includes(initialStatusFilter ?? ""))
      setStatus(initialStatusFilter ?? "all");
  }, [initialStatusFilter]);

  React.useEffect(() => {
    if (["all", "me", "unassigned"].includes(initialAssignedFilter ?? ""))
      setAssigned(initialAssignedFilter ?? "all");
  }, [initialAssignedFilter]);

  React.useEffect(() => {
    if (["all", "due_7d"].includes(initialScopeFilter ?? ""))
      setScope(initialScopeFilter ?? "all");
  }, [initialScopeFilter]);

  const filtered = React.useMemo(
    () => filterTasks(portalTasks, query, workspace, status, priority, scope, recurring, selectedTagIds),
    [portalTasks, query, workspace, status, priority, scope, recurring, selectedTagIds],
  );

  const kpisAll = React.useMemo(() => taskKpis(portalTasks), [portalTasks]);
  const kpisFiltered = React.useMemo(() => taskKpis(filtered), [filtered]);
  const apiTaskById = React.useMemo(() => {
    const m = new Map<string, ApiTaskRow>();
    for (const row of apiTasksForView) m.set(row.id, row);
    return m;
  }, [apiTasksForView]);
  const filteredTaskIds = React.useMemo(() => new Set(filtered.map((t) => t.id)), [filtered]);
  const analyticsRows = React.useMemo(
    () => apiTasksForView.filter((row) => filteredTaskIds.has(row.id)),
    [apiTasksForView, filteredTaskIds],
  );

  const periodFilteredRows = React.useMemo(() => {
    if (period === "All") return analyticsRows;
    const now = Date.now();
    const ms =
      period === "Daily" ? 7 * 86_400_000 :
        period === "Weekly" ? 8 * 7 * 86_400_000 :
          6 * 30 * 86_400_000;
    const cutoff = now - ms;
    return analyticsRows.filter((row) => new Date(row.createdAt).getTime() >= cutoff);
  }, [analyticsRows, period]);

  const kpisApiPeriod = React.useMemo(() => {
    const now = Date.now();
    return {
      completed: periodFilteredRows.filter((r) => r.status === "COMPLETED").length,
      inProgress: periodFilteredRows.filter((r) => r.status === "IN_PROGRESS").length,
      review: periodFilteredRows.filter((r) => r.status === "REVIEW").length,
      pending: periodFilteredRows.filter((r) => r.status === "TODO").length,
      overdue: periodFilteredRows.filter(
        (r) => r.status !== "COMPLETED" && !!r.dueDate && new Date(r.dueDate).getTime() < now,
      ).length,
    };
  }, [periodFilteredRows]);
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
    const candidate = workspace !== "all" ? workspace.trim() : initialWorksheetFilter?.trim();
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
        : activeWorksheetView === "gantt"
          ? "ganttchart"
          : activeWorksheetView === "calendar"
            ? "calendar"
            : activeWorksheetView === "team"
              ? "team"
              : "grid"
    : view;
  const toolbarActiveStandardView: TaskViewMode | null = resolvedTaskView;
  const toolbarExtraViews = isWorksheetScoped
    ? worksheetExtraViews
      .filter((v): v is "calendar" | "team" => v === "calendar" || v === "team")
      .map((id) => ({ id, label: EXTRA_VIEW_OPTIONS.find((x) => x.id === id)?.label ?? id }))
    : [];
  const toolbarActiveExtraViewId = null;
  const isCustomWorksheetView =
    resolvedTaskView === "calendar" ||
    resolvedTaskView === "team" ||
    resolvedTaskView === "ganttchart";

  React.useEffect(() => {
    if (!isWorksheetScoped) return;
    setSheetActiveViewByWorksheet((prev) => {
      if (prev[selectedWorksheetForLinks]) return prev;
      return { ...prev, [selectedWorksheetForLinks]: "overview" };
    });
  }, [isWorksheetScoped, selectedWorksheetForLinks]);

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
        <p className="text-sm text-muted-foreground">Loading workspace…</p>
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
    setSheetActiveViewByWorksheet((prev) => ({ ...prev, [selectedWorksheetForLinks]: viewId }));
  };

  const addWorksheetExtraView = (viewId: WorksheetExtraView) => {
    if (!isWorksheetScoped) return;
    setSheetExtraViewsByWorksheet((prev) => {
      const curr = prev[selectedWorksheetForLinks] ?? [];
      if (curr.includes(viewId)) return prev;
      return { ...prev, [selectedWorksheetForLinks]: [...curr, viewId] };
    });
    setWorksheetView(viewId);
  };

  const handleClearFilters = () => {
    setQuery("");
    setWorkspace("all");
    setStatus("all");
    setPriority("all");
    setAssigned("all");
    setScope("all");
    setStartDate(null);
    setDueDate(null);
    setRecurring("all");
    setSelectedTagIds([]);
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
          <Link href={tasksTabHref} className={sectionTabClass(false)}>Task</Link>
          <Link href={analyticsTabHref} className={sectionTabClass(false)}>Analytics</Link>
        </div>
        <p className="text-xs text-muted-foreground">
          Task and checklist templates are workspace-level presets. Pick the target worksheet in Automation Studio to
          apply actions to the right sheet.
        </p>
        <AutomationWorkbench preferredWorksheetName={selectedWorksheetForLinks || undefined} />
      </motion.div>
    );
  }

  return (
    <>
      <motion.div
        className="w-full space-y-4 p-4 md:p-5 lg:p-6"
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        {/* ── Header ── */}
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="text-2xl font-bold tracking-tight text-foreground dark:text-white">
            {panel === "analytics" ? "Task analytics" : "Task management"}
          </h1>

          {panel === "analytics" && (
            <div className="inline-flex flex-wrap rounded-xl border border-border/80 bg-muted/40 p-1 dark:border-white/10 dark:bg-white/5">
              {(["Daily", "Weekly", "Monthly", "All"] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setPeriod(opt)}
                  className={cn(
                    "rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/35",
                    period === opt
                      ? "bg-background text-foreground shadow-sm ring-1 ring-black/[0.04] dark:bg-neutral-800 dark:text-white dark:ring-white/10"
                      : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
                  )}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}

          {panel === "tasks" && showCreateForms && (
            <div className="flex flex-wrap items-center gap-2">
              {selectedWorksheetRow && (
                <>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => { setEditWsName(selectedWorksheetRow.name); setEditWsOpen(true); }}
                  >
                    Edit sheet name
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="rounded-xl"
                    onClick={() => setShareWsOpen(true)}
                    title="Share this worksheet with a client-portal user"
                  >
                    Share with client
                  </Button>
                </>
              )}
              <Button
                type="button"
                className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                disabled={wsLoading || worksheets.length === 0 || createTask.isPending}
                onClick={() => {
                  if (!newTaskWorksheetId && worksheets.length > 0)
                    setCreateTaskOpen(true);
                  // setNewTaskWorksheetId(worksheets[0].id);
                }}
              >
                Create task
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                disabled={createWs.isPending}
                onClick={() => setCreateWsOpen(true)}
              >
                Create worksheet
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setShowTaskImport(true)}
              >
                <Upload className="mr-1 size-3.5" />
                Import CSV
              </Button>
            </div>
          )}
        </div>

        {/* ── Section tabs ── */}
        <div className="flex flex-wrap items-center gap-2">
          <Link href={tasksTabHref} className={sectionTabClass(panel === "tasks")}>Task</Link>
          <Link href={analyticsTabHref} className={sectionTabClass(panel === "analytics")}>Analytics</Link>
        </div>

        {panel === "tasks" && !showCreateForms && (
          <p className="rounded-xl border border-border/60 bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
            Worksheet and task creation is limited to the workspace owner.
          </p>
        )}

        {/* ── Worksheet view switcher ── */}
        {/* {panel === "tasks" && isWorksheetScoped && (
          <div className="rounded-2xl border border-border/60 bg-card/70 p-3 dark:border-white/10 dark:bg-neutral-900/70">
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={worksheetViewTabClass(activeWorksheetView === "overview")} onClick={() => setWorksheetView("overview")}>Overview</button>
              <button type="button" className={worksheetViewTabClass(activeWorksheetView === "kanban")} onClick={() => setWorksheetView("kanban")}>Kanban</button>
              <button type="button" className={worksheetViewTabClass(activeWorksheetView === "gantt")} onClick={() => setWorksheetView("gantt")}>Gantt</button>
            </div>
          </div>
        )} */}

        {/* ══════════════════════════════════════════════════════
            CREATE WORKSHEET MODAL
        ══════════════════════════════════════════════════════ */}
        <CrmModalShell
          open={createWsOpen}
          onClose={() => { setCreateWsOpen(false); setCreateWsError(null); }}
          title="Create worksheet"
          subtitle="Add a worksheet, then create tasks under it."
          maxWidth="max-w-xl"
          footer={
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" className="rounded-xl" disabled={createWs.isPending} onClick={() => setCreateWsOpen(false)}>Cancel</Button>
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
              <SelectField value={newWsClientName} onChange={(e) => setNewWsClientName(e.target.value)}>
                {/* <option value="">— No client prefix —</option> */}
                <option value="">— All Clients / Workspaces —</option>
                {crmClientGroups.map((group) => (
                  <optgroup key={group.key} label={group.name}>
                    {group.entities.map((e) => (
                      <option key={e.id} value={e.entityName ?? ""}>
                        {e.entityType === "INDIVIDUAL" ? "👤" : e.entityType === "TRUST" ? "🛡️" : e.entityType ? "🏢" : "📄"}{" "}
                        {e.entityName}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </SelectField>
            </label>
            <label className="space-y-1.5">
              <p className="text-sm font-medium">Worksheet name</p>
              <Input className="mb-2" placeholder="e.g. Operations" value={newWsName} onChange={(e) => setNewWsName(e.target.value)} />
            </label>
            {createWsError
              ? <p className="text-sm text-destructive">{createWsError}</p>
              : createWs.isError
                ? <p className="text-sm text-destructive">{(createWs.error as Error | undefined)?.message ?? "Could not create worksheet."}</p>
                : null}
          </div>
        </CrmModalShell>

        {/* ══════════════════════════════════════════════════════
            SHARE WORKSHEET WITH CLIENT-PORTAL USER
        ══════════════════════════════════════════════════════ */}
        <WorksheetShareDialog
          open={shareWsOpen}
          onClose={() => setShareWsOpen(false)}
          worksheet={
            selectedWorksheetRow
              ? { id: selectedWorksheetRow.id, name: selectedWorksheetRow.name }
              : null
          }
        />

        {/* ══════════════════════════════════════════════════════
            EDIT WORKSHEET MODAL
        ══════════════════════════════════════════════════════ */}
        <CrmModalShell
          open={editWsOpen}
          onClose={() => setEditWsOpen(false)}
          title="Edit worksheet"
          subtitle="Rename this worksheet."
          maxWidth="max-w-xl"
          footer={
            <div className="flex items-center justify-end gap-2">
              <Button type="button" variant="outline" className="rounded-xl" onClick={() => setEditWsOpen(false)} disabled={updateWs.isPending}>Cancel</Button>
              <Button
                type="button"
                className="rounded-xl bg-[#6366F1] text-white hover:bg-[#5558E3]"
                disabled={!editWsName.trim() || updateWs.isPending || !selectedWorksheetRow}
                onClick={() => {
                  if (!selectedWorksheetRow) return;
                  void updateWs.mutateAsync({ id: selectedWorksheetRow.id, patch: { name: editWsName.trim() } }).then(() => setEditWsOpen(false));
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
              <Input value={editWsName} onChange={(e) => setEditWsName(e.target.value)} />
            </label>
            {updateWs.isError && (
              <p className="text-sm text-destructive">{(updateWs.error as Error | undefined)?.message ?? "Could not update worksheet."}</p>
            )}
          </div>
        </CrmModalShell>

        <CrmModalShell
          open={createTaskOpen}
          onClose={() => { setCreateTaskOpen(false); resetTaskForm(); }}
          title="Create task"
          subtitle="Add a task to your worksheet."
          maxWidth="max-w-xl"
          footer={
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                disabled={createTask.isPending}
                onClick={() => { setCreateTaskOpen(false); resetTaskForm(); }}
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
                      dueDate: newTaskDueDate || new Date().toISOString().split("T")[0],
                      ...(newTaskChecklistTemplateId.trim()
                        ? { checklistTemplateId: newTaskChecklistTemplateId.trim() }
                        : {}),
                      ...(newTaskSubtaskTemplateId.trim()
                        ? { subtaskTemplateId: newTaskSubtaskTemplateId.trim() }
                        : {}),
                    })
                    .then(() => {
                      resetTaskForm();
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

            {/* Title */}
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-foreground">Task title</p>
              <Input
                placeholder="e.g. Prepare Q3 roadmap"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                autoFocus
              />
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-foreground">
                Description <span className="font-normal text-muted-foreground">(optional)</span>
              </p>
              <textarea
                className="min-h-[80px] w-full rounded-lg border border-border/60 bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:border-[#6366F1] focus:outline-none dark:border-white/10 dark:bg-neutral-900"
                placeholder="Add details or context…"
                value={newTaskDescription}
                onChange={(e) => setNewTaskDescription(e.target.value)}
              />
            </div>

            {/* Due date + Worksheet (side by side) */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-foreground">Due date</p>
                <input
                  type="date"
                  value={newTaskDueDate}
                  onChange={(e) => setNewTaskDueDate(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border/60 bg-background px-3 text-sm text-foreground focus:border-[#6366F1] focus:outline-none dark:border-white/10 dark:bg-neutral-900"
                  disabled={createTask.isPending}
                />
                <p className="text-[11px] text-muted-foreground">Defaults to today if left blank.</p>
              </div>
              <div className="space-y-1.5">
                <p className="text-sm font-medium text-foreground">Worksheet</p>
                <select
                  className="h-10 w-full rounded-lg border border-border/60 bg-background px-3 text-sm text-foreground focus:border-[#6366F1] focus:outline-none dark:border-white/10 dark:bg-neutral-900"
                  value={newTaskWorksheetId || ""} // Ensure state is synced correctly
                  onChange={(e) => setNewTaskWorksheetId(e.target.value)}
                  disabled={wsLoading || worksheets.length === 0}
                >
                  {worksheets.length === 0 ? (
                    <option value="">Create a worksheet first</option>
                  ) : (
                    <>
                      <option value="" disabled hidden={newTaskWorksheetId !== ""}>
                        Select a worksheet...
                      </option>

                      {worksheets.map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </>
                  )}
                </select>
              </div>
            </div>

            {/* Assignee */}
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-foreground">
                Assign to <span className="font-normal text-muted-foreground">(optional)</span>
              </p>
              {teamLoading ? (
                <p className="text-xs text-muted-foreground">Loading team…</p>
              ) : teamMembers.filter((m) => m.isActive && canReceiveTaskAssignment(m)).length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No assignable staff yet — add from{" "}
                  <a className="font-medium text-[#6366F1] underline" href="/team">Team</a>.
                </p>
              ) : (
                <AssigneeDropdown
                  teamMembers={teamMembers.filter((m) => m.isActive && canReceiveTaskAssignment(m))}
                  selectedIds={newTaskAssigneeIds}
                  onChange={setNewTaskAssigneeIds}
                  disabled={createTask.isPending}
                  placeholder="Select team members"
                />
              )}
            </div>

            {/* Checklist template */}
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-foreground">
                Checklist template <span className="font-normal text-muted-foreground">(optional)</span>
              </p>
              <select
                className="h-10 w-full rounded-lg border border-border/60 bg-background px-3 text-sm text-foreground focus:border-[#6366F1] focus:outline-none dark:border-white/10 dark:bg-neutral-900"
                value={newTaskChecklistTemplateId}
                onChange={(e) => {
                  const templateId = e.target.value;
                  setNewTaskChecklistTemplateId(templateId);

                  // 1. Agar koi template select hua hai to use array se dhoondo
                  if (templateId) {
                    const selectedTemplate = checklistTemplates.find((t) => t.id === templateId);

                    if (selectedTemplate) {
                      // 2. Modal ki fields ko template ke data se auto-fill karo
                      setNewTaskTitle(selectedTemplate.title || selectedTemplate.name || "");
                      setNewTaskDescription(selectedTemplate.description || "");

                      // Assignees ki userIds nikal kar state me set karo
                      if (selectedTemplate.assignees && selectedTemplate.assignees.length > 0) {
                        const assigneeIds = selectedTemplate.assignees.map((a: any) => a.userId);
                        setNewTaskAssigneeIds(assigneeIds);
                      } else {
                        setNewTaskAssigneeIds([]);
                      }
                    }
                  }
                }}
              >
                <option value="">None</option>
                {checklistTemplates.map((t) => (
                  <option key={t.id} value={t.id}>{t.name}</option>
                ))}
              </select>
              <p className="text-[11px] text-muted-foreground">
                Manage templates under{" "}
                <a className="font-medium text-[#6366F1] underline" href="/settings?tab=tasks">
                  Settings → Tasks
                </a>.
              </p>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Manage templates under{" "}
              <a className="font-medium text-[#6366F1] underline" href="/settings?tab=tasks">
                Settings → Templates
              </a>.
            </p>

            {/* Error */}
            {createTask.isError && (
              <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive">
                {(createTask.error as Error | undefined)?.message ?? "Could not create task."}
              </p>
            )}

          </div>
        </CrmModalShell>

        {/* ── Stats strip ── */}
        {panel === "tasks" && statsOpen && (
          <TaskKpiStrip
            total={kpisAll.total}
            inProgress={kpisAll.inProgress}
            completed={kpisAll.completed}
            pending={kpisAll.pending}
            overdue={kpisAll.overdue}
          />
        )}

        {/* ── Analytics panel ── */}
        {panel === "analytics" && (
          <div className="mx-auto w-full max-w-[2000px] space-y-6">
            <TaskAnalyticsHighlights tasks={periodFilteredRows} />
            <div className="grid gap-6 xl:grid-cols-[1fr_300px] 2xl:grid-cols-[1fr_360px]">
              <SegmentedTaskPeriodChart period={period} tasks={periodFilteredRows} />
              <TaskStatusDistribution
                period={period}
                counts={{
                  completed: kpisApiPeriod.completed,
                  inProgress: kpisApiPeriod.inProgress,
                  review: kpisApiPeriod.review,
                  pending: kpisApiPeriod.pending,
                  overdue: kpisApiPeriod.overdue,
                }}
              />
            </div>
            <div className="grid gap-6 xl:grid-cols-2">
              <TaskWorksheetBreakdown tasks={periodFilteredRows} />
              <TaskPriorityDistribution tasks={periodFilteredRows} />
            </div>
            <TaskTeamBreakdown tasks={periodFilteredRows} />
          </div>
        )}

        {/* ── Task board ── */}
        {panel === "tasks" && (
          <>
            <TaskFiltersToolbar
              query={query}
              onQueryChange={setQuery}
              view={resolvedTaskView}
              onViewChange={(v) => {
                if (!isWorksheetScoped) { setView(v); return; }
                if (v === "kanban") { setWorksheetView("kanban"); return; }
                if (v === "list") { setWorksheetView("list"); return; }
                if (v === "calendar") { setWorksheetView("calendar"); return; }
                if (v === "team") { setWorksheetView("team"); return; }
                if (v === "ganttchart") { setWorksheetView("gantt"); return; }
                setWorksheetView("grid");
              }}
              activeStandardView={toolbarActiveStandardView}
              extraViewOptions={toolbarExtraViews}
              activeExtraViewId={toolbarActiveExtraViewId}
              onExtraViewSelect={(id) => {
                if (id === "calendar" || id === "team") setWorksheetView(id);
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
              recurring={recurring}
              onRecurring={setRecurring}
              onClearFilters={handleClearFilters}
              statsOpen={statsOpen}
              onToggleStats={() => setStatsOpen((v) => !v)}
              selectedTagIds={selectedTagIds}
              onSelectedTagIdsChange={setSelectedTagIds}
              viewDropdownOptions={
                isWorksheetScoped
                  ? EXTRA_VIEW_OPTIONS.map((opt) => ({
                    ...opt,
                    added: worksheetExtraViews.includes(opt.id),
                  }))
                  : undefined
              }
              // onAddView={isWorksheetScoped ? addWorksheetExtraView : undefined}
              onAddView={
                isWorksheetScoped
                  ? (id) => addWorksheetExtraView(id as WorksheetExtraView)
                  : undefined
              }
            />

            {/* <AnimatePresence mode="wait">
              {isWorksheetScoped && activeWorksheetView === "calendar" ? (
                <motion.div key="calendar" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  <TaskCalendarView items={filteredWorksheetItems} onOpenTask={setModalTask} />
                </motion.div>
              ) : isWorksheetScoped && activeWorksheetView === "team" ? (
                <motion.div key="team" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  <TaskTeamView items={filteredWorksheetItems} onOpenTask={setModalTask} />
                </motion.div>
              ) : isWorksheetScoped && activeWorksheetView === "gantt" ? (
                <motion.div key="gantt" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  <TaskGanttView items={filteredWorksheetItems} onOpenTask={setModalTask} />
                </motion.div>
              ) : resolvedTaskView === "grid" ? (
                <motion.div key="grid" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {filtered.map((task, i) => (
                    <TaskCard
                      key={task.id}
                      task={task}
                      index={i}
                      onView={setModalTask}
                      isDuplicating={duplicatingTaskId === task.id}
                      isDeleting={deletingTaskId === task.id}
                      onDuplicate={showCreateForms ? async (t) => {
                        setDuplicatingTaskId(t.id);
                        try { await duplicateTask.mutateAsync(t.id); setDuplicateSuccess(true); setTimeout(() => setDuplicateSuccess(false), 3000); }
                        catch { } finally { setDuplicatingTaskId(null); }
                      } : undefined}
                      onDelete={showCreateForms ? (t) => setDeleteConfirmTask(t) : undefined}
                    />
                  ))}
                </motion.div>
              ) : resolvedTaskView === "list" ? (
                <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  <TaskListView tasks={filtered} onOpenTask={setModalTask} />
                </motion.div>
              ) : (
                <motion.div key="kanban" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="space-y-2">
                  <p className="text-xs text-muted-foreground">Drag cards between columns to update status.</p>
                  <TaskKanbanView
                    tasks={filtered}
                    canMove
                    adjustDueDateOnStatusMove={role === "USER"}
                    onOpenTask={setModalTask}
                    duplicatingTaskId={duplicatingTaskId}
                    deletingTaskId={deletingTaskId}
                    onDuplicateTask={showCreateForms ? async (t) => {
                      setDuplicatingTaskId(t.id);
                      try { await duplicateTask.mutateAsync(t.id); setDuplicateSuccess(true); setTimeout(() => setDuplicateSuccess(false), 3000); }
                      catch { } finally { setDuplicatingTaskId(null); }
                    } : undefined}
                    onDeleteTask={showCreateForms ? (t) => setDeleteConfirmTask(t) : undefined}
                    updateTask={updateTask}
                  />
                </motion.div>
              )}
            </AnimatePresence> */}
            {/* Step 1: Check if data is loading */}
            <AnimatePresence mode="wait">
              {/* Step 1: Check if data is loading */}
              {isLoading ? (
                <motion.div
                  key="loader"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex h-[400px] w-full items-center justify-center"
                >
                  {/* Aap apna koi bhi Loader component yahan de sakte hain */}
                  <div className="flex flex-col items-center gap-2">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent"></div>
                    <p className="text-xs font-medium text-muted-foreground">Loading view...</p>
                  </div>
                </motion.div>
              ) : (
                /* Step 2: Render Views based on active view state */
                <>
                  {resolvedTaskView === "calendar" ? (
                    <motion.div key="calendar" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                      <TaskCalendarView items={filteredWorksheetItems} onOpenTask={setModalTask} />
                    </motion.div>
                  ) : resolvedTaskView === "team" ? (
                    <motion.div key="team" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                      <TaskTeamView items={filteredWorksheetItems} onOpenTask={setModalTask} />
                    </motion.div>
                  ) : resolvedTaskView === "grid" ? (
                    <motion.div key="grid" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {filtered.map((task, i) => (
                        <TaskCard
                          key={task.id}
                          task={task}
                          index={i}
                          onView={setModalTask}
                          isDuplicating={duplicatingTaskId === task.id}
                          isDeleting={deletingTaskId === task.id}
                          onDuplicate={showCreateForms ? async (t) => {
                            setDuplicatingTaskId(t.id);
                            try { await duplicateTask.mutateAsync(t.id); setDuplicateSuccess(true); setTimeout(() => setDuplicateSuccess(false), 3000); }
                            catch { } finally { setDuplicatingTaskId(null); }
                          } : undefined}
                          onDelete={showCreateForms ? (t) => setDeleteConfirmTask(t) : undefined}
                        />
                      ))}
                    </motion.div>
                  ) : resolvedTaskView === "list" ? (
                    <motion.div key="list" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                      <TaskListView tasks={filtered} onOpenTask={setModalTask} />
                    </motion.div>
                  ) : resolvedTaskView === "ganttchart" ? (
                    <motion.div key="timeline" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                      <TaskGanttChart tasks={filtered} onOpenTask={setModalTask} />
                    </motion.div>
                  ) : (
                    <motion.div key="kanban" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="space-y-2">
                      <p className="text-xs text-muted-foreground">
                        Board columns follow your configured task statuses.
                      </p>
                      <TaskKanbanView
                        tasks={filtered}
                        customStatuses={customStatuses}
                        canMove={role === "USER"}
                        adjustDueDateOnStatusMove={role === "USER"}
                        onOpenTask={setModalTask}
                        duplicatingTaskId={duplicatingTaskId}
                        deletingTaskId={deletingTaskId}
                        onDuplicateTask={showCreateForms ? async (t) => {
                          setDuplicatingTaskId(t.id);
                          try { await duplicateTask.mutateAsync(t.id); setDuplicateSuccess(true); setTimeout(() => setDuplicateSuccess(false), 3000); }
                          catch { } finally { setDuplicatingTaskId(null); }
                        } : undefined}
                        onDeleteTask={showCreateForms ? (t) => setDeleteConfirmTask(t) : undefined}
                        updateTask={updateTask}
                        transitionTaskStatus={transitionTaskStatus}
                      />
                    </motion.div>
                  )}
                </>
              )}
            </AnimatePresence>

            {duplicateTask.isError && (
              <p className="text-sm text-destructive">{(duplicateTask.error as Error | undefined)?.message ?? "Could not duplicate task."}</p>
            )}

            {filtered.length === 0 && !isCustomWorksheetView && (
              <div className="rounded-2xl border border-dashed border-border/70 py-16 text-center text-sm text-muted-foreground">
                {portalTasks.length === 0
                  ? showCreateForms ? "No tasks yet. Create a worksheet above, then add a task." : "No tasks in your worksheet yet."
                  : "No tasks match your filters."}
              </div>
            )}

            <p className="text-center text-[11px] text-muted-foreground">
              Showing {filtered.length} of {portalTasks.length} loaded
              {tasksTotal > portalTasks.length ? ` (${tasksTotal} total` : ""}
              {tasksHasMore ? "; filter by worksheet or use search for more" : ""}
              {tasksTotal > portalTasks.length ? ")" : ""}
            </p>

            <TaskDetailModal task={modalTask} open={modalTask !== null} onClose={() => setModalTask(null)} role={role} teamMembers={teamMembers} />
            <PlanUpgradeModal open={planUpgradeOpen} onClose={() => { setPlanUpgradeOpen(false); setPlanUpgradeReason(null); }} reason={planUpgradeReason} />
            <AlertDialog open={duplicateSuccess} onOpenChange={(v) => !v && setDuplicateSuccess(false)} title="Task Duplicated" description="The task has been successfully duplicated." />
            <ConfirmDialog
              open={!!deleteConfirmTask}
              onOpenChange={(v) => !v && setDeleteConfirmTask(null)}
              title="Delete Task"
              description={`Are you sure you want to delete "${deleteConfirmTask?.title}"? This action cannot be undone.`}
              confirmLabel="Delete"
              variant="danger"
              loading={deletingTaskId !== null}
              onConfirm={async () => {
                if (!deleteConfirmTask) return;
                setDeletingTaskId(deleteConfirmTask.id);
                try {
                  await deleteTask.mutateAsync(deleteConfirmTask.id);
                  setDeleteConfirmTask(null);
                  setToast({ type: "success", text: "Task deleted successfully." });
                  setTimeout(() => setToast(null), 3000);
                }
                catch { } finally { setDeletingTaskId(null); }
              }}
            />
          </>
        )}
      </motion.div>

      {showTaskImport && (
        <CsvImportModal
          open={showTaskImport}
          resourceType="tasks"
          onClose={() => setShowTaskImport(false)}
          onSuccess={() => setShowTaskImport(false)}
        />
      )}

      {toast ? (
        <div
          className={`fixed bottom-4 right-4 z-[250] rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${toast.type === "success"
            ? "border-emerald-500/30 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300"
            : "border-red-500/30 bg-red-50 text-red-700 dark:bg-red-950/80 dark:text-red-300"
            }`}
        >
          {toast.text}
        </div>
      ) : null}
    </>
  );
}
