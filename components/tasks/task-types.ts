export type TaskStatus = "completed" | "in_progress" | "pending" | "overdue";

export type TaskPriority = "critical" | "high" | "medium" | "low" | "none";

export type PortalTask = {
  id: string;
  code: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  dueLabel: string;
  worksheet: string;
  createdDaysAgo: number;
  /** Positive = days until due; negative = overdue by that many days */
  daysOffset: number;
  progress?: number;
  assignees?: string[];
};
