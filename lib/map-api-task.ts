import type { ApiTaskRow } from "@/hooks/use-tasks-list";
import type { PortalTask, TaskPriority, TaskStatus } from "@/components/tasks/task-types";

function mapStatus(s: ApiTaskRow["status"]): TaskStatus {
  if (s === "COMPLETED") return "completed";
  if (s === "TODO") return "pending";
  if (s === "REVIEW") return "review";
  return "in_progress";
}

function mapPriority(p: ApiTaskRow["priority"]): TaskPriority {
  switch (p) {
    case "URGENT":
      return "critical";
    case "HIGH":
      return "high";
    case "LOW":
      return "low";
    default:
      return "medium";
  }
}

export function mapApiTaskToPortal(t: ApiTaskRow): PortalTask {
  const now = new Date();
  const due = t.dueDate ? new Date(t.dueDate) : null;
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);

  let status = mapStatus(t.status);
  let daysOffset = 0;
  let dueLabel = "—";

  if (due) {
    const d0 = new Date(due);
    d0.setHours(0, 0, 0, 0);
    daysOffset = Math.round(
      (d0.getTime() - startOfToday.getTime()) / (24 * 3600 * 1000),
    );
    dueLabel =
      daysOffset === 0
        ? "Today"
        : daysOffset > 0
          ? `In ${daysOffset}d`
          : `${Math.abs(daysOffset)}d overdue`;
    if (
      t.status !== "COMPLETED" &&
      due < now
    ) {
      status = "overdue";
    }
  }

  const created = new Date(t.createdAt);
  const createdDaysAgo = Math.max(
    0,
    Math.floor((now.getTime() - created.getTime()) / (24 * 3600 * 1000)),
  );

  const names =
    t.assignees?.map((a) => {
      const u = a.user;
      return (
        u.fullName ||
        [u.firstName, u.lastName].filter(Boolean).join(" ") ||
        u.email ||
        "Member"
      );
    }) ?? [];

  // Check if this task is part of a recurring setup
  const isRecurring = !!(
    t.isRecurring || 
    t.seriesId ||
    (t.recurrenceRule && 
     (typeof t.recurrenceRule === 'object' && 
      ((t.recurrenceRule as any)?.isRecurringTemplate || 
       (t.recurrenceRule as any)?.isRecurringInstance)))
  );

  return {
    id: t.id,
    code: `TSK-${t.id.slice(0, 8).toUpperCase()}`,
    title: t.title,
    description: t.description?.trim() || undefined,
    status,
    priority: mapPriority(t.priority),
    dueLabel,
    dueDate: t.dueDate ?? null,
    worksheet: t.worksheet?.name ?? "Worksheet",
    createdDaysAgo,
    daysOffset,
    assignees: names.length ? names : undefined,
    isRecurring,
    seriesId: t.seriesId,
    occurrenceDate: t.occurrenceDate,
    isMaterialized: (t as any).isMaterialized ?? true,
    apiStatus: t.status,
    customStatusId: t.customStatusId ?? null,
    customStatus: t.customStatus ?? null,
    tags: t.tags ?? [],
  };
}
