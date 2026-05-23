"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Calendar, Copy, Layers, Loader2, Trash2, User, Clock } from "lucide-react";

// 1. STATUS STYLES (Modern Subtle Badges)
const getStatusLabel = (status: string, customStatusName?: string) => {
  if (customStatusName) return customStatusName;
  const s = status?.toLowerCase();
  if (s === "todo") return "To Do";
  if (s === "in_progress") return "In Progress";
  if (s === "review") return "Review";
  if (s === "completed") return "Completed";
  return status;
};

const getStatusStyle = (status: string) => {
  const s = status?.toLowerCase();
  if (s === "completed") return "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20";
  if (s === "in_progress") return "bg-blue-500/10 text-blue-700 dark:text-blue-400 border border-blue-500/20";
  if (s === "review") return "bg-violet-500/10 text-violet-700 dark:text-violet-400 border border-violet-500/20";
  return "bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20"; // To Do / Pending
};

const getPriorityLabel = (priority: string) => {
  const p = priority?.toLowerCase();
  if (p === "critical") return "Critical";
  if (p === "high") return "High Priority";
  if (p === "medium") return "Medium Priority";
  if (p === "low") return "Low Priority";
  return "No Priority";
};

const getPriorityStyle = (priority: string) => {
  const p = priority?.toLowerCase();
  if (p === "critical") return "bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/20";
  if (p === "high") return "bg-orange-500/10 text-orange-700 dark:text-orange-400 border border-orange-500/20";
  if (p === "medium") return "bg-sky-500/10 text-sky-700 dark:text-sky-400 border border-sky-500/20";
  return "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400";
};

function getDaysDetails(dueDateStr?: string) {
  if (!dueDateStr) return { dateText: "No Due Date", badgeText: "", tone: "" };

  const due = new Date(dueDateStr);
  const now = new Date();
  due.setHours(0, 0, 0, 0);
  now.setHours(0, 0, 0, 0);

  const diffTime = due.getTime() - now.getTime();
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  const formattedDate = due.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

  if (diffDays < 0) return { dateText: formattedDate, badgeText: `${Math.abs(diffDays)}d overdue`, tone: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20" };
  if (diffDays === 0) return { dateText: formattedDate, badgeText: "Due Today", tone: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20" };
  return { dateText: formattedDate, badgeText: `${diffDays}d left`, tone: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20" };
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
  task: any;
  index?: number;
  onView?: (task: any) => void;
  onDuplicate?: (task: any) => void;
  onDelete?: (task: any) => void;
  variant?: "default" | "compact";
  isDuplicating?: boolean;
  isDeleting?: boolean;
}) {
  const compact = variant === "compact";
  const daysInfo = getDaysDetails(task.dueDate);

  const customStatusStyle = task.customStatus?.color
    ? {
      backgroundColor: `${task.customStatus.color}15`,
      color: task.customStatus.color,
      borderColor: `${task.customStatus.color}30`,
    }
    : undefined;

  return (
    <motion.article
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      transition={{ delay: index * 0.03, duration: 0.3, ease: "easeOut" }}
      whileHover={{ y: -4, transition: { duration: 0.2 } }}
      className={cn(
        "group flex h-full flex-col rounded-2xl border border-slate-200/80 bg-card p-5 shadow-[0_2px_8px_-3px_rgba(0,0,0,0.05)] transition-all duration-200 hover:border-indigo-500/30 hover:shadow-[0_12px_20px_-8px_rgba(99,102,241,0.12)] dark:border-white/5 dark:bg-slate-900/60 dark:hover:border-indigo-500/30",
        compact && "p-3.5"
      )}
    >
      {/* 1. TOP BADGES */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center justify-between gap-1.5">
          <span
            className={cn("rounded-lg px-2.5 py-0.5 text-[11px] font-semibold tracking-wide", !task.customStatus && getStatusStyle(task.status))}
            style={customStatusStyle}
          >
            {getStatusLabel(task.status, task.customStatus?.name)}
          </span>
          <span className={cn("rounded-lg px-2.5 py-0.5 text-[11px] font-semibold tracking-wide", getPriorityStyle(task.priority))}>
            {getPriorityLabel(task.priority)}
          </span>
        </div>

        {/* Real-time calculated Days Badge */}
        {daysInfo.badgeText && (
          <span className={cn("rounded-lg px-2 py-0.5 text-[10px] font-bold tracking-wide uppercase", daysInfo.tone)}>
            {daysInfo.badgeText}
          </span>
        )}
      </div>

      {/* 2. CODE & TITLE */}
      <div className="mt-4">
        <h3 className="text-[14px] font-bold leading-snug text-slate-900 dark:text-slate-100">
          <span className="text-indigo-600 dark:text-indigo-400 mr-2 font-black tracking-tight">
            {task.code || `TSK-${task.id?.slice(-4).toUpperCase()}`}
          </span>
          {task.title}
        </h3>
      </div>

      {/* 3. METADATA INFOBAR (Client & Worksheet Stacked beautifully) */}
      <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-slate-50/60 p-3 dark:bg-slate-950/40">
        <div className="flex flex-col min-w-0">
          <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <User className="size-3 text-emerald-500" /> Client
          </span>
          <span className="mt-0.5 truncate text-xs font-semibold text-slate-700 dark:text-slate-300">
            {task.clientName || task.worksheet?.name || "Client"}
          </span>
        </div>

        <div className="flex flex-col min-w-0 border-l border-slate-200/60 pl-3 dark:border-white/5">
          <span className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
            <Layers className="size-3 text-blue-500" /> Worksheet
          </span>
          <span className="mt-0.5 truncate text-xs font-semibold text-slate-700 dark:text-slate-300">
            {task.worksheet || "N/A"}
          </span>
        </div>
      </div>

      {/* 4. DATES AREA */}
      <div className="mt-4 flex flex-col gap-1.5 border-t border-slate-100 pt-3 dark:border-neutral-800/60 text-xs">
        <div className="flex items-center gap-1.5">
          <Calendar className="size-3.5 shrink-0" />
          <span>Due {task.dueLabel}</span>
        </div>

        {/* Beautiful Clock / Created info */}
        <div className="flex items-center gap-1.5 text-[11px] text-slate-400/90 mt-0.5">
          <Clock className="size-3.5 text-slate-400" />
          <span>
            Created about {task?.createdDaysAgo} days ago
          </span>
        </div>
      </div>

      {/* 5. BOTTOM ACTIONS & AVATARS */}
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5 dark:border-neutral-800/60">
        {/* Assignees */}
        <div className="flex items-center">
          {task.assignees && task.assignees.length > 0 ? (
            <div className="flex -space-x-1.5">
              {task.assignees.slice(0, 3).map((a: string) => (
                <div
                  key={a}
                  className="flex size-6 items-center justify-center rounded-full border border-white bg-gradient-to-br from-slate-100 to-slate-200 text-[10px] font-bold text-slate-600 shadow-sm dark:border-neutral-900 dark:from-slate-800 dark:to-slate-700 dark:text-slate-300"
                  title={a}
                >
                  {a.slice(0, 2).toUpperCase()}
                </div>
              ))}
            </div>
          ) : (
            <span className="text-[11px] font-medium text-slate-400 flex items-center gap-1 bg-slate-100/50 dark:bg-slate-800/40 px-2 py-0.5 rounded-md">
              Unassigned
            </span>
          )}
        </div>

        {/* Buttons Action Control */}
        <div className="flex items-center gap-1.5">
          {onDuplicate && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={isDuplicating || isDeleting}
              className="h-7 w-7 rounded-lg border-slate-200/80 p-0 text-slate-500 hover:bg-slate-50 dark:border-neutral-800/80 dark:hover:bg-slate-800"
              onClick={(e) => {
                e.stopPropagation();
                onDuplicate(task);
              }}
            >
              {isDuplicating ? <Loader2 className="size-3 animate-spin" /> : <Copy className="size-3.5" />}
            </Button>
          )}

          {onDelete && (
            <Button
              type="button"
              variant="outline"
              size="xs"
              disabled={isDeleting || isDuplicating}
              className="h-7 w-7 rounded-lg border-rose-200 p-0 text-rose-500 hover:bg-rose-50 dark:border-rose-950/30 dark:text-rose-400 dark:hover:bg-rose-950/20"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(task);
              }}
            >
              {isDeleting ? <Loader2 className="size-3 animate-spin" /> : <Trash2 className="size-3.5" />}
            </Button>
          )}

          <Button
            type="button"
            className="h-7 rounded-lg bg-indigo-600 px-3 text-xs font-bold text-white shadow-sm shadow-indigo-500/10 hover:bg-indigo-700 transition-colors"
            onClick={() => onView?.(task)}
          >
            View
          </Button>
        </div>
      </div>
    </motion.article>
  );
}