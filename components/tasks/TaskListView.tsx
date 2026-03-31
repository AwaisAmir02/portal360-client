"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { PortalTask } from "@/components/tasks/task-types";

const statusLabel: Record<PortalTask["status"], string> = {
  completed: "Completed",
  in_progress: "In progress",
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
  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-white/95 shadow-sm dark:border-white/10 dark:bg-neutral-900/95">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead>
            <tr className="border-b border-border/60 bg-muted/30 text-[11px] font-bold uppercase tracking-wide text-muted-foreground dark:border-white/10">
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Task</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3">Worksheet</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task, i) => (
              <motion.tr
                key={task.id}
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.03, duration: 0.25 }}
                className="border-b border-border/40 transition-colors hover:bg-muted/40 dark:border-white/5"
              >
                <td className="px-4 py-3 font-mono text-xs font-semibold text-[#6366F1]">{task.code}</td>
                <td className="max-w-[320px] px-4 py-3">
                  <div className="font-medium">{task.title}</div>
                  {task.description ? (
                    <div className="mt-1 line-clamp-2 text-xs text-muted-foreground">{task.description}</div>
                  ) : null}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                      task.status === "completed" && "bg-emerald-500/15 text-emerald-700",
                      task.status === "in_progress" && "bg-blue-500/15 text-blue-700",
                      task.status === "pending" && "bg-amber-500/15 text-amber-800",
                      task.status === "review" && "bg-violet-500/15 text-violet-800",
                      task.status === "overdue" && "bg-red-500/15 text-red-700"
                    )}
                  >
                    {statusLabel[task.status]}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-muted-foreground">{priorityLabel[task.priority]}</td>
                <td className="px-4 py-3 text-xs">{task.dueLabel}</td>
                <td className="max-w-[180px] truncate px-4 py-3 text-xs text-muted-foreground">{task.worksheet}</td>
                <td className="px-4 py-3 text-right">
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    className="font-semibold"
                    onClick={() => onOpenTask?.(task)}
                  >
                    View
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
