"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Loader2 } from "lucide-react";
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
import type { DashboardPeriod } from "@/lib/dashboard-chart-data";
import {
  useTasksListQuery,
  useUpdateTaskMutation,
  type ApiTaskRow,
} from "@/hooks/use-tasks-list";
import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import { useCreateWorksheetMutation } from "@/hooks/use-create-worksheet";
import { useCreateTaskMutation } from "@/hooks/use-create-task";
import { useDuplicateTaskMutation } from "@/hooks/use-duplicate-task";
import { useChecklistTemplatesQuery } from "@/hooks/use-checklist-templates";
import { useTaskTemplatesQuery } from "@/hooks/use-task-templates";
import { useTeamMembersQuery, type TeamMemberRow } from "@/hooks/use-team-members";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useCrmV2Entities } from "@/hooks/crm-v2/use-crm-v2";
import { mapApiTaskToPortal } from "@/lib/map-api-task";
import { canReceiveTaskAssignment } from "@/lib/task-assignees";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";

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
    return true;
  });
}

export type TaskManagementViewProps = {
  /** When opening `/tasks?worksheet=Name`, pre-select that worksheet filter. */
  initialWorksheetFilter?: string;
  /** When opening `/tasks?q=...`, pre-fill search. */
  initialSearchQuery?: string;
};

export function TaskManagementView({
  initialWorksheetFilter,
  initialSearchQuery,
}: TaskManagementViewProps = {}) {
  const { data: session, isPending: sessionPending } = usePortalSession();
  const { role, userId } = React.useMemo(() => derivePortalLabels(session), [session]);
  /** CLIENT users cannot create; everyone else sees forms — API enforces USER-only for POST. */
  const showCreateForms = role !== "CLIENT";

  const [assigned, setAssigned] = React.useState("all");
  const tasksListFilters = React.useMemo(() => {
    if (assigned === "me" && userId) return { assignedToUserId: userId };
    return undefined;
  }, [assigned, userId]);
  const { data: apiTasks, isLoading, isError, refetch } = useTasksListQuery(tasksListFilters);
  const { data: worksheets = [], isLoading: wsLoading } = useWorksheetsListQuery();
  const { data: crmEntitiesData } = useCrmV2Entities();
  const createWs = useCreateWorksheetMutation();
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

  const [modalTask, setModalTask] = React.useState<PortalTask | null>(null);
  const [query, setQuery] = React.useState("");
  const [view, setView] = React.useState<TaskViewMode>("grid");
  const [filtersOpen, setFiltersOpen] = React.useState(true);
  const [workspace, setWorkspace] = React.useState("all");
  const [status, setStatus] = React.useState("all");
  const [priority, setPriority] = React.useState("all");
  const [scope, setScope] = React.useState("all");
  const [period, setPeriod] = React.useState<DashboardPeriod>("Weekly");
  const crmEntities = (crmEntitiesData?.rows ?? []) as Array<{ entityName?: string }>;
  const crmClientOptions = React.useMemo(
    () => {
      const fromEntities = crmEntities
        .map((e) => e.entityName?.trim())
        .filter((v): v is string => Boolean(v));
      const fromWorksheets = worksheets
        .map((w) => w.name.split(" / ")[0]?.trim())
        .filter((v): v is string => Boolean(v) && v.length > 0);
      return Array.from(new Set([...fromEntities, ...fromWorksheets])).sort((a, b) =>
        a.localeCompare(b),
      );
    },
    [crmEntities, worksheets],
  );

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

  const filtered = React.useMemo(
    () => filterTasks(portalTasks, query, workspace, status, priority),
    [portalTasks, query, workspace, status, priority],
  );

  const kpis = React.useMemo(() => taskKpis(filtered), [filtered]);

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

  return (
    <motion.div
      className="mx-auto max-w-[1400px] space-y-5 p-4 md:p-6 lg:p-8"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#6366F1]">
            Worksheet
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground dark:text-white">
            Task management
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {portalTasks.length === 0
              ? "No tasks yet — add a worksheet, then create tasks."
              : `${portalTasks.length} task${portalTasks.length === 1 ? "" : "s"} loaded from your account.`}
          </p>
        </div>
      </div>

      {showCreateForms ? (
        <div
          id="task-worksheet-actions"
          className="scroll-mt-24 rounded-2xl border border-border/60 bg-card/70 p-4 backdrop-blur-sm md:p-5 dark:border-white/10 dark:bg-neutral-900/70"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#6366F1]">
                Worksheet & tasks
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                Create a worksheet first, then add Jira-style tasks under it.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <Button
                type="button"
                className="bg-[#6366F1] text-white"
                disabled={createWs.isPending}
                onClick={() => setCreateWsOpen(true)}
              >
                Create worksheet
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
            </div>
          </div>
        </div>
      ) : (
        <p className="rounded-xl border border-border/60 bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
          Worksheet and task creation is limited to the workspace owner. You can view and update your assigned
          tasks.
        </p>
      )}

      <CrmModalShell
        open={createWsOpen}
        onClose={() => {
          setCreateWsOpen(false);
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
              onClick={() => {
                const n = newWsName.trim();
                if (n.length < 2) return;
                const finalName = newWsClientName.trim()
                  ? `${newWsClientName.trim()} / ${n}`
                  : n;
                void createWs.mutateAsync({ name: finalName }).then(() => {
                  setNewWsName("");
                  setNewWsClientName("");
                  setCreateWsOpen(false);
                });
              }}
            >
              {createWs.isPending ? "Creating…" : "Create"}
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <label className="space-y-1.5">
            <p className="text-sm font-medium">Client (optional)</p>
            <SelectField
              value={newWsClientName}
              onChange={(e) => setNewWsClientName(e.target.value)}
            >
              <option value="">No client prefix</option>
              {crmClientOptions.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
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
          {createWs.isError ? (
            <p className="text-sm text-destructive">
              {(createWs.error as Error | undefined)?.message ?? "Could not create worksheet."}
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

      <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          <TaskKpiStrip
            total={kpis.total}
            inProgress={kpis.inProgress}
            review={kpis.review}
            completed={kpis.completed}
            pending={kpis.pending}
            overdue={kpis.overdue}
          />
          <SegmentedTaskPeriodChart period={period} onPeriodChange={setPeriod} />
        </div>
        <TaskStatusDistribution
          counts={{
            completed: kpis.completed,
            inProgress: kpis.inProgress,
            review: kpis.review,
            pending: kpis.pending,
            overdue: kpis.overdue,
          }}
        />
      </div>

      <TaskFiltersToolbar
        query={query}
        onQueryChange={setQuery}
        view={view}
        onViewChange={setView}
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
      />

      <AnimatePresence mode="wait">
        {view === "grid" ? (
          <motion.div
            key="grid"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
          >
            {filtered.map((task, i) => (
              <TaskCard
                key={task.id}
                task={task}
                index={i}
                onView={setModalTask}
              />
            ))}
          </motion.div>
        ) : view === "list" ? (
          <motion.div
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <TaskListView tasks={filtered} />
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
            {duplicateTask.isError ? (
              <p className="text-sm text-destructive">
                {(duplicateTask.error as Error | undefined)?.message ?? "Could not duplicate task."}
              </p>
            ) : null}
            <TaskKanbanView
              tasks={filtered}
              canMove
              onOpenTask={setModalTask}
              onDuplicateTask={
                showCreateForms
                  ? (t) => {
                      void duplicateTask.mutateAsync(t.id);
                    }
                  : undefined
              }
              updateTask={updateTask}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {filtered.length === 0 ? (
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
    </motion.div>
  );
}
