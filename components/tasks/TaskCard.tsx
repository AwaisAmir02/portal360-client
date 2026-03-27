"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PortalTask } from "@/components/tasks/task-types";
import { Calendar, Layers } from "lucide-react";

const statusLabel: Record<PortalTask["status"], string> = {
  completed: "Completed",
  in_progress: "In progress",
  pending: "Pending",
  overdue: "Overdue",
};

const statusStyle: Record<PortalTask["status"], string> = {
  completed: "bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300",
  in_progress: "bg-blue-500/15 text-blue-700 ring-1 ring-blue-500/25 dark:text-blue-300",
  pending: "bg-amber-500/15 text-amber-800 ring-1 ring-amber-500/25 dark:text-amber-200",
  overdue: "bg-red-500/15 text-red-700 ring-1 ring-red-500/25 dark:text-red-300",
};

const priorityLabel: Record<PortalTask["priority"], string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  none: "No priority",
};

const priorityStyle: Record<PortalTask["priority"], string> = {
  critical: "bg-red-600 text-white",
  high: "bg-orange-500/90 text-white",
  medium: "bg-sky-600/90 text-white",
  low: "bg-slate-500/80 text-white",
  none: "bg-muted text-muted-foreground",
};

function countdown(task: PortalTask) {
  if (task.daysOffset < 0) return { text: `${Math.abs(task.daysOffset)}d overdue`, tone: "bg-red-600 text-white" };
  if (task.daysOffset === 0) return { text: "Due today", tone: "bg-amber-500 text-white" };
  return { text: `In ${task.daysOffset} days`, tone: "bg-amber-400/95 text-neutral-900" };
}

export function TaskCard({
  task,
  index = 0,
  onView,
}: {
  task: PortalTask;
  index?: number;
  onView?: (task: PortalTask) => void;
}) {
  const cd = countdown(task);

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ delay: index * 0.04, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className="group flex h-full flex-col rounded-2xl border border-border/60 bg-white/95 p-4 shadow-sm transition-shadow hover:border-[#6366F1]/25 hover:shadow-lg dark:border-white/10 dark:bg-neutral-900/95"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span
          className={cn(
            "rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
            statusStyle[task.status]
          )}
        >
          {statusLabel[task.status]}
        </span>
        <span className={cn("rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase", priorityStyle[task.priority])}>
          {priorityLabel[task.priority]}
        </span>
      </div>

      <p className="mt-3 text-xs font-semibold text-[#6366F1]">{task.code}</p>
      <h3 className="mt-1 line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-foreground dark:text-white">
        {task.title}
      </h3>

      <div className="mt-3 space-y-1.5 text-[11px] text-muted-foreground">
        <div className="flex items-center gap-1.5">
          <Calendar className="size-3.5 shrink-0" />
          <span>Due {task.dueLabel}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Layers className="size-3.5 shrink-0" />
          <span className="truncate">{task.worksheet}</span>
        </div>
      </div>

      {typeof task.progress === "number" ? (
        <div className="mt-3">
          <div className="mb-1 flex justify-between text-[10px] font-medium text-muted-foreground">
            <span>Progress</span>
            <span>{task.progress}%</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-muted">
            <motion.div
              className="h-full rounded-full bg-[#6366F1]/90"
              initial={{ width: 0 }}
              animate={{ width: `${task.progress}%` }}
              transition={{ duration: 0.6, ease: "easeOut" }}
            />
          </div>
        </div>
      ) : null}

      {task.assignees && task.assignees.length > 0 ? (
        <div className="mt-3 flex -space-x-2">
          {task.assignees.map((a) => (
            <div
              key={a}
              className="flex size-7 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[#6366F1] to-indigo-600 text-[10px] font-bold text-white dark:border-neutral-900"
              title={a}
            >
              {a.slice(0, 2).toUpperCase()}
            </div>
          ))}
        </div>
      ) : null}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3 dark:border-white/10">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <p className="text-[11px] text-muted-foreground">Created {task.createdDaysAgo}d ago</p>
          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", cd.tone)}>{cd.text}</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="xs"
          className="shrink-0 border-[#6366F1]/30 font-semibold text-[#6366F1] hover:bg-[#6366F1]/10"
          onClick={() => onView?.(task)}
        >
          View
        </Button>
      </div>
    </motion.article>
  );
}
