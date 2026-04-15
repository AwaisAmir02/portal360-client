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
    <div className="space-y-4 rounded-2xl border border-border/60 bg-card/70 p-4 dark:border-white/10 dark:bg-neutral-900/60">
      <div className="flex items-center justify-between">
        <div className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
          <CalendarDays className="size-4 text-[#6366F1]" />
          Calendar view
        </div>
        <div className="inline-flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))}
            className="inline-flex size-8 items-center justify-center rounded-lg border border-border/60 hover:bg-muted"
            aria-label="Previous month"
          >
            <ChevronLeft className="size-4" />
          </button>
          <p className="min-w-32 text-center text-sm font-medium">{fmtMonthLabel(month)}</p>
          <button
            type="button"
            onClick={() => setMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))}
            className="inline-flex size-8 items-center justify-center rounded-lg border border-border/60 hover:bg-muted"
            aria-label="Next month"
          >
            <ChevronRight className="size-4" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
        {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
          <div key={d} className="px-2">
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-7">
        {cells.map((d) => {
          const inMonth = d >= monthStart && d <= monthEnd;
          const list = byDay.get(dayKey(d)) ?? [];
          return (
            <div
              key={dayKey(d)}
              className={cn(
                "min-h-[132px] rounded-xl border border-border/60 bg-background/80 p-2 dark:border-white/10 dark:bg-neutral-950/30",
                !inMonth && "opacity-45",
              )}
            >
              <p className="text-xs font-semibold text-muted-foreground">{fmtDayNum(d)}</p>
              <div className="mt-2 space-y-1.5">
                {list.slice(0, 3).map((item) => (
                  <button
                    type="button"
                    key={item.task.id}
                    onClick={() => onOpenTask(item.task)}
                    className={cn(
                      "block w-full truncate rounded-md px-2 py-1 text-left text-[11px] font-medium",
                      statusTone(item.task.status),
                    )}
                    title={item.task.title}
                  >
                    {item.task.title}
                  </button>
                ))}
                {list.length > 3 ? (
                  <p className="px-1 text-[10px] text-muted-foreground">+{list.length - 3} more</p>
                ) : null}
              </div>
            </div>
          );
        })}
      </div>

      {unscheduled.length > 0 ? (
        <div className="rounded-xl border border-dashed border-border/60 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">No due date</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {unscheduled.slice(0, 8).map((item) => (
              <button
                type="button"
                key={item.task.id}
                onClick={() => onOpenTask(item.task)}
                className="rounded-full border border-border/70 px-2.5 py-1 text-xs hover:bg-muted"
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
