"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PortalTask } from "@/components/tasks/task-types";
import {
  Loader2,
  ArrowUpRight,
  CalendarDays,
  Flag,
} from "lucide-react";

import { TagPill } from "@/components/tags/TagPill";

const statusLabel: Record<PortalTask["status"], string> = {
  completed: "Completed",
  in_progress: "In Progress",
  pending: "Pending",
  review: "Review",
  overdue: "Overdue",
};

const priorityLabel: Record<PortalTask["priority"], string> = {
  critical: "Critical",
  high: "High",
  medium: "Medium",
  low: "Low",
  none: "—",
};

export function TaskListView({
  tasks,
  onOpenTask,
}: {
  tasks: PortalTask[];
  onOpenTask?: (task: PortalTask) => void;
}) {
  if (!tasks) {
    return (
      <div className="flex h-56 items-center justify-center rounded-3xl border border-border/50 bg-card/50 backdrop-blur">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="size-7 animate-spin text-[#6366F1]" />
          <p className="text-sm text-muted-foreground">
            Loading tasks...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-3xl border border-border/50 bg-white/90 shadow-xl backdrop-blur dark:border-white/10 dark:bg-neutral-900/90">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border/50 bg-gradient-to-r from-muted/40 to-transparent px-6 py-4 dark:border-white/10">
        <div>
          <h2 className="text-lg font-semibold text-foreground">
            Task List
          </h2>
          <p className="text-sm text-muted-foreground">
            Manage and track all assigned tasks
          </p>
        </div>

        <div className="rounded-2xl bg-[#6366F1]/10 px-4 py-2 text-sm font-semibold text-[#6366F1]">
          {tasks.length} Tasks
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[880px] text-left">
          <thead>
            <tr className="border-b border-border/50 bg-muted/20 text-[11px] font-bold uppercase tracking-[0.12em] text-muted-foreground dark:border-white/10">
              <th className="px-6 py-4">ID</th>
              <th className="px-6 py-4">Task</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Priority</th>
              <th className="px-6 py-4">Due Date</th>
              <th className="px-6 py-4">Worksheet</th>
              <th className="px-6 py-4 text-right">Action</th>
            </tr>
          </thead>

          <tbody>
            {tasks.map((task, i) => (
              <motion.tr
                key={task.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: i * 0.04,
                  duration: 0.25,
                }}
                className="group border-b border-border/40 transition-all hover:bg-[#6366F1]/[0.03] dark:border-white/5
"
              >
                {/* ID */}
                <td className="px-6 py-4">
                  <div className="inline-flex rounded-xl bg-[#6366F1]/10 px-3 py-1 font-mono text-xs font-bold text-[#6366F1]">
                    {task.code}
                  </div>
                </td>

                {/* Title */}
                <td className="max-w-[320px] px-6 py-4">
                  <div className="space-y-1">
                    <p className="truncate font-semibold text-foreground">
                      {task.title}
                    </p>

                    {task.tags && task.tags.length > 0 ? (
                      <div className="flex flex-wrap gap-1 py-0.5">
                        {task.tags.map((t: any) => {
                          const tag = t.tag;
                          if (!tag) return null;
                          return (
                            <TagPill key={tag.id} name={tag.name} color={tag.color} className="text-[9px] font-bold px-1.5 py-0.5 rounded-md" />
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">
                        Task details & workflow
                      </p>
                    )}
                  </div>
                </td>

                {/* Status */}
                <td className="px-6 py-4">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wide",
                        !task.customStatus &&
                        task.status === "completed" &&
                        "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400",
                        !task.customStatus &&
                        task.status === "in_progress" &&
                        "bg-blue-500/15 text-blue-700 dark:text-blue-400",
                        !task.customStatus &&
                        task.status === "pending" &&
                        "bg-amber-500/15 text-amber-700 dark:text-amber-400",
                        !task.customStatus &&
                        task.status === "review" &&
                        "bg-violet-500/15 text-violet-700 dark:text-violet-400",
                        !task.customStatus &&
                        task.status === "overdue" &&
                        "bg-red-500/15 text-red-700 dark:text-red-400"
                      )}
                      style={
                        task.customStatus?.color
                          ? {
                            backgroundColor: `${task.customStatus.color}1A`,
                            color: task.customStatus.color,
                            boxShadow: `inset 0 0 0 1px ${task.customStatus.color}40`,
                          }
                          : undefined
                      }
                    >
                      {task.customStatus?.name ?? statusLabel[task.status]}
                    </span>

                    {task.seriesId && (
                      <span className="inline-flex rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wide bg-indigo-500/15 text-indigo-700 dark:text-indigo-400 border border-indigo-500/20">
                        Recurring
                      </span>
                    )}
                  </div>
                </td>

                {/* Priority */}
                <td className="px-6 py-4">
                  <div className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground">
                    <Flag className="size-3.5" />
                    {priorityLabel[task.priority]}
                  </div>
                </td>

                {/* Due */}
                <td className="px-6 py-4">
                  <div className="inline-flex items-center gap-2 text-xs text-foreground">
                    <CalendarDays className="size-3.5 text-muted-foreground" />
                    {task.dueLabel}
                  </div>
                </td>

                {/* Worksheet */}
                <td className="max-w-[200px] truncate px-6 py-4 text-xs text-muted-foreground">
                  {task.worksheet}
                </td>

                {/* Action */}
                <td className="px-6 py-4 text-right">
                  <Button
                    type="button"
                    onClick={() => onOpenTask?.(task)}
                    className="group/button rounded-xl bg-[#6366F1] px-4 text-white shadow-md transition-all hover:scale-[1.03] hover:bg-[#5558EA]"
                  >
                    View Task

                    <ArrowUpRight className="ml-2 size-4 transition-transform group-hover/button:translate-x-0.5 group-hover/button:-translate-y-0.5" />
                  </Button>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
