import type { ComponentType } from "react";

import { Building2, FolderOpen, ListTodo, Mail, MessageSquareText, MousePointerClick, Sparkles, Workflow } from "lucide-react";

import type { WorkflowAutomation, WorkflowNode, WorkflowTriggerType } from "@/hooks/use-workflow-automation";

export type DraftState = {
  workflowId?: string;
  name: string;
  description: string;
  triggerType: WorkflowTriggerType;
  status: "DRAFT" | "ACTIVE" | "PAUSED";
  sourcePrompt?: string;
};

export type PromptTriggerMode = "AUTO" | WorkflowTriggerType;
export type ActionCategory = "Communication" | "CRM" | "Workspace";
export type BuilderNodeKind = "trigger" | "action";
export type BuilderNodeIcon =
  | "trigger-manual"
  | "trigger-task"
  | "send-chat"
  | "send-email"
  | "create-task"
  | "create-entity"
  | "create-worksheet";

export type TriggerTemplate = {
  label: string;
  triggerType: WorkflowTriggerType;
  summary: string;
  icon: ComponentType<{ className?: string }>;
  iconKey: BuilderNodeIcon;
};

export type ActionTemplate = {
  label: string;
  actionKey: NonNullable<WorkflowNode["actionKey"]>;
  summary: string;
  icon: ComponentType<{ className?: string }>;
  iconKey: BuilderNodeIcon;
  category: ActionCategory;
  connectorLabel: string;
  defaultConfig: Record<string, unknown>;
};

export type FlowNodeData = {
  kind: BuilderNodeKind;
  iconKey: BuilderNodeIcon;
  title: string;
  summary: string;
  connectorLabel?: string;
  actionKey?: NonNullable<WorkflowNode["actionKey"]>;
  triggerType?: WorkflowTriggerType;
  config: Record<string, unknown>;
};

export type FlowEdgeData = {
  label?: string;
};

export type TemplatePayload =
  | { kind: "trigger"; triggerType: WorkflowTriggerType }
  | { kind: "action"; actionKey: NonNullable<WorkflowNode["actionKey"]> };

export const NODE_ICONS: Record<BuilderNodeIcon, ComponentType<{ className?: string }>> =
  {
    "trigger-manual": MousePointerClick,
    "trigger-task": Workflow,
    "send-chat": MessageSquareText,
    "send-email": Mail,
    "create-task": ListTodo,
    "create-entity": Building2,
    "create-worksheet": FolderOpen,
  };

export const TRIGGER_TEMPLATES: TriggerTemplate[] = [
  {
    label: "Manual Trigger",
    triggerType: "MANUAL",
    summary: "Run this flow on demand from the workspace.",
    icon: MousePointerClick,
    iconKey: "trigger-manual",
  },
  {
    label: "Task Created",
    triggerType: "TASK_CREATED",
    summary: "Fire automatically when a new task is created.",
    icon: Workflow,
    iconKey: "trigger-task",
  },
];

export const ACTION_TEMPLATES: ActionTemplate[] = [
  {
    label: "Send Team Chat",
    actionKey: "send_chat_message",
    summary: "Post a workspace message to the chat room.",
    icon: MessageSquareText,
    iconKey: "send-chat",
    category: "Communication",
    connectorLabel: "Portal Chat",
    defaultConfig: {
      roomKey: "general",
      body: "Automation triggered from Portal360.",
    },
  },
  {
    label: "Send Email",
    actionKey: "send_email",
    summary: "Send an email through connected Gmail or Outlook.",
    icon: Mail,
    iconKey: "send-email",
    category: "Communication",
    connectorLabel: "Gmail / Outlook",
    defaultConfig: {
      to: "",
      subject: "Portal360 automation update",
      bodyText: "Automation completed successfully.",
    },
  },
  {
    label: "Create Task",
    actionKey: "create_task",
    summary: "Create a follow-up task inside a worksheet.",
    icon: ListTodo,
    iconKey: "create-task",
    category: "Workspace",
    connectorLabel: "Tasks",
    defaultConfig: {
      title: "Follow-up task",
      worksheetName: "",
      description: "",
    },
  },
  {
    label: "Create Entity",
    actionKey: "create_entity",
    summary: "Create a CRM entity record for a client.",
    icon: Building2,
    iconKey: "create-entity",
    category: "CRM",
    connectorLabel: "CRM",
    defaultConfig: {
      entityName: "New entity",
      email: "",
      phone: "",
      companyCategory: "General",
    },
  },
  {
    label: "Create Worksheet",
    actionKey: "create_worksheet",
    summary: "Create a worksheet in the current workspace.",
    icon: FolderOpen,
    iconKey: "create-worksheet",
    category: "Workspace",
    connectorLabel: "Worksheets",
    defaultConfig: {
      name: "New worksheet",
      description: "",
    },
  },
];

export const ACTION_CATEGORY_ORDER: ActionCategory[] = ["Communication", "CRM", "Workspace"];

export function safeJson(value: unknown) {
  try {
    return JSON.stringify(value ?? {}, null, 2);
  } catch {
    return "{}";
  }
}

export function normalizeDraftStatus(
  value: WorkflowAutomation["status"] | DraftState["status"] | undefined,
): DraftState["status"] {
  return value === "ACTIVE" || value === "PAUSED" ? value : "DRAFT";
}

export function defaultId(prefix: string) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2, 10)}`;
}

export function getTemplateIcon(iconKey: BuilderNodeIcon) {
  return NODE_ICONS[iconKey] ?? Sparkles;
}

export function getTriggerTemplate(triggerType: WorkflowTriggerType) {
  return (
    TRIGGER_TEMPLATES.find((item) => item.triggerType === triggerType) ??
    TRIGGER_TEMPLATES[0]
  );
}

export function getActionTemplate(actionKey?: string) {
  return ACTION_TEMPLATES.find((item) => item.actionKey === actionKey) ?? null;
}

export function stripInternalConfig(config: Record<string, unknown> | undefined) {
  const next = { ...(config ?? {}) };
  delete next.__ui;
  return next;
}
