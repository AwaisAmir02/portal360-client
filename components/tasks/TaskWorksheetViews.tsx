"use client";

import * as React from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Users } from "lucide-react";
import { motion } from "framer-motion";

import { cn } from "@/lib/utils";
import type { PortalTask } from "@/components/tasks/task-types";
import { TaskCard } from "@/components/tasks/TaskCard";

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

function statusToneBg(status: string) {
  const s = status?.toLowerCase();
  if (s === "completed") return "bg-emerald-50/70 border-emerald-250 text-emerald-800 hover:bg-emerald-50 dark:bg-emerald-500/10 dark:border-emerald-500/20 dark:text-emerald-300";
  if (s === "in_progress") return "bg-blue-50/70 border-blue-250 text-blue-800 hover:bg-blue-50 dark:bg-blue-500/10 dark:border-blue-500/20 dark:text-blue-300";
  if (s === "review") return "bg-violet-50/70 border-violet-250 text-violet-800 hover:bg-violet-50 dark:bg-violet-500/10 dark:border-violet-500/20 dark:text-violet-300";
  if (s === "overdue") return "bg-rose-50/70 border-rose-250 text-rose-800 hover:bg-rose-50 dark:bg-rose-500/10 dark:border-rose-500/20 dark:text-rose-300";
  return "bg-amber-50/70 border-amber-250 text-amber-800 hover:bg-amber-50 dark:bg-amber-500/10 dark:border-amber-500/20 dark:text-amber-300";
}

function statusToneBar(status: string) {
  const s = status?.toLowerCase();
  if (s === "completed") return "bg-emerald-550";
  if (s === "in_progress") return "bg-blue-550";
  if (s === "review") return "bg-violet-550";
  if (s === "overdue") return "bg-rose-550";
  return "bg-amber-550";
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

  const nextMonth = () => setMonth(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  const prevMonth = () => setMonth(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  const todayMonth = () => {
    const d = new Date();
    setMonth(new Date(d.getFullYear(), d.getMonth(), 1));
  };

  return (
    <div className="overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-sm dark:border-white/10 dark:bg-neutral-950 transition-all">
      {/* Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-slate-100 p-4.5 dark:border-white/5 gap-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-indigo-50 text-[#6366F1] dark:bg-indigo-500/10 dark:text-indigo-400 shadow-sm border border-indigo-100/50 dark:border-indigo-500/10">
            <CalendarDays className="size-4.5" />
          </div>
          <div>
            <h2 className="text-[15px] font-black tracking-tight text-slate-800 dark:text-slate-100">Calendar view</h2>
            <p className="text-[11.5px] font-bold text-slate-400">Manage daily deliverables</p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-1.5">
          <button 
            onClick={todayMonth}
            className="px-3 h-8.5 text-xs font-bold text-slate-600 hover:text-[#6366F1] hover:bg-slate-50 border border-slate-200/80 rounded-xl transition-all dark:text-slate-300 dark:border-white/10 dark:hover:bg-neutral-900/50 dark:hover:text-indigo-400 mr-1"
          >
            Today
          </button>
          <div className="flex items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-50/50 p-0.5 dark:border-white/10 dark:bg-neutral-900/50">
            <button onClick={prevMonth} className="p-1 hover:bg-white hover:shadow-sm rounded-lg transition-all dark:hover:bg-neutral-800"><ChevronLeft className="size-4" /></button>
            <span className="px-3 text-[12px] font-black min-w-[130px] text-center text-slate-700 dark:text-slate-200">{fmtMonthLabel(month)}</span>
            <button onClick={nextMonth} className="p-1 hover:bg-white hover:shadow-sm rounded-lg transition-all dark:hover:bg-neutral-800"><ChevronRight className="size-4" /></button>
          </div>
        </div>
      </div>

      {/* Calendar Grid */}
      <div className="p-4 bg-slate-50/30 dark:bg-neutral-900/10">
        {/* Weekdays Header */}
        <div className="mb-2 grid grid-cols-7 border-b border-slate-100 pb-2 dark:border-white/5">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div key={d} className="text-center text-[10px] font-black uppercase tracking-wider text-slate-400">{d}</div>
          ))}
        </div>

        {/* The Cells */}
        <div className="grid grid-cols-7 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 dark:border-white/10 dark:bg-neutral-800 shadow-sm">
          {cells.map((d) => {
            const inMonth = d >= monthStart && d <= monthEnd;
            const list = byDay.get(dayKey(d)) ?? [];
            const isToday = dayKey(d) === dayKey(new Date());

            return (
              <div
                key={dayKey(d)}
                className={cn(
                  "group relative min-h-[125px] bg-white p-2 transition-all duration-200 dark:bg-slate-950 flex flex-col gap-1.5",
                  !inMonth && "bg-slate-55/40 text-slate-300 dark:bg-slate-900/30 dark:text-slate-600",
                  isToday && "bg-indigo-50/15 dark:bg-indigo-500/5"
                )}
              >
                {/* Date Number */}
                <div className="flex items-center justify-between mb-0.5">
                  <span className={cn(
                    "flex size-5.5 items-center justify-center text-[10.5px] font-bold transition-all rounded-md",
                    isToday ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25 dark:shadow-none font-black" : "text-slate-600 dark:text-slate-450 group-hover:text-slate-900 dark:group-hover:text-slate-200"
                  )}>
                    {fmtDayNum(d)}
                  </span>
                </div>

                {/* Tasks Space */}
                <div className="flex-1 space-y-1 overflow-y-auto custom-scrollbar pr-0.5">
                  {list.map((item) => (
                    <motion.div
                      key={item.task.id}
                      initial={{ opacity: 0, y: 3 }}
                      animate={{ opacity: 1, y: 0 }}
                      onClick={() => onOpenTask(item.task)}
                      className={cn(
                        "flex items-center gap-1.5 rounded-lg border px-1.5 py-1 cursor-pointer shadow-sm transition-all hover:-translate-y-0.5 duration-150",
                        statusToneBg(item.task.status)
                      )}
                    >
                      <div className={cn("h-2.5 w-1 rounded-full shrink-0", statusToneBar(item.task.status))} />
                      <div className="flex items-center gap-1 min-w-0 flex-1">
                        <span className="shrink-0 text-[8px] font-black uppercase tracking-wide opacity-80">{item.task.code || `TSK-${item.task.id?.slice(-4).toUpperCase()}`}</span>
                        <span className="truncate text-[9.5px] font-bold leading-none">{item.task.title}</span>
                      </div>
                    </motion.div>
                  ))}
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
      // Handle multiple assignees
      const assignees = item.assignees && item.assignees.length > 0 ? item.assignees : ["Unassigned"];
      const resolvedAssignees = assignees.map((a: any) => 
        typeof a === 'string' ? a : a.fullName || a.name || a.userId || "Unknown"
      );
      
      for (const owner of resolvedAssignees) {
        const list = m.get(owner) ?? [];
        list.push(item);
        m.set(owner, list);
      }
    }
    // Sort so "Unassigned" is last
    const entries = Array.from(m.entries());
    entries.sort((a, b) => {
      if (a[0] === "Unassigned") return 1;
      if (b[0] === "Unassigned") return -1;
      return b[1].length - a[1].length;
    });
    return entries;
  }, [items]);

  return (
    <div className="space-y-3.5">
      <div className="inline-flex items-center gap-2 text-[14.5px] font-bold text-slate-800 dark:text-slate-100 px-1">
        <Users className="size-4.5 text-[#6366F1]" />
        Team workspace board
      </div>

      {groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 py-16 text-center text-sm text-slate-400 bg-white/50 dark:border-white/10 dark:bg-neutral-900/40">
          No active assignments found.
        </div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4 snap-x custom-scrollbar">
          {groups.map(([owner, ownerTasks]) => (
            <div 
              key={owner} 
              className="flex flex-col min-w-[325px] max-w-[325px] rounded-2xl border border-slate-200/80 bg-slate-50/70 dark:border-white/5 dark:bg-neutral-900/40 p-3 snap-start shadow-sm backdrop-blur-sm"
            >
              {/* Header block with avatar and counts */}
              <div className="flex items-center justify-between gap-2 mb-3.5 px-1 mt-0.5">
                <div className="flex items-center gap-2">
                  <div className="flex size-7 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 text-[10px] font-black text-white shadow-md shadow-indigo-500/10">
                    {owner === "Unassigned" ? "?" : owner.slice(0, 2).toUpperCase()}
                  </div>
                  <p className="truncate text-[13.5px] font-black text-slate-800 dark:text-slate-100 tracking-tight">{owner}</p>
                </div>
                <span className="rounded-md bg-white dark:bg-neutral-800 px-2 py-0.5 text-[10px] font-black text-slate-550 shadow-sm border border-slate-200/70 dark:border-white/10 dark:text-slate-400">
                  {ownerTasks.length} {ownerTasks.length === 1 ? 'task' : 'tasks'}
                </span>
              </div>

              {/* Tasks Column */}
              <div className="flex flex-col gap-2.5 overflow-y-auto max-h-[72vh] pr-0.5 pb-2 custom-scrollbar">
                {ownerTasks.map((item) => (
                  <TaskCard
                    key={item.task.id}
                    task={item.task}
                    variant="compact"
                    onView={onOpenTask}
                  />
                ))}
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
    <div className="space-y-4 rounded-[24px] border border-slate-200/80 bg-white p-5 dark:border-white/10 dark:bg-neutral-900 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[15px] font-bold text-slate-800 dark:text-slate-100">Gantt view</p>
        <p className="text-xs font-semibold text-slate-500">
          Range {fmtDate(range.start)} - {fmtDate(range.end)}
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200/80 py-10 text-center text-sm text-slate-400 dark:border-white/10">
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
                className="grid items-center gap-2 rounded-xl border border-slate-100 bg-slate-50/50 p-2.5 md:grid-cols-[280px_1fr] dark:border-white/5 dark:bg-neutral-800/50"
              >
                <button type="button" onClick={() => onOpenTask(row.task)} className="min-w-0 text-left hover:opacity-80 transition-opacity">
                  <p className="truncate text-[13px] font-bold text-slate-700 dark:text-slate-200">
                    <span className="text-[#6366F1] mr-1.5">{row.task.code}</span>{row.task.title}
                    {row.task.seriesId && (
                      <span className="ml-2 inline-flex items-center rounded bg-indigo-500/10 px-1.5 py-0.5 text-[10px] font-bold text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400 border border-indigo-500/10">
                        Recurring
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] font-semibold text-slate-400 mt-1">
                    {fmtDate(row.start)} - {fmtDate(row.end)}
                  </p>
                </button>
                <div className="relative h-8 rounded-lg bg-slate-200/60 dark:bg-neutral-800/80">
                  <div
                    className={cn(
                      "absolute inset-y-1 rounded-md shadow-sm transition-all",
                      row.task.status === "completed" && "bg-emerald-500",
                      row.task.status === "in_progress" && "bg-blue-500",
                      row.task.status === "review" && "bg-violet-500",
                      row.task.status === "pending" && "bg-amber-500",
                      row.task.status === "overdue" && "bg-rose-500",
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
        <div className="rounded-[16px] border border-dashed border-slate-200/80 p-4 mt-6 dark:border-white/10 bg-slate-50/50 dark:bg-neutral-900/50">
          <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400 mb-3">Unscheduled tasks</p>
          <div className="flex flex-wrap gap-2">
            {unscheduled.slice(0, 10).map((item) => (
              <button
                key={item.task.id}
                type="button"
                onClick={() => onOpenTask(item.task)}
                className="rounded-full border border-slate-200/80 bg-white px-3 py-1.5 text-[12px] font-bold text-slate-600 hover:bg-slate-50 hover:border-slate-300 transition-colors shadow-sm dark:border-white/10 dark:bg-neutral-800 dark:text-slate-300 dark:hover:bg-neutral-700"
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
