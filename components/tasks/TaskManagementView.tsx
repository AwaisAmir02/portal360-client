"use client";

import * as React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { MOCK_TASKS, taskKpis } from "@/components/tasks/task-mock-data";
import type { PortalTask } from "@/components/tasks/task-types";
import { TaskCard } from "@/components/tasks/TaskCard";
import { TaskFiltersToolbar, type TaskViewMode } from "@/components/tasks/TaskFiltersToolbar";
import { TaskKpiStrip } from "@/components/tasks/TaskKpiStrip";
import { TaskListView } from "@/components/tasks/TaskListView";
import { TaskDetailModal } from "@/components/tasks/TaskDetailModal";
import { TaskStatusDistribution } from "@/components/tasks/TaskStatusDistribution";
import { SegmentedTaskPeriodChart } from "@/components/tasks/TaskPeriodChart";
import type { DashboardPeriod } from "@/lib/dashboard-chart-data";

function filterTasks(
  tasks: PortalTask[],
  q: string,
  workspace: string,
  status: string,
  priority: string
): PortalTask[] {
  const qq = q.trim().toLowerCase();
  return tasks.filter((t) => {
    if (qq && !t.title.toLowerCase().includes(qq) && !t.code.toLowerCase().includes(qq)) return false;
    if (workspace !== "all") {
      const w = t.worksheet.toLowerCase();
      if (workspace === "qa" && !w.includes("qa")) return false;
      if (workspace === "entity1" && !w.includes("entity")) return false;
      if (workspace === "ops" && !w.includes("operations")) return false;
    }
    if (status !== "all" && t.status !== status) return false;
    if (priority !== "all" && t.priority !== priority) return false;
    return true;
  });
}

export function TaskManagementView() {
  const [modalTask, setModalTask] = React.useState<PortalTask | null>(null);
  const [query, setQuery] = React.useState("");
  const [view, setView] = React.useState<TaskViewMode>("grid");
  const [filtersOpen, setFiltersOpen] = React.useState(true);
  const [workspace, setWorkspace] = React.useState("all");
  const [status, setStatus] = React.useState("all");
  const [priority, setPriority] = React.useState("all");
  const [assigned, setAssigned] = React.useState("all");
  const [scope, setScope] = React.useState("all");
  const [period, setPeriod] = React.useState<DashboardPeriod>("Weekly");

  const filtered = React.useMemo(
    () => filterTasks(MOCK_TASKS, query, workspace, status, priority),
    [query, workspace, status, priority]
  );

  const kpis = React.useMemo(() => taskKpis(filtered), [filtered]);

  return (
    <motion.div
      className="mx-auto max-w-[1400px] space-y-5 p-4 md:p-6 lg:p-8"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#6366F1]">Workspace</p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground dark:text-white">Task management</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Grid & list views, filters, and live-style charts — swap mock data for your API when ready.
          </p>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1fr_280px]">
        <div className="space-y-4">
          <TaskKpiStrip
            total={kpis.total}
            inProgress={kpis.inProgress}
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
              <TaskCard key={task.id} task={task} index={i} onView={setModalTask} />
            ))}
          </motion.div>
        ) : (
          <motion.div
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <TaskListView tasks={filtered} />
          </motion.div>
        )}
      </AnimatePresence>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/70 py-16 text-center text-sm text-muted-foreground">
          No tasks match your filters.
        </div>
      ) : null}

      <p className="text-center text-[11px] text-muted-foreground">
        Showing {filtered.length} of {MOCK_TASKS.length} tasks (demo data)
      </p>

      <TaskDetailModal task={modalTask} open={modalTask !== null} onClose={() => setModalTask(null)} />
    </motion.div>
  );
}
