import {
  AlertCircle,
  Bell,
  Building2,
  Calendar,
  CheckSquare,
  FileText,
  FolderOpen,
  ListTodo,
  Mail,
  MessageSquare,
  MousePointerClick,
  RefreshCw,
  UserPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

import type { WorkflowTriggerType } from "@/hooks/use-workflow-automation";

/** Neutral icon surface — single primary accent */
export const AUTOMATION_CHIP_CLASS =
  "border-border bg-muted/50 text-primary dark:bg-muted/40";

export type TriggerDef = {
  type: WorkflowTriggerType;
  label: string;
  description: string;
  icon: LucideIcon;
  category: "Tasks" | "Clients" | "Communication" | "System" | "CRM";
  color: string;
};

export type ConditionDef = {
  key: string;
  label: string;
  operators: string[];
  valueType: "text" | "select" | "number" | "date" | "boolean";
  options?: string[];
  placeholder?: string;
};

export type ActionDef = {
  key: string;
  label: string;
  description: string;
  icon: LucideIcon;
  category: "Tasks" | "CRM" | "Communication" | "Notifications" | "Clients";
  color: string;
};

export const TRIGGER_DEFS: TriggerDef[] = [
  {
    type: "MANUAL",
    label: "Manual Trigger",
    description: "Run manually by clicking a button",
    icon: MousePointerClick,
    category: "System",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    type: "TASK_CREATED",
    label: "Task Created",
    description: "When a new task is added to any worksheet",
    icon: ListTodo,
    category: "Tasks",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    type: "TASK_OVERDUE",
    label: "Task Overdue",
    description: "When a task passes its due date without completion",
    icon: AlertCircle,
    category: "Tasks",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    type: "TASK_STATUS_CHANGED",
    label: "Task Status Changed",
    description: "When a task status is updated",
    icon: RefreshCw,
    category: "Tasks",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    type: "CLIENT_ADDED",
    label: "New Client Added",
    description: "When a new client entity is created in CRM",
    icon: Building2,
    category: "Clients",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    type: "CLIENT_STATUS_CHANGED",
    label: "Client Status Changed",
    description: "When a CRM entity status is updated",
    icon: Building2,
    category: "Clients",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    type: "EMAIL_RECEIVED",
    label: "Email Received",
    description: "When a new email arrives in the email center",
    icon: Mail,
    category: "Communication",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    type: "MESSAGE_RECEIVED",
    label: "Chat Message Received",
    description: "When a new chat message is received",
    icon: MessageSquare,
    category: "Communication",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    type: "NOTE_ADDED",
    label: "Note Added",
    description: "When a note is added to any record",
    icon: FileText,
    category: "Communication",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    type: "CRM_ACTIVITY",
    label: "CRM Activity",
    description: "When a new activity is logged in the CRM timeline",
    icon: FolderOpen,
    category: "CRM",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    type: "REMINDER_TRIGGERED",
    label: "Reminder Triggered",
    description: "When a reminder fires at its scheduled time",
    icon: Bell,
    category: "System",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    type: "FOLLOWUP_CREATED",
    label: "Follow-up Created",
    description: "When a new follow-up is created for a client",
    icon: CheckSquare,
    category: "Clients",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    type: "SCHEDULED",
    label: "Scheduled",
    description: "Run on a time schedule (daily, weekly, etc.)",
    icon: Calendar,
    category: "System",
    color: AUTOMATION_CHIP_CLASS,
  },
];

/** Field / operator / value rows for the manual builder (maps to engine in `mapManualConditionsToEngine`). */
export const CONDITION_DEFS: ConditionDef[] = [
  {
    key: "email_keywords",
    label: "Email subject or body",
    operators: ["contains"],
    valueType: "text",
    placeholder: "invoice, payment, tax…",
  },
  {
    key: "email_sender",
    label: "Email from address",
    operators: ["contains", "equals"],
    valueType: "text",
    placeholder: "client@company.com",
  },
  {
    key: "email_from_client",
    label: "Email appears to be from a CRM client",
    operators: ["is"],
    valueType: "select",
    options: ["yes", "no"],
  },
  {
    key: "client_crm_status",
    label: "Client record status",
    operators: ["is", "is not"],
    valueType: "select",
    options: ["ACTIVE", "INACTIVE"],
  },
  {
    key: "client_entity_name",
    label: "Client / company name",
    operators: ["contains"],
    valueType: "text",
    placeholder: "Acme Pty Ltd",
  },
  {
    key: "task_priority",
    label: "Task priority",
    operators: ["is", "is not"],
    valueType: "select",
    options: ["LOW", "MEDIUM", "HIGH", "URGENT"],
  },
  {
    key: "task_status",
    label: "Task status",
    operators: ["is", "is not"],
    valueType: "select",
    options: ["TODO", "IN_PROGRESS", "IN_REVIEW", "DONE", "BLOCKED"],
  },
  {
    key: "worksheet_name",
    label: "Worksheet name",
    operators: ["contains"],
    valueType: "text",
    placeholder: "BAS, Payroll…",
  },
  {
    key: "message_contains",
    label: "Chat message text",
    operators: ["contains"],
    valueType: "text",
  },
  {
    key: "file_type",
    label: "File type / extension",
    operators: ["contains"],
    valueType: "text",
    placeholder: ".pdf, application/pdf…",
  },
  {
    key: "has_attachment",
    label: "Email has attachment",
    operators: ["is"],
    valueType: "select",
    options: ["yes", "no"],
  },
  {
    key: "assigned_user",
    label: "Assigned user (email or name)",
    operators: ["contains"],
    valueType: "text",
  },
  {
    key: "date_time_note",
    label: "Date / time note",
    operators: ["contains"],
    valueType: "text",
    placeholder: "Future: schedule rules",
  },
];

/**
 * Actions backed by the workflow engine (`executeNode`). Labels match accountant-friendly wording.
 * Keys must stay aligned with backend `workflow-automation.service` action handlers.
 */
export const ACTION_DEFS: ActionDef[] = [
  {
    key: "create_task",
    label: "Create task",
    description: "Add a task to a worksheet",
    icon: ListTodo,
    category: "Tasks",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    key: "create_crm_note",
    label: "Create CRM note",
    description: "Log a note on the client timeline",
    icon: FileText,
    category: "CRM",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    key: "create_contact",
    label: "Create contact",
    description: "Add a person to CRM and link them to an entity",
    icon: UserPlus,
    category: "CRM",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    key: "create_client_record",
    label: "Create client record",
    description: "Create a client group/household record",
    icon: Users,
    category: "Clients",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    key: "create_worksheet",
    label: "Create worksheet",
    description: "Spin up a new worksheet/board",
    icon: FolderOpen,
    category: "Tasks",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    key: "create_entity",
    label: "Create CRM entity",
    description: "Create or match a client / lead record",
    icon: Building2,
    category: "CRM",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    key: "send_email",
    label: "Send or draft email",
    description: "Compose email (sent via your connected mailbox)",
    icon: Mail,
    category: "Communication",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    key: "send_chat_message",
    label: "Schedule / post team message",
    description: "Post to an internal chat channel",
    icon: MessageSquare,
    category: "Communication",
    color: AUTOMATION_CHIP_CLASS,
  },
  {
    key: "schedule_meeting",
    label: "Create meeting",
    description: "Put time on the calendar",
    icon: Calendar,
    category: "Communication",
    color: AUTOMATION_CHIP_CLASS,
  },
];

export const TRIGGER_LABEL: Record<WorkflowTriggerType, string> = Object.fromEntries(
  TRIGGER_DEFS.map((t) => [t.type, t.label]),
) as Record<WorkflowTriggerType, string>;

export const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; dot: string }
> = {
  ACTIVE: {
    label: "Active",
    color:
      "border border-emerald-200/80 bg-emerald-500/10 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-200",
    dot: "bg-emerald-500",
  },
  PAUSED: {
    label: "Paused",
    color:
      "border border-amber-200/80 bg-amber-500/10 text-amber-900 dark:border-amber-500/25 dark:bg-amber-500/15 dark:text-amber-100",
    dot: "bg-amber-500",
  },
  DRAFT: {
    label: "Draft",
    color:
      "border border-border bg-muted text-muted-foreground dark:bg-muted/80",
    dot: "bg-muted-foreground",
  },
  ARCHIVED: {
    label: "Archived",
    color:
      "border border-border bg-muted/60 text-muted-foreground",
    dot: "bg-muted-foreground",
  },
  FAILED: {
    label: "Failed",
    color:
      "border border-red-200/80 bg-red-500/10 text-red-800 dark:border-red-500/30 dark:bg-red-500/12 dark:text-red-200",
    dot: "bg-red-500",
  },
};

export const RUN_STATUS_CONFIG: Record<
  string,
  { label: string; color: string }
> = {
  SUCCEEDED: {
    label: "Succeeded",
    color:
      "text-emerald-700 bg-emerald-500/10 border border-emerald-200/70 dark:text-emerald-200 dark:bg-emerald-500/12 dark:border-emerald-500/25",
  },
  FAILED: {
    label: "Failed",
    color:
      "text-red-700 bg-red-500/10 border border-red-200/70 dark:text-red-200 dark:bg-red-500/12 dark:border-red-500/25",
  },
  RUNNING: {
    label: "Running",
    color:
      "text-primary bg-primary/10 border border-primary/25 dark:text-primary-foreground/90",
  },
  PENDING: {
    label: "Pending",
    color:
      "text-muted-foreground bg-muted border border-border",
  },
};
