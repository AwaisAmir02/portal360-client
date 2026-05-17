"use client";

import * as React from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Users } from "lucide-react";

import { cn } from "@/lib/utils";
import type { PortalTask } from "@/components/tasks/task-types";

export type TaskWorksheetViewItem = {
  task: PortalTask;
  dueDate: Date | null;
  startDate: Date | null;
  assignees: string[];
};

const DAY = 24 * 60 * 60 * 1000;

function dayKey(d: Date) {
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, "0");
  const day = `${d.getDate()}`.padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function fmtDayNum(d: Date) {
  return d.getDate();
}

function fmtMonthLabel(d: Date) {
  return d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

function fmtDate(d: Date) {
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function statusTone(status: PortalTask["status"]) {
  if (status === "completed") return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  if (status === "in_progress") return "bg-blue-500/15 text-blue-700 dark:text-blue-300";
  if (status === "review") return "bg-violet-500/15 text-violet-700 dark:text-violet-300";
  if (status === "overdue") return "bg-red-500/15 text-red-700 dark:text-red-300";
  return "bg-amber-500/15 text-amber-800 dark:text-amber-300";
}

export function TaskCalendarView({
  items,
  onOpenTask,
}: {
  items: TaskWorksheetViewItem[];
  onOpenTask: (task: PortalTask) => void;
}) {
  const [month, setMonth] = React.useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  const byDay = React.useMemo(() => {
    const m = new Map<string, TaskWorksheetViewItem[]>();
    for (const item of items) {
      if (!item.dueDate) continue;
      const k = dayKey(item.dueDate);
      const list = m.get(k) ?? [];
      list.push(item);
      m.set(k, list);
    }
    return m;
  }, [items]);

  const monthStart = React.useMemo(
    () => new Date(month.getFullYear(), month.getMonth(), 1),
    [month],
  );
  const monthEnd = React.useMemo(
    () => new Date(month.getFullYear(), month.getMonth() + 1, 0),
    [month],
  );

  const firstCell = React.useMemo(() => {
    const d = new Date(monthStart);
    d.setDate(monthStart.getDate() - monthStart.getDay());
    return d;
  }, [monthStart]);

  const cells = React.useMemo(() => {
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(firstCell);
      d.setDate(firstCell.getDate() + i);
      return d;
    });
  }, [firstCell]);

  const unscheduled = React.useMemo(
    () => items.filter((x) => !x.dueDate),
    [items],
  );

  return (

    <div className="overflow-hidden rounded-[24px] border border-neutral-200/60 bg-white shadow-[0_20px_50px_rgba(0,0,0,0.05)] dark:border-neutral-800 dark:bg-neutral-950">
      {/* Header Section */}
      <div className="flex items-center justify-between border-b border-neutral-100 p-5 dark:border-neutral-800">
        <div className="flex items-center gap-4">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-500/10 dark:text-indigo-400">
            <CalendarDays className="size-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold tracking-tight text-neutral-900 dark:text-neutral-50">Calendar</h2>
            <p className="text-xs font-medium text-neutral-400">Manage your daily workflow</p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1 rounded-xl border border-neutral-200/60 bg-neutral-50/50 p-1 dark:border-neutral-800 dark:bg-neutral-900">
          <button onClick={() => setMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))} className="p-2 hover:bg-white hover:shadow-sm rounded-lg transition-all dark:hover:bg-neutral-800"><ChevronLeft className="size-4" /></button>
          <span className="px-4 text-sm font-bold min-w-[120px] text-center">{fmtMonthLabel(month)}</span>
          <button onClick={() => setMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))} className="p-2 hover:bg-white hover:shadow-sm rounded-lg transition-all dark:hover:bg-neutral-800"><ChevronRight className="size-4" /></button>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="p-4">
        {/* Weekdays Header */}
        <div className="mb-2 grid grid-cols-7 border-b border-neutral-50 pb-2 dark:border-neutral-900">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d} className="text-center text-[10px] font-bold uppercase tracking-widest text-neutral-400">{d}</div>
          ))}
        </div>

        {/* The Cells */}
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-xl border border-neutral-100 bg-neutral-100 dark:border-neutral-800 dark:bg-neutral-800">
          {cells.map((d) => {
            const inMonth = d >= monthStart && d <= monthEnd;
            const list = byDay.get(dayKey(d)) ?? [];
            const isToday = dayKey(d) === dayKey(new Date());

            return (
              <div
                key={dayKey(d)}
                className={cn(
                  "group relative min-h-[120px] bg-white p-2 transition-all duration-300 hover:z-10 hover:shadow-[0_0_20px_rgba(0,0,0,0.05)] dark:bg-neutral-900",
                  !inMonth && "bg-neutral-50/50 text-neutral-300 dark:bg-neutral-950/50 dark:text-neutral-600",
                  isToday && "bg-indigo-50/30 dark:bg-indigo-500/5"
                )}
              >
                {/* Date Number */}
                <div className="flex items-center justify-between mb-2">
                  <span className={cn(
                    "flex size-7 items-center justify-center text-xs font-bold transition-all",
                    isToday ? "rounded-full bg-indigo-600 text-white shadow-lg shadow-indigo-200" : "text-neutral-700 dark:text-neutral-300"
                  )}>
                    {fmtDayNum(d)}
                  </span>
                  {list.length > 0 && <div className="size-1.5 rounded-full bg-indigo-400 animate-pulse" />}
                </div>

                {/* Tasks Space */}
                <div className="space-y-1">
                  {list.slice(0, 2).map((item) => (
                    <div
                      key={item.task.id}
                      className="flex items-center gap-1.5 rounded-md border border-neutral-100 bg-white px-2 py-1 text-[10px] font-semibold shadow-sm transition hover:border-indigo-200 dark:border-neutral-800 dark:bg-neutral-800"
                    >
                      <div className="h-2.5 w-0.5 rounded-full bg-indigo-500" />
                      <span className="truncate text-neutral-600 dark:text-neutral-300">{item.task.title}</span>
                    </div>
                  ))}
                  {list.length > 2 && (
                    <div className="pl-1 text-[9px] font-bold text-neutral-400">+{list.length - 2} more tasks</div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function TaskTeamView({
  items,
  onOpenTask,
}: {
  items: TaskWorksheetViewItem[];
  onOpenTask: (task: PortalTask) => void;
}) {
  const groups = React.useMemo(() => {
    const m = new Map<string, TaskWorksheetViewItem[]>();
    for (const item of items) {
      const owner = item.assignees[0] ?? "Unassigned";
      const list = m.get(owner) ?? [];
      list.push(item);
      m.set(owner, list);
    }
    return Array.from(m.entries()).sort((a, b) => b[1].length - a[1].length);
  }, [items]);

  return (
    <div className="space-y-4 rounded-2xl border border-border/60 bg-card/70 p-4 dark:border-white/10 dark:bg-neutral-900/60">
      <div className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
        <Users className="size-4 text-[#6366F1]" />
        Team view
      </div>

      {groups.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/60 py-10 text-center text-sm text-muted-foreground">
          No tasks in this worksheet.
        </div>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
          {groups.map(([owner, ownerTasks]) => (
            <div key={owner} className="rounded-xl border border-border/60 bg-background/70 p-3 dark:border-white/10 dark:bg-neutral-950/30">
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-semibold text-foreground">{owner}</p>
                <span className="rounded-full bg-[#6366F1]/10 px-2 py-0.5 text-xs font-semibold text-[#6366F1]">
                  {ownerTasks.length}
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {ownerTasks.slice(0, 6).map((item) => (
                  <button
                    key={item.task.id}
                    type="button"
                    onClick={() => onOpenTask(item.task)}
                    className="flex w-full items-center justify-between gap-2 rounded-lg border border-border/60 px-2.5 py-2 text-left hover:bg-muted/50"
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-xs font-semibold">{item.task.code}</span>
                      <span className="block truncate text-xs text-muted-foreground">{item.task.title}</span>
                    </span>
                    <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold", statusTone(item.task.status))}>
                      {item.task.status.replace("_", " ")}
                    </span>
                  </button>
                ))}
                {ownerTasks.length > 6 ? (
                  <p className="text-[11px] text-muted-foreground">+{ownerTasks.length - 6} more tasks</p>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function TaskGanttView({
  items,
  onOpenTask,
}: {
  items: TaskWorksheetViewItem[];
  onOpenTask: (task: PortalTask) => void;
}) {
  const rows = React.useMemo(() => {
    return items
      .filter((item) => Boolean(item.dueDate))
      .map((item) => {
        const end = item.dueDate as Date;
        const start = item.startDate ?? new Date(end.getTime() - 2 * DAY);
        return { ...item, start, end };
      })
      .sort((a, b) => a.start.getTime() - b.start.getTime());
  }, [items]);

  const range = React.useMemo(() => {
    if (!rows.length) {
      const now = new Date();
      const s = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const e = new Date(s.getTime() + 7 * DAY);
      return { start: s, end: e, span: 7 * DAY };
    }
    const start = new Date(Math.min(...rows.map((r) => r.start.getTime())));
    const end = new Date(Math.max(...rows.map((r) => r.end.getTime())));
    const span = Math.max(DAY, end.getTime() - start.getTime());
    return { start, end, span };
  }, [rows]);

  const unscheduled = React.useMemo(() => items.filter((x) => !x.dueDate), [items]);

  return (
    <div className="space-y-4 rounded-2xl border border-border/60 bg-card/70 p-4 dark:border-white/10 dark:bg-neutral-900/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-foreground">Gantt view</p>
        <p className="text-xs text-muted-foreground">
          Range {fmtDate(range.start)} - {fmtDate(range.end)}
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/60 py-10 text-center text-sm text-muted-foreground">
          No scheduled tasks with due date.
        </div>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => {
            const left = ((row.start.getTime() - range.start.getTime()) / range.span) * 100;
            const width = Math.max(6, ((row.end.getTime() - row.start.getTime()) / range.span) * 100);
            return (
              <div
                key={row.task.id}
                className="grid items-center gap-2 rounded-lg border border-border/50 bg-background/60 p-2 md:grid-cols-[280px_1fr]"
              >
                <button type="button" onClick={() => onOpenTask(row.task)} className="min-w-0 text-left">
                  <p className="truncate text-xs font-semibold text-foreground">{row.task.code} · {row.task.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {fmtDate(row.start)} - {fmtDate(row.end)}
                  </p>
                </button>
                <div className="relative h-8 rounded-md bg-muted/60">
                  <div
                    className={cn(
                      "absolute inset-y-1 rounded-md",
                      row.task.status === "completed" && "bg-emerald-500/70",
                      row.task.status === "in_progress" && "bg-blue-500/70",
                      row.task.status === "review" && "bg-violet-500/70",
                      row.task.status === "pending" && "bg-amber-500/70",
                      row.task.status === "overdue" && "bg-red-500/70",
                    )}
                    style={{ left: `${left}%`, width: `${width}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {unscheduled.length > 0 ? (
        <div className="rounded-xl border border-dashed border-border/60 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Unscheduled tasks</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {unscheduled.slice(0, 10).map((item) => (
              <button
                key={item.task.id}
                type="button"
                onClick={() => onOpenTask(item.task)}
                className="rounded-full border border-border/60 px-2.5 py-1 text-xs hover:bg-muted"
              >
                {item.task.code}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
