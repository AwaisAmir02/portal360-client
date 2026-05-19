"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PortalTask } from "@/components/tasks/task-types";
import { Calendar, Copy, Layers, Loader2, RotateCcw, Trash2 } from "lucide-react";

const statusLabel: Record<PortalTask["status"], string> = {
  completed: "Completed",
  in_progress: "In progress",
  pending: "Pending",
  review: "Review",
  overdue: "Overdue",
};

const statusStyle: Record<PortalTask["status"], string> = {
  completed: "bg-emerald-500/15 text-emerald-700 ring-1 ring-emerald-500/25 dark:text-emerald-300",
  in_progress: "bg-blue-500/15 text-blue-700 ring-1 ring-blue-500/25 dark:text-blue-300",
  pending: "bg-amber-500/15 text-amber-800 ring-1 ring-amber-500/25 dark:text-amber-200",
  review: "bg-violet-500/15 text-violet-800 ring-1 ring-violet-500/25 dark:text-violet-200",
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
  onDuplicate,
  onDelete,
  variant = "default",
  isDuplicating = false,
  isDeleting = false,
}: {
  task: PortalTask;
  index?: number;
  onView?: (task: PortalTask) => void;
  /** Kanban: copy task (same worksheet, new task) */
  onDuplicate?: (task: PortalTask) => void;
  /** Delete task */
  onDelete?: (task: PortalTask) => void;
  /** Kanban: tighter card, less chrome */
  variant?: "default" | "compact";
  /** Show loading state on duplicate button */
  isDuplicating?: boolean;
  /** Show loading state on delete button */
  isDeleting?: boolean;
}) {
  const cd = countdown(task);
  const compact = variant === "compact";
  const customStatusStyle = task.customStatus?.color
    ? {
      backgroundColor: `${task.customStatus.color}1A`,
      color: task.customStatus.color,
      boxShadow: `inset 0 0 0 1px ${task.customStatus.color}40`,
    }
    : undefined;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ delay: index * 0.04, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      whileHover={compact ? undefined : { y: -4, transition: { duration: 0.2 } }}
      className={cn(
        "group flex h-full flex-col rounded-2xl border border-border/60 bg-white/95 shadow-sm transition-shadow dark:border-white/10 dark:bg-neutral-900/95",
        compact ? "p-3 hover:border-[#6366F1]/30" : "p-4 hover:border-[#6366F1]/25 hover:shadow-lg",
      )}    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
              !task.customStatus && statusStyle[task.status],
            )}
            style={customStatusStyle}
          >
            {task.customStatus?.name ?? statusLabel[task.status]}
          </span>
          {task.isRecurring && (
            <span className="flex items-center gap-1 rounded-full bg-purple-500/15 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-purple-700 ring-1 ring-purple-500/25 dark:text-purple-300">
              <RotateCcw className="size-2.5" />
              Recurring
            </span>
          )}
        </div>
        <span className={cn("rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase", priorityStyle[task.priority])}>
          {priorityLabel[task.priority]}
        </span>
      </div>

      <p className="mt-3 text-xs font-semibold text-[#6366F1]">{task.code}</p>
      <h3
        className={cn(
          "mt-1 line-clamp-2 font-semibold leading-snug text-foreground dark:text-white",
          compact ? "text-[13px]" : "text-sm",
        )}
      >
        {task.title}
      </h3>


      <div className={cn("space-y-1.5 text-[11px] text-muted-foreground", compact ? "mt-2" : "mt-3")}>
        <div className="flex items-center gap-1.5">
          <Calendar className="size-3.5 shrink-0" />
          <span>Due {task.dueLabel}</span>
        </div>
        <div className="flex items-center gap-1.5">
          <Layers className="size-3.5 shrink-0" />
          <span className="truncate">{task.worksheet}</span>
        </div>
      </div>

      {!compact && typeof task.progress === "number" ? (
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

      {!compact && task.assignees && task.assignees.length > 0 ? (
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

      <div
        className={cn(
          "mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border/50 dark:border-white/10",
          compact ? "pt-2" : "pt-3",
        )}
      >
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {!compact ? (
            <p className="text-[11px] text-muted-foreground">Created {task.createdDaysAgo}d ago</p>
          ) : null}
          <span className={cn("rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", cd.tone)}>{cd.text}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {onDuplicate ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              draggable={false}
              title="Duplicate task"
              disabled={isDuplicating || isDeleting}
              className={cn(
                "border-border/50 px-2 font-semibold text-muted-foreground hover:bg-muted",
                compact ? "" : "h-7",
              )}
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate(task);
              }}
            >
              {isDuplicating ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Copy className="size-3.5" />
              )}
            </Button>
          ) : null}
          {onDelete ? (
            <Button
              type="button"
              variant="outline"
              size="xs"
              draggable={false}
              title="Delete task"
              disabled={isDeleting || isDuplicating}
              className={cn(
                "border-red-500/30 px-2 font-semibold text-red-600 hover:bg-red-500/10 dark:text-red-400",
                compact ? "" : "h-7",
              )}
              onClick={(e) => {
                e.stopPropagation();
                onDelete(task);
              }}
            >
              {isDeleting ? (
                <Loader2 className="size-3.5 animate-spin" />
              ) : (
                <Trash2 className="size-3.5" />
              )}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="xs"
            draggable={false}
            className="shrink-0 border-[#6366F1]/30 font-semibold text-[#6366F1] hover:bg-[#6366F1]/10"
            onClick={() => onView?.(task)}
          >
            View
          </Button>
        </div>
      </div>
    </motion.article>
  );
}
