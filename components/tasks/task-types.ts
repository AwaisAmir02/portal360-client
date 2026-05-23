export type TaskStatus =
  | "completed"
  | "in_progress"
  | "pending"
  | "review"
  | "overdue";

export type TaskPriority = "critical" | "high" | "medium" | "low" | "none";

export type PortalTask = {
  id: string;
  code: string;
  title: string;
  /** Short preview from API description */
  description?: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  dueLabel: string;
  dueDate?: string | null;
  worksheet: string;
  createdDaysAgo: number;
  /** Positive = days until due; negative = overdue by that many days */
  daysOffset: number;
  progress?: number;
  assignees?: string[];
  /** True if this task is part of a recurring setup (template or instance) */
  isRecurring?: boolean;
  seriesId?: string | null;
  occurrenceDate?: string | null;
  /** True if this task row is a real DB row (materialized) or a virtual occurrence */
  isMaterialized?: boolean | null;
  /** Raw API status before UI-only overdue remap. */
  apiStatus?: "TODO" | "IN_PROGRESS" | "REVIEW" | "COMPLETED";
  customStatusId?: string | null;
  customStatus?: {
    id: string;
    name: string;
    color: string;
    awaitingClientApproval: boolean;
    awaitingInternalApproval: boolean;
  } | null;
  tags?: Array<{
    tagId: string;
    tag?: {
      id: string;
      name: string;
      color: string;
    };
  }>;
};
