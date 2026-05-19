"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import type { PortalTask, TaskStatus as PortalTaskStatus } from "@/components/tasks/task-types";
import { TaskCard } from "@/components/tasks/TaskCard";
import type { ApiTaskStatus } from "@/hooks/use-tasks-list";
import type { TaskStatus as CustomTaskStatus } from "@/hooks/use-task-statuses";
import { apiErrorMessage } from "@/lib/api-client";

const BUILTIN_COLUMNS: Array<{
  id: PortalTaskStatus;
  label: string;
  hint: string;
}> = [
    { id: "pending", label: "To do", hint: "TODO" },
    { id: "in_progress", label: "In progress", hint: "IN_PROGRESS" },
    { id: "review", label: "Review", hint: "REVIEW" },
    { id: "completed", label: "Done", hint: "COMPLETED" },
  ];

type BuiltinColumnId = PortalTaskStatus;
type KanbanColumn = {
  id: string;
  label: string;
  hint: string;
  color?: string;
  kind: "builtin" | "custom";
};

function buildPatchForBuiltinColumn(
  task: PortalTask,
  target: BuiltinColumnId,
  adjustDueDate: boolean,
): Partial<{ status: ApiTaskStatus; dueDate: string }> {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(12, 0, 0, 0);
  const wasOverdue = task.status === "overdue";

  if (target === "completed") {
    return { status: "COMPLETED" };
  }
  if (target === "pending") {
    const patch: { status: ApiTaskStatus; dueDate?: string } = { status: "TODO" };
    if (wasOverdue && adjustDueDate) patch.dueDate = tomorrow.toISOString();
    return patch;
  }
  if (target === "in_progress") {
    const patch: { status: ApiTaskStatus; dueDate?: string } = { status: "IN_PROGRESS" };
    if (wasOverdue && adjustDueDate) patch.dueDate = tomorrow.toISOString();
    return patch;
  }
  const patch: { status: ApiTaskStatus; dueDate?: string } = { status: "REVIEW" };
  if (wasOverdue && adjustDueDate) patch.dueDate = tomorrow.toISOString();
  return patch;
}

function normalizeStatusName(name: string) {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, " ");
}

function findFallbackCustomStatus(
  task: PortalTask,
  customStatuses: CustomTaskStatus[],
): CustomTaskStatus | null {
  const normalized = customStatuses.map((status) => ({
    status,
    key: normalizeStatusName(status.name),
  }));

  const findByMatchers = (matchers: string[]) =>
    normalized.find(({ key }) => matchers.some((matcher) => key.includes(matcher)))?.status ?? null;

  switch (task.apiStatus) {
    case "COMPLETED":
      return findByMatchers(["done", "completed", "complete"]);
    case "REVIEW":
      return findByMatchers(["review", "approval"]);
    case "IN_PROGRESS":
      return findByMatchers(["in progress", "progress", "active"]);
    case "TODO":
    default:
      return (
        findByMatchers(["pending", "not started", "todo", "to do"]) ??
        customStatuses[0] ??
        null
      );
  }
}

function resolveTaskColumnId(
  task: PortalTask,
  customStatuses: CustomTaskStatus[],
): string {
  if (customStatuses.length === 0) {
    return task.status === "overdue" ? "pending" : task.status;
  }

  if (task.customStatusId && customStatuses.some((status) => status.id === task.customStatusId)) {
    return task.customStatusId;
  }

  return findFallbackCustomStatus(task, customStatuses)?.id ?? customStatuses[0]?.id ?? "pending";
}

export function TaskKanbanView({
  tasks,
  customStatuses = [],
  canMove,
  adjustDueDateOnStatusMove = true,
  onOpenTask,
  onDuplicateTask,
  onDeleteTask,
  duplicatingTaskId,
  deletingTaskId,
  updateTask,
  transitionTaskStatus,
}: {
  tasks: PortalTask[];
  customStatuses?: CustomTaskStatus[];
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
  transitionTaskStatus?: {
    mutateAsync: (args: { taskId: string; customStatusId: string; comment?: string }) => Promise<unknown>;
    isPending: boolean;
  };
}) {
  const [draggingId, setDraggingId] = React.useState<string | null>(null);
  const [dropTarget, setDropTarget] = React.useState<string | null>(null);
  const [moveError, setMoveError] = React.useState<string | null>(null);

  const columns = React.useMemo<KanbanColumn[]>(
    () =>
      customStatuses.length > 0
        ? customStatuses.map((status) => ({
          id: status.id,
          label: status.name,
          hint: status.awaitingClientApproval
            ? "Client approval"
            : status.awaitingInternalApproval
              ? "Internal approval"
              : `#${status.color.replace(/^#/, "")}`,
          color: status.color,
          kind: "custom",
        }))
        : BUILTIN_COLUMNS.map((column) => ({
          ...column,
          id: column.id,
          kind: "builtin" as const,
        })),
    [customStatuses],
  );

  const byColumn = React.useMemo(() => {
    const map = new Map<string, PortalTask[]>();
    for (const column of columns) map.set(column.id, []);
    for (const task of tasks) {
      const columnId = resolveTaskColumnId(task, customStatuses);
      const list = map.get(columnId);
      if (list) list.push(task);
    }
    return map;
  }, [columns, customStatuses, tasks]);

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

  const onColumnDragOver = (e: React.DragEvent, columnId: string) => {
    if (!canMove) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setDropTarget(columnId);
  };

  const onColumnDragLeave = () => {
    setDropTarget(null);
  };

  const onColumnDrop = (e: React.DragEvent, column: KanbanColumn) => {
    e.preventDefault();
    setDropTarget(null);
    if (!canMove) return;

    const taskId = e.dataTransfer.getData("text/task-id");
    if (!taskId) return;

    const task = tasks.find((item) => item.id === taskId);
    if (!task) {
      setDraggingId(null);
      return;
    }

    if (resolveTaskColumnId(task, customStatuses) === column.id) {
      setDraggingId(null);
      return;
    }

    setMoveError(null);

    const movePromise =
      column.kind === "custom"
        ? transitionTaskStatus?.mutateAsync({
          taskId: task.id,
          customStatusId: column.id,
        })
        : updateTask.mutateAsync({
          id: task.id,
          patch: buildPatchForBuiltinColumn(
            task,
            column.id as BuiltinColumnId,
            adjustDueDateOnStatusMove,
          ),
        });

    if (!movePromise) {
      setMoveError("This board status cannot be updated from kanban.");
      setDraggingId(null);
      return;
    }

    void movePromise
      .catch((error: unknown) => {
        setMoveError(apiErrorMessage(error));
      })
      .finally(() => setDraggingId(null));
  };

  const isMutating = updateTask.isPending || Boolean(transitionTaskStatus?.isPending);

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
        {columns.map((column) => {
          const columnTasks = byColumn.get(column.id) ?? [];
          const isOver = dropTarget === column.id;
          const headerStyle = column.color
            ? {
              backgroundColor: `${column.color}14`,
              borderColor: `${column.color}33`,
            }
            : undefined;

          return (
            <div
              key={column.id}
              className="flex w-[min(100vw-2rem,320px)] shrink-0 flex-col rounded-2xl border border-border/60 bg-muted/20 dark:border-white/10 dark:bg-neutral-900/50"
              onDragOver={(e) => onColumnDragOver(e, column.id)}
              onDragLeave={onColumnDragLeave}
              onDrop={(e) => onColumnDrop(e, column)}
            >
              <div
                className="border-b border-border/50 px-3 py-2.5 dark:border-white/10"
                style={headerStyle}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    {column.color ? (
                      <span
                        className="size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: column.color }}
                      />
                    ) : null}
                    <p className="truncate text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                      {column.label}
                    </p>
                  </div>
                  <span className="rounded-full bg-background/80 px-2 py-0.5 text-[11px] font-semibold tabular-nums dark:bg-neutral-800">
                    {columnTasks.length}
                  </span>
                </div>
                <p className="mt-0.5 text-[10px] text-muted-foreground/80">{column.hint}</p>
              </div>
              <div
                className={cn(
                  "flex min-h-[200px] flex-1 flex-col gap-2 overflow-y-auto p-2 transition-colors",
                  isOver && canMove && "bg-[#6366F1]/8 ring-1 ring-inset ring-[#6366F1]/25",
                  isMutating && "opacity-95",
                )}
              >
                {columnTasks.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-border/60 px-2 py-8 text-center text-[11px] text-muted-foreground">
                    Drop tasks here
                  </p>
                ) : (
                  columnTasks.map((task, index) => (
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
                          index={index}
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
