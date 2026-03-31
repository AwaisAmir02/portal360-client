import type { PortalTask } from "@/components/tasks/task-types";

export function taskKpis(tasks: PortalTask[]) {
  const total = tasks.length;
  const inProgress = tasks.filter((t) => t.status === "in_progress").length;
  const review = tasks.filter((t) => t.status === "review").length;
  const completed = tasks.filter((t) => t.status === "completed").length;
  const pending = tasks.filter((t) => t.status === "pending").length;
  const overdue = tasks.filter((t) => t.status === "overdue").length;
  return { total, inProgress, review, completed, pending, overdue };
}
