"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import type { PortalTask, TaskStatus } from "@/components/tasks/task-types";
import { TaskCard } from "@/components/tasks/TaskCard";
import type { ApiTaskStatus } from "@/hooks/use-tasks-list";
import { apiErrorMessage } from "@/lib/api-client";

const COLUMNS: { id: TaskStatus; label: string; hint: string }[] = [
  { id: "pending", label: "To do", hint: "TODO" },
  { id: "in_progress", label: "In progress", hint: "IN_PROGRESS" },
  { id: "review", label: "Review", hint: "REVIEW" },
  { id: "completed", label: "Done", hint: "COMPLETED" },
  { id: "overdue", label: "Overdue", hint: "Past due" },
];

function buildPatchForColumn(
  task: PortalTask,
  target: TaskStatus,
  adjustDueDate: boolean,
): Partial<{ status: ApiTaskStatus; dueDate: string }> {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(12, 0, 0, 0);
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  yesterday.setHours(12, 0, 0, 0);

  const wasOverdue = task.status === "overdue";

  if (target === "completed") {
    return { status: "COMPLETED" };
  }
  if (target === "overdue") {
    return adjustDueDate
      ? { status: "TODO", dueDate: yesterday.toISOString() }
      : { status: "TODO" };
  }
  if (target === "pending") {
    const p: { status: ApiTaskStatus; dueDate?: string } = { status: "TODO" };
    if (wasOverdue && adjustDueDate) p.dueDate = tomorrow.toISOString();
    return p;
  }
  if (target === "in_progress") {
    const p: { status: ApiTaskStatus; dueDate?: string } = { status: "IN_PROGRESS" };
    if (wasOverdue && adjustDueDate) p.dueDate = tomorrow.toISOString();
    return p;
  }
  if (target === "review") {
    const p: { status: ApiTaskStatus; dueDate?: string } = { status: "REVIEW" };
    if (wasOverdue && adjustDueDate) p.dueDate = tomorrow.toISOString();
    return p;
  }
  return { status: "TODO" };
}

export function TaskKanbanView({
  tasks,
  canMove,
  adjustDueDateOnStatusMove = true,
  onOpenTask,
  onDuplicateTask,
  onDeleteTask,
  duplicatingTaskId,
  deletingTaskId,
  updateTask,
}: {
  tasks: PortalTask[];
  canMove: boolean;
  adjustDueDateOnStatusMove?: boolean;
  onOpenTask: (task: PortalTask) => void;
  onDuplicateTask?: (task: PortalTask) => void;
  onDeleteTask?: (task: PortalTask) => void;
  duplicatingTaskId?: string | null;
  deletingTaskId?: string | null;
  updateTask: {
    mutateAsync: (args: {
      id: string;
      patch: Partial<{ status: ApiTaskStatus; dueDate: string }>;
    }) => Promise<unknown>;
    isPending: boolean;
  };
}) {
  const [draggingId, setDraggingId] = React.useState<string | null>(null);
  const [dropTarget, setDropTarget] = React.useState<TaskStatus | null>(null);
  const [moveError, setMoveError] = React.useState<string | null>(null);
  const [wipLimit] = React.useState<Record<TaskStatus, number>>({
    pending: 12,
    in_progress: 8,
    review: 6,
    completed: 999,
    overdue: 999,
  });

  const byColumn = React.useMemo(() => {
    const m = new Map<TaskStatus, PortalTask[]>();
    for (const c of COLUMNS) m.set(c.id, []);
    for (const t of tasks) {
      const list = m.get(t.status);
      if (list) list.push(t);
    }
    return m;
  }, [tasks]);

  const onDragStart = (e: React.DragEvent<HTMLDivElement>, taskId: string) => {
    if (!canMove) {
      e.preventDefault();
      return;
    }
    setDraggingId(taskId);
    e.dataTransfer.setData("text/task-id", taskId);
    e.dataTransfer.effectAllowed = "move";
  };

  const onDragEnd = () => {
    setDraggingId(null);
    setDropTarget(null);
  };

  const onColumnDragOver = (e: React.DragEvent, col: TaskStatus) => {
    if (!canMove) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDropTarget(col);
  };

  const onColumnDragLeave = () => {
    setDropTarget(null);
  };

  const onColumnDrop = (e: React.DragEvent, col: TaskStatus) => {
    e.preventDefault();
    setDropTarget(null);
    if (!canMove) return;
    const id = e.dataTransfer.getData("text/task-id");
    if (!id) return;
    const task = tasks.find((t) => t.id === id);
    if (!task || task.status === col) {
      setDraggingId(null);
      return;
    }
    const patch = buildPatchForColumn(task, col, adjustDueDateOnStatusMove);
    setMoveError(null);
    void updateTask
      .mutateAsync({ id: task.id, patch })
      .catch((err: unknown) => {
        setMoveError(apiErrorMessage(err));
      })
      .finally(() => setDraggingId(null));
  };

  return (
    <div className="space-y-2">
      {moveError ? (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {moveError}
        </p>
      ) : null}
      <div className="flex min-h-[min(70vh,720px)] gap-3 overflow-x-auto overflow-y-hidden pb-2 md:gap-4">
      {COLUMNS.map((col) => {
        const colTasks = byColumn.get(col.id) ?? [];
        const isOver = dropTarget === col.id;
        return (
          <div
            key={col.id}
            className="flex w-[min(100vw-2rem,300px)] shrink-0 flex-col rounded-2xl border border-border/60 bg-muted/20 dark:border-white/10 dark:bg-neutral-900/50"
            onDragOver={(e) => onColumnDragOver(e, col.id)}
            onDragLeave={onColumnDragLeave}
            onDrop={(e) => onColumnDrop(e, col.id)}
          >
            <div className="border-b border-border/50 px-3 py-2.5 dark:border-white/10">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{col.label}</p>
                <span className="rounded-full bg-background/80 px-2 py-0.5 text-[11px] font-semibold tabular-nums dark:bg-neutral-800">
                  {colTasks.length}
                </span>
              </div>
              <p className="mt-0.5 text-[10px] text-muted-foreground/80">{col.hint}</p>
              {wipLimit[col.id] < 900 ? (
                <p
                  className={cn(
                    "mt-1 text-[10px]",
                    colTasks.length > wipLimit[col.id]
                      ? "text-red-600 dark:text-red-400"
                      : "text-muted-foreground",
                  )}
                >
                  WIP limit {wipLimit[col.id]} {colTasks.length > wipLimit[col.id] ? "• exceeded" : ""}
                </p>
              ) : null}
            </div>
            <div
              className={cn(
                "flex min-h-[200px] flex-1 flex-col gap-2 overflow-y-auto p-2 transition-colors",
                isOver && canMove && "bg-[#6366F1]/8 ring-1 ring-inset ring-[#6366F1]/25",
              )}
            >
              {colTasks.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border/60 px-2 py-8 text-center text-[11px] text-muted-foreground">
                  Drop tasks here
                </p>
              ) : (
                colTasks.map((task, i) => (
                  <motion.div key={task.id} layout className="min-w-0">
                    <div
                      draggable={canMove}
                      onDragStart={(e) => onDragStart(e, task.id)}
                      onDragEnd={onDragEnd}
                      className={cn(
                        canMove && "cursor-grab active:cursor-grabbing",
                        draggingId === task.id && "opacity-60",
                      )}
                    >
                      <TaskCard
                        task={task}
                        index={i}
                        variant="compact"
                        onView={onOpenTask}
                        onDuplicate={onDuplicateTask}
                        onDelete={onDeleteTask}
                        isDuplicating={duplicatingTaskId === task.id}
                        isDeleting={deletingTaskId === task.id}
                      />
                    </div>
                  </motion.div>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
    </div>
  );
}
