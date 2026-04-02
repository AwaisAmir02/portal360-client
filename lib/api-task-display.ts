import type { ApiTaskPriority, ApiTaskRow } from "@/hooks/use-tasks-list";

/** True when due date is before today and task is not completed (matches Tasks “overdue” styling). */
export function isApiTaskOverdue(t: ApiTaskRow): boolean {
  if (t.status === "COMPLETED") return false;
  if (!t.dueDate) return false;
  const d = new Date(t.dueDate);
  const today = new Date();
  d.setHours(0, 0, 0, 0);
  today.setHours(0, 0, 0, 0);
  return d.getTime() < today.getTime();
}

/**
 * Labels + colors aligned with `TaskListView` / `TaskCard` (Portal tasks UI).
 * Wrapper: `rounded-full px-2 py-0.5 text-[10px] font-bold uppercase`.
 */
export function getApiTaskStatusPresentation(t: ApiTaskRow): { label: string; className: string } {
  if (isApiTaskOverdue(t)) {
    return {
      label: "Overdue",
      className: "bg-red-500/15 text-red-700 dark:text-red-300",
    };
  }
  switch (t.status) {
    case "COMPLETED":
      return {
        label: "Completed",
        className: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
      };
    case "IN_PROGRESS":
      return {
        label: "In progress",
        className: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
      };
    case "REVIEW":
      return {
        label: "Review",
        className: "bg-violet-500/15 text-violet-800 dark:text-violet-200",
      };
    case "TODO":
    default:
      return {
        label: "Pending",
        className: "bg-amber-500/15 text-amber-800 dark:text-amber-200",
      };
  }
}

/** Same mapping as `TaskCard` priority pills (API uses URGENT vs Portal “critical”). */
export function getApiTaskPriorityPresentation(p: ApiTaskPriority): { label: string; className: string } {
  const map: Record<ApiTaskPriority, { label: string; className: string }> = {
    URGENT: { label: "Critical", className: "bg-red-600 text-white" },
    HIGH: { label: "High", className: "bg-orange-500/90 text-white" },
    MEDIUM: { label: "Medium", className: "bg-sky-600/90 text-white" },
    LOW: { label: "Low", className: "bg-slate-500/80 text-white" },
  };
  return map[p] ?? map.LOW;
}
