"use client";

import * as React from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Bot,
  Building2,
  FolderOpen,
  ListTodo,
  Mail,
  MessageSquareText,
  MousePointerClick,
  Play,
  Plus,
  Sparkles,
  Trash2,
  Workflow,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { useWorksheetsListQuery } from "@/hooks/use-worksheets-list";
import {
  type CreateWorkflowPayload,
  type WorkflowAutomation,
  type WorkflowNode,
  type WorkflowTriggerType,
  useArchiveWorkflowMutation,
  useCreateWorkflowMutation,
  useGenerateWorkflowDraftMutation,
  useRunSavedWorkflowMutation,
  useRunWorkflowPromptMutation,
  useUpdateWorkflowMutation,
  useWorkflowAutomationsQuery,
} from "@/hooks/use-workflow-automation";
import { useAiAssistantStatusQuery } from "@/hooks/use-ai-assistant";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type DraftState = {
  workflowId?: string;
  name: string;
  description: string;
  triggerType: WorkflowTriggerType;
  status: "DRAFT" | "ACTIVE" | "PAUSED";
  sourcePrompt?: string;
  nodes: WorkflowNode[];
};

type PromptTriggerMode = "AUTO" | WorkflowTriggerType;
type BuilderMode = "prompt" | "manual";
type ActionCategory = "Communication" | "CRM" | "Workspace";

type TriggerTemplate = {
  label: string;
  triggerType: WorkflowTriggerType;
  summary: string;
  icon: React.ComponentType<{ className?: string }>;
};

type ActionTemplate = {
  label: string;
  actionKey: NonNullable<WorkflowNode["actionKey"]>;
  summary: string;
  icon: React.ComponentType<{ className?: string }>;
  category: ActionCategory;
  connectorLabel: string;
  defaultConfig: Record<string, unknown>;
};

const TRIGGER_TEMPLATES: TriggerTemplate[] = [
  {
    label: "Manual Trigger",
    triggerType: "MANUAL",
    summary: "Run this flow on demand from the workspace.",
    icon: MousePointerClick,
  },
  {
    label: "Task Created",
    triggerType: "TASK_CREATED",
    summary: "Fire automatically when a new task is created.",
    icon: Workflow,
  },
];

const ACTION_TEMPLATES: ActionTemplate[] = [
  {
    label: "Send Team Chat",
    actionKey: "send_chat_message",
    summary: "Post a workspace message to the chat room.",
    icon: MessageSquareText,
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
    category: "Workspace",
    connectorLabel: "Worksheets",
    defaultConfig: {
      name: "New worksheet",
      description: "",
    },
  },
];

const ACTION_CATEGORY_ORDER: ActionCategory[] = [
  "Communication",
  "CRM",
  "Workspace",
];

function prettyJson(value: unknown) {
  try {
    return JSON.stringify(value ?? {}, null, 2);
  } catch {
    return "{}";
  }
}

function normalizeDraftStatus(
  value: WorkflowAutomation["status"] | DraftState["status"] | undefined,
): DraftState["status"] {
  return value === "ACTIVE" || value === "PAUSED" ? value : "DRAFT";
}

function createTriggerNode(triggerType: WorkflowTriggerType): WorkflowNode {
  const template =
    TRIGGER_TEMPLATES.find((item) => item.triggerType === triggerType) ??
    TRIGGER_TEMPLATES[0];
  return {
    id: "trigger-1",
    type: "trigger",
    label: template.label,
    order: 0,
  };
}

function createActionNode(template: ActionTemplate, order: number): WorkflowNode {
  return {
    id: `action-${Math.random().toString(36).slice(2, 8)}`,
    type: "action",
    label: template.label,
    actionKey: template.actionKey,
    config: structuredClone(template.defaultConfig),
    order,
  };
}

function makeDefaultDraft(): DraftState {
  const triggerNode = createTriggerNode("MANUAL");
  const firstAction = createActionNode(ACTION_TEMPLATES[0], 1);
  return {
    name: "",
    description: "",
    triggerType: "MANUAL",
    status: "DRAFT",
    nodes: [triggerNode, firstAction],
  };
}

function toDraft(workflow: WorkflowAutomation): DraftState {
  const nodes =
    workflow.nodes?.length && workflow.nodes[0]?.type === "trigger"
      ? workflow.nodes
      : [createTriggerNode(workflow.triggerType), ...(workflow.nodes ?? [])];
  return {
    workflowId: workflow.id,
    name: workflow.name,
    description: workflow.description || "",
    triggerType: workflow.triggerType,
    status: normalizeDraftStatus(workflow.status),
    sourcePrompt: workflow.sourcePrompt || undefined,
    nodes,
  };
}

function actionTemplateForKey(actionKey?: string) {
  return ACTION_TEMPLATES.find((item) => item.actionKey === actionKey) ?? null;
}

function triggerTemplateForType(triggerType: WorkflowTriggerType) {
  return (
    TRIGGER_TEMPLATES.find((item) => item.triggerType === triggerType) ??
    TRIGGER_TEMPLATES[0]
  );
}

function nodeMeta(node: WorkflowNode, triggerType: WorkflowTriggerType) {
  if (node.type === "trigger") {
    return triggerTemplateForType(triggerType);
  }
  return actionTemplateForKey(node.actionKey ?? undefined);
}

function nodeSummary(node: WorkflowNode, triggerType: WorkflowTriggerType) {
  if (node.type === "trigger") {
    return triggerTemplateForType(triggerType).summary;
  }
  const config = node.config ?? {};
  const keys = Object.entries(config)
    .filter(([, value]) => value !== null && value !== undefined && String(value).trim() !== "")
    .slice(0, 2)
    .map(([key, value]) => `${key}: ${String(value)}`);
  if (keys.length) return keys.join(" · ");
  return actionTemplateForKey(node.actionKey ?? undefined)?.summary ?? "Action node";
}

function reorderNodes(nodes: WorkflowNode[]) {
  return nodes.map((node, index) => ({ ...node, order: index }));
}

export function AutomationWorkbench() {
  const workflowsQuery = useWorkflowAutomationsQuery();
  const aiStatusQuery = useAiAssistantStatusQuery();
  const createWorkflow = useCreateWorkflowMutation();
  const updateWorkflow = useUpdateWorkflowMutation();
  const archiveWorkflow = useArchiveWorkflowMutation();
  const runPrompt = useRunWorkflowPromptMutation();
  const generateDraft = useGenerateWorkflowDraftMutation();
  const runSavedWorkflow = useRunSavedWorkflowMutation();

  const workflows = React.useMemo(
    () => workflowsQuery.data ?? [],
    [workflowsQuery.data],
  );
  const [selectedWorkflowId, setSelectedWorkflowId] = React.useState<string | null>(
    null,
  );
  const [selectedNodeId, setSelectedNodeId] = React.useState<string>("trigger-1");
  const [builderMode, setBuilderMode] = React.useState<BuilderMode>("prompt");
  const [prompt, setPrompt] = React.useState("");
  /** When set, prompt-run create_task targets this worksheet ("this sheet"). */
  const [promptTargetWorksheetId, setPromptTargetWorksheetId] = React.useState("");
  const { data: worksheetsForPrompt = [] } = useWorksheetsListQuery();
  const [promptTrigger, setPromptTrigger] = React.useState<PromptTriggerMode>("AUTO");
  const [draft, setDraft] = React.useState<DraftState>(makeDefaultDraft);
  const [configText, setConfigText] = React.useState("{}");
  const [configError, setConfigError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<Record<string, unknown> | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const [actionPickerAfterIndex, setActionPickerAfterIndex] = React.useState<number | null>(null);
  const modeTabs: { id: BuilderMode; label: string; summary: string; icon: React.ComponentType<{ className?: string }> }[] = [
    {
      id: "prompt",
      label: "Copilot Prompt",
      summary: "Describe the flow in plain text and run instantly.",
      icon: Sparkles,
    },
    {
      id: "manual",
      label: "Flow Designer",
      summary: "Configure trigger and every action step manually.",
      icon: Workflow,
    },
  ];

  React.useEffect(() => {
    if (!promptTargetWorksheetId && worksheetsForPrompt.length === 1) {
      setPromptTargetWorksheetId(worksheetsForPrompt[0].id);
    }
  }, [worksheetsForPrompt, promptTargetWorksheetId]);

  React.useEffect(() => {
    if (!workflows.length) {
      setSelectedWorkflowId(null);
      return;
    }
    if (
      !selectedWorkflowId ||
      !workflows.some((item) => item.id === selectedWorkflowId)
    ) {
      setSelectedWorkflowId(workflows[0].id);
    }
  }, [selectedWorkflowId, workflows]);

  React.useEffect(() => {
    if (!selectedWorkflowId) return;
    const active = workflows.find((item) => item.id === selectedWorkflowId);
    if (!active) return;
    const nextDraft = toDraft(active);
    setDraft(nextDraft);
    setSelectedNodeId(nextDraft.nodes[0]?.id ?? "trigger-1");
    setActionPickerAfterIndex(null);
  }, [selectedWorkflowId, workflows]);

  React.useEffect(() => {
    if (builderMode !== "manual") {
      setActionPickerAfterIndex(null);
    }
  }, [builderMode]);

  const selectedWorkflow =
    workflows.find((item) => item.id === selectedWorkflowId) ?? null;
  const selectedNode =
    draft.nodes.find((node) => node.id === selectedNodeId) ?? draft.nodes[0];
  const selectedNodeIndex = Math.max(
    0,
    draft.nodes.findIndex((node) => node.id === selectedNode?.id),
  );

  React.useEffect(() => {
    setConfigText(prettyJson(selectedNode?.config ?? {}));
    setConfigError(null);
  }, [selectedNode?.id, selectedNode?.config]);

  const saveDraft = React.useCallback(async () => {
    setFeedback(null);
    setResult(null);
    const orderedNodes = reorderNodes(draft.nodes);
    const payload: CreateWorkflowPayload = {
      name: draft.name.trim() || "Untitled automation",
      description: draft.description.trim() || undefined,
      status: draft.status,
      triggerType: draft.triggerType,
      sourcePrompt: draft.sourcePrompt,
      nodes: orderedNodes,
      edges: orderedNodes.slice(1).map((node, index) => ({
        id: `edge-${index + 1}`,
        source: index === 0 ? orderedNodes[0]?.id || "trigger-1" : orderedNodes[index].id,
        target: node.id,
        label: "next",
      })),
    };
    try {
      if (draft.workflowId) {
        await updateWorkflow.mutateAsync({
          workflowId: draft.workflowId,
          body: payload,
        });
        setFeedback("Workflow updated.");
      } else {
        const created = await createWorkflow.mutateAsync(payload);
        setSelectedWorkflowId(created.id);
        setFeedback("Workflow saved.");
      }
    } catch (error) {
      setFeedback(apiErrorMessage(error));
    }
  }, [createWorkflow, draft, updateWorkflow]);

  const applyTriggerTemplate = React.useCallback((triggerType: WorkflowTriggerType) => {
    const triggerNode = createTriggerNode(triggerType);
    setDraft((prev) => {
      const remaining = prev.nodes.filter((node) => node.type !== "trigger");
      return {
        ...prev,
        triggerType,
        nodes: reorderNodes([triggerNode, ...remaining]),
      };
    });
    setSelectedNodeId(triggerNode.id);
  }, []);

  const insertActionNode = React.useCallback((template: ActionTemplate, insertAtIndex: number) => {
    setDraft((prev) => {
      const nextNode = createActionNode(template, prev.nodes.length);
      const clampedIndex = Math.max(1, Math.min(insertAtIndex, prev.nodes.length));
      const nextNodes = [...prev.nodes];
      nextNodes.splice(clampedIndex, 0, nextNode);
      setSelectedNodeId(nextNode.id);
      return {
        ...prev,
        nodes: reorderNodes(nextNodes),
      };
    });
    setActionPickerAfterIndex(null);
  }, []);

  const addActionNode = React.useCallback((template: ActionTemplate) => {
    insertActionNode(template, Number.MAX_SAFE_INTEGER);
  }, [insertActionNode]);

  const updateNode = React.useCallback(
    (nodeId: string, patch: Partial<WorkflowNode>) => {
      setDraft((prev) => ({
        ...prev,
        nodes: prev.nodes.map((node) =>
          node.id === nodeId ? { ...node, ...patch } : node,
        ),
      }));
    },
    [],
  );

  const applyConfigText = React.useCallback(() => {
    if (!selectedNode || selectedNode.type !== "action") return;
    try {
      const parsed = JSON.parse(configText) as Record<string, unknown>;
      updateNode(selectedNode.id, { config: parsed });
      setConfigError(null);
    } catch {
      setConfigError("Invalid JSON. Fix the config before saving.");
    }
  }, [configText, selectedNode, updateNode]);

  const moveNode = React.useCallback((nodeId: string, direction: "up" | "down") => {
    setDraft((prev) => {
      const currentIndex = prev.nodes.findIndex((node) => node.id === nodeId);
      if (currentIndex < 0) return prev;
      const node = prev.nodes[currentIndex];
      if (!node || node.type !== "action") return prev;
      const nextIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
      if (currentIndex <= 1 && direction === "up") return prev;
      if (nextIndex < 1 || nextIndex >= prev.nodes.length) return prev;
      const nextNodes = [...prev.nodes];
      const [removed] = nextNodes.splice(currentIndex, 1);
      nextNodes.splice(nextIndex, 0, removed);
      return {
        ...prev,
        nodes: reorderNodes(nextNodes),
      };
    });
    setSelectedNodeId(nodeId);
  }, []);

  const removeNode = React.useCallback((nodeId: string) => {
    setDraft((prev) => {
      const target = prev.nodes.find((node) => node.id === nodeId);
      if (!target || target.type !== "action") return prev;
      const nextNodes = reorderNodes(prev.nodes.filter((node) => node.id !== nodeId));
      setSelectedNodeId(nextNodes[0]?.id ?? "trigger-1");
      return {
        ...prev,
        nodes: nextNodes,
      };
    });
  }, []);

  const moveSelectedNode = React.useCallback(
    (direction: "up" | "down") => {
      if (!selectedNode || selectedNode.type !== "action") return;
      moveNode(selectedNode.id, direction);
    },
    [moveNode, selectedNode],
  );

  const removeSelectedNode = React.useCallback(() => {
    if (!selectedNode || selectedNode.type !== "action") return;
    removeNode(selectedNode.id);
  }, [removeNode, selectedNode]);

  const selectedNodeTemplate = selectedNode
    ? nodeMeta(selectedNode, draft.triggerType)
    : null;
  const triggerNode =
    draft.nodes.find((node) => node.type === "trigger") ?? draft.nodes[0];
  const actionNodes = draft.nodes.filter(
    (node): node is WorkflowNode & { type: "action" } => node.type === "action",
  );
  const groupedActionTemplates = React.useMemo(
    () =>
      ACTION_CATEGORY_ORDER.map((category) => ({
        category,
        templates: ACTION_TEMPLATES.filter((template) => template.category === category),
      })).filter((group) => group.templates.length > 0),
    [],
  );

  const startNewWorkflow = React.useCallback(() => {
    const nextDraft = makeDefaultDraft();
    setSelectedWorkflowId(null);
    setDraft(nextDraft);
    setSelectedNodeId(nextDraft.nodes[0]?.id ?? "trigger-1");
    setActionPickerAfterIndex(null);
    setFeedback(null);
    setResult(null);
  }, []);

  const handleRunPrompt = React.useCallback(async () => {
    if (!prompt.trim()) return;
    setFeedback(null);
    setResult(null);
    try {
      const ws = worksheetsForPrompt.find((w) => w.id === promptTargetWorksheetId);
      const response = await runPrompt.mutateAsync({
        prompt,
        ...(promptTargetWorksheetId
          ? { worksheetId: promptTargetWorksheetId, worksheetName: ws?.name }
          : {}),
      });
      setResult(response);
      setFeedback("Prompt executed.");
    } catch (error) {
      setFeedback(apiErrorMessage(error));
    }
  }, [prompt, promptTargetWorksheetId, runPrompt, worksheetsForPrompt]);

  const handleGenerateDraft = React.useCallback(async () => {
    if (!prompt.trim()) return;
    setFeedback(null);
    try {
      const response = await generateDraft.mutateAsync({
        prompt,
        triggerType: promptTrigger === "AUTO" ? undefined : promptTrigger,
      });
      if (response.workflow) {
        const nextDraft = toDraft(response.workflow);
        setDraft(nextDraft);
        setSelectedWorkflowId(response.workflow.id);
        setSelectedNodeId(nextDraft.nodes[0]?.id ?? "trigger-1");
        void workflowsQuery.refetch();
        setFeedback("Workflow draft saved.");
        return;
      }
      if (response.draft) {
        const nextDraft: DraftState = {
          workflowId: undefined,
          name: response.draft.name,
          description: response.draft.description || "",
          status: normalizeDraftStatus(response.draft.status),
          triggerType: response.draft.triggerType,
          sourcePrompt: response.draft.sourcePrompt,
          nodes:
            response.draft.nodes[0]?.type === "trigger"
              ? response.draft.nodes
              : [
                  createTriggerNode(response.draft.triggerType),
                  ...response.draft.nodes,
                ],
        };
        setDraft({
          ...nextDraft,
          nodes: reorderNodes(nextDraft.nodes),
        });
        setSelectedWorkflowId(null);
        setSelectedNodeId(nextDraft.nodes[0]?.id ?? "trigger-1");
        setFeedback("Draft generated from prompt.");
      }
    } catch (error) {
      setFeedback(apiErrorMessage(error));
    }
  }, [generateDraft, prompt, promptTrigger, workflowsQuery]);

  const handleRunSelectedWorkflow = React.useCallback(async () => {
    if (!selectedWorkflow) return;
    setFeedback(null);
    try {
      const response = await runSavedWorkflow.mutateAsync({
        workflowId: selectedWorkflow.id,
      });
      setResult(response);
      setFeedback("Workflow executed.");
    } catch (error) {
      setFeedback(apiErrorMessage(error));
    }
  }, [runSavedWorkflow, selectedWorkflow]);

  const handleArchiveSelectedWorkflow = React.useCallback(async () => {
    if (!selectedWorkflow) return;
    setFeedback(null);
    try {
      await archiveWorkflow.mutateAsync(selectedWorkflow.id);
      startNewWorkflow();
      setFeedback("Workflow archived.");
    } catch (error) {
      setFeedback(apiErrorMessage(error));
    }
  }, [archiveWorkflow, selectedWorkflow, startNewWorkflow]);

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-[26px] border border-border/60 bg-[#F3F2F1] shadow-[0_8px_32px_rgba(0,0,0,0.06)] dark:border-white/10 dark:bg-[#1B1A19] dark:shadow-[0_24px_70px_rgba(0,0,0,0.45)]">
        <div className="flex flex-col gap-4 border-b border-border/60 bg-white/90 px-5 py-4 dark:border-white/10 dark:bg-[#111827]/90 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground dark:text-slate-400">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#0078D4]/35 bg-[#0078D4]/10 px-3 py-1 text-[#0078D4] dark:text-[#60CDFF]">
                <Workflow className="size-3.5" />
                Cloud flow
              </span>
              <span className="rounded-full border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.04] px-3 py-1 text-muted-foreground dark:text-slate-400">
                {draft.triggerType.replace(/_/g, " ")}
              </span>
              {selectedWorkflow ? (
                <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-emerald-300">
                  {selectedWorkflow.status}
                </span>
              ) : (
                <span className="rounded-full border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.04] px-3 py-1 text-muted-foreground dark:text-slate-400">
                  Unsaved draft
                </span>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-foreground dark:text-white">
              Automation & flows
            </h1>
            <p className="mt-1 text-sm text-muted-foreground dark:text-slate-400">
              {builderMode === "prompt"
                ? "Describe what should happen; optional: pick a worksheet so “this sheet” targets the right place."
                : "Build steps like Power Automate: trigger first, then actions in order."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-2xl border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.04] px-4 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                Workflows
              </p>
              <p className="mt-1 text-lg font-semibold text-foreground dark:text-white">{workflows.length}</p>
            </div>
            <div className="rounded-2xl border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.04] px-4 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                Nodes
              </p>
              <p className="mt-1 text-lg font-semibold text-foreground dark:text-white">{draft.nodes.length}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="rounded-2xl border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] text-foreground dark:text-slate-100 hover:bg-white/[0.06]"
              onClick={startNewWorkflow}
            >
              <Plus className="size-4" />
              New workflow
            </Button>
          </div>
        </div>

        <div className="border-b border-border/60 dark:border-white/10 px-5 py-3">
          <div className="flex flex-wrap gap-2">
            {modeTabs.map((tab) => {
              const Icon = tab.icon;
              const active = builderMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setBuilderMode(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition",
                    active
                      ? "border-[#6366F1]/45 bg-[#6366F1]/12 text-foreground dark:text-white"
                      : "border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] text-muted-foreground dark:text-slate-300 hover:bg-muted/60 dark:hover:bg-white/[0.06]",
                  )}
                >
                  <Icon className="size-4" />
                  <span className="font-semibold">{tab.label}</span>
                  <span className="hidden text-xs text-muted-foreground dark:text-slate-400 lg:inline">
                    {tab.summary}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className={cn(
            "grid min-h-[780px]",
            builderMode === "manual"
              ? "xl:grid-cols-[290px_minmax(0,1fr)_350px]"
              : "xl:grid-cols-[340px_minmax(0,1fr)_350px]",
          )}
        >
          <aside className="border-b border-border/60 dark:border-white/10 bg-muted/30 dark:bg-[#0D1523] xl:border-r xl:border-b-0">
            <div className="space-y-4 p-4">
              <div className="rounded-[22px] border border-border/60 dark:border-white/10 bg-background dark:bg-[#111A2B] p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-400">
                  <Sparkles className="size-3.5 text-[#818CF8]" />
                  {builderMode === "prompt" ? "Copilot Prompt" : "Flow Assistant"}
                </div>
                <textarea
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  placeholder="When a task is created, send email and post a team chat update."
                  className="mt-3 min-h-[150px] w-full rounded-2xl border border-border/60 dark:border-white/10 bg-card dark:bg-[#0A101B] px-4 py-3 text-sm text-foreground dark:text-slate-100 outline-none transition placeholder:text-muted-foreground dark:placeholder:text-slate-500 focus:border-[#6366F1]/50"
                />
                <label className="mt-3 block text-xs font-medium text-muted-foreground dark:text-slate-400">
                  Target worksheet (for “this sheet” / task creation)
                  <SelectField
                    className="mt-1.5 h-11 text-sm"
                    value={promptTargetWorksheetId}
                    onChange={(e) => setPromptTargetWorksheetId(e.target.value)}
                  >
                    <option value="">— Optional: pick a worksheet —</option>
                    {worksheetsForPrompt.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </SelectField>
                </label>
                <div
                  className={cn(
                    "mt-3 rounded-2xl border px-3 py-2 text-xs",
                    aiStatusQuery.isLoading
                      ? "border-border/60 dark:border-white/10 bg-muted/30 text-muted-foreground dark:text-slate-400"
                      : aiStatusQuery.data?.configured
                        ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                        : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
                  )}
                >
                  {aiStatusQuery.isLoading
                    ? "Checking AI runtime..."
                    : aiStatusQuery.data?.configured
                      ? "Portal AI ready — prompt interpreter and rules-based fallback are active."
                      : "Portal AI is not fully configured on the server. Prompt run uses rules-based mode only; ask your admin to set the AI provider env vars."}
                </div>
                <div className="mt-3 grid gap-3">
                  <label className="space-y-2 text-sm">
                    <span className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground dark:text-slate-500">
                      Draft trigger
                    </span>
                    <select
                      value={promptTrigger}
                      onChange={(event) =>
                        setPromptTrigger(event.target.value as PromptTriggerMode)
                      }
                      className="h-11 w-full rounded-xl border border-border/60 dark:border-white/10 bg-card dark:bg-[#0A101B] px-3 text-sm text-foreground dark:text-slate-100 outline-none"
                    >
                      <option value="AUTO">Auto detect</option>
                      <option value="MANUAL">Manual</option>
                      <option value="TASK_CREATED">Task Created</option>
                    </select>
                  </label>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Button
                      type="button"
                      className="rounded-2xl bg-[#6366F1] text-white hover:bg-[#585AE6]"
                      disabled={!prompt.trim() || runPrompt.isPending}
                      onClick={() => void handleRunPrompt()}
                    >
                      <Play className="size-4" />
                      Run Prompt
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-2xl border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] text-foreground dark:text-slate-100 hover:bg-white/[0.06]"
                      disabled={!prompt.trim() || generateDraft.isPending}
                      onClick={() => void handleGenerateDraft()}
                    >
                      <Bot className="size-4" />
                      Generate
                    </Button>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    "10 blank task bna do is sheet mein",
                    "Create a task in this worksheet due tomorrow",
                    "Create an entity for a new client",
                    "Send a team chat update",
                    "When a task is created, send an email",
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      className="rounded-full border border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] px-3 py-1.5 text-left text-[11px] text-muted-foreground dark:text-slate-300 transition hover:bg-white/[0.06]"
                      onClick={() => setPrompt(sample)}
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-[22px] border border-border/60 dark:border-white/10 bg-background dark:bg-[#111A2B] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                      Saved workflows
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground dark:text-slate-300">
                      Recent automations for this workspace.
                    </p>
                  </div>
                  <span className="rounded-full border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-muted-foreground dark:text-slate-300">
                    {workflows.length}
                  </span>
                </div>
                <div className="mt-3 max-h-[240px] space-y-2 overflow-y-auto pr-1">
                  {workflows.length ? (
                    workflows.map((workflow) => (
                      <button
                        key={workflow.id}
                        type="button"
                        className={cn(
                          "w-full rounded-2xl border px-3 py-3 text-left transition",
                          selectedWorkflowId === workflow.id
                            ? "border-[#6366F1]/45 bg-[#6366F1]/12"
                            : "border-border/60 dark:border-white/10 bg-card dark:bg-[#0A101B] hover:bg-muted/40 dark:hover:bg-white/[0.04]",
                        )}
                        onClick={() => setSelectedWorkflowId(workflow.id)}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-foreground dark:text-white">
                              {workflow.name}
                            </p>
                            <p className="mt-1 text-xs uppercase tracking-[0.14em] text-muted-foreground dark:text-slate-500">
                              {workflow.triggerType.replace(/_/g, " ")}
                            </p>
                          </div>
                          <span className="rounded-full border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.04] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground dark:text-slate-300">
                            {workflow.status}
                          </span>
                        </div>
                        {workflow.description ? (
                          <p className="mt-2 line-clamp-2 text-xs text-muted-foreground dark:text-slate-400">
                            {workflow.description}
                          </p>
                        ) : null}
                      </button>
                    ))
                  ) : (
                    <div className="rounded-2xl border border-dashed border-border/60 dark:border-white/10 px-4 py-8 text-center text-sm text-muted-foreground dark:text-slate-500">
                      No workflows yet.
                    </div>
                  )}
                </div>
              </div>

              {builderMode === "prompt" ? (
                <div className="rounded-[22px] border border-border/60 dark:border-white/10 bg-background dark:bg-[#111A2B] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                    Prompt workflow tips
                  </p>
                  <div className="mt-3 space-y-2 text-xs text-muted-foreground dark:text-slate-400">
                    <p>Use clear counts: &quot;10 tasks&quot;, &quot;3 follow-up tasks&quot;.</p>
                    <p>Mention worksheet: &quot;in Q2 Delivery Board worksheet&quot;.</p>
                    <p>Use Flow Designer for full trigger and step-level configuration.</p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="mt-4 w-full rounded-2xl border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] text-foreground dark:text-slate-100 hover:bg-white/[0.06]"
                    onClick={() => setBuilderMode("manual")}
                  >
                    Switch to Flow Designer
                  </Button>
                </div>
              ) : (
                <div className="rounded-[22px] border border-border/60 dark:border-white/10 bg-background dark:bg-[#111A2B] p-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                    Node library
                  </p>
                  <div className="mt-3 space-y-4">
                    <div className="space-y-2">
                      <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground dark:text-slate-500">
                        Triggers
                      </p>
                      {TRIGGER_TEMPLATES.map((template) => {
                        const Icon = template.icon;
                        return (
                          <button
                            key={template.triggerType}
                            type="button"
                            className={cn(
                              "flex w-full items-start gap-3 rounded-2xl border px-3 py-3 text-left transition",
                              draft.triggerType === template.triggerType
                                ? "border-[#6366F1]/45 bg-[#6366F1]/12"
                                : "border-border/60 dark:border-white/10 bg-card dark:bg-[#0A101B] hover:bg-muted/40 dark:hover:bg-white/[0.04]",
                            )}
                            onClick={() => applyTriggerTemplate(template.triggerType)}
                          >
                            <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.04]">
                              <Icon className="size-4 text-[#A5B4FC]" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-foreground dark:text-white">{template.label}</p>
                              <p className="mt-1 text-xs text-muted-foreground dark:text-slate-400">{template.summary}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {groupedActionTemplates.map((group) => (
                      <div key={group.category} className="space-y-2">
                        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground dark:text-slate-500">
                          {group.category} actions
                        </p>
                        {group.templates.map((template) => {
                          const Icon = template.icon;
                          return (
                            <button
                              key={template.actionKey}
                              type="button"
                              className="flex w-full items-start gap-3 rounded-2xl border border-border/60 dark:border-white/10 bg-card dark:bg-[#0A101B] px-3 py-3 text-left transition hover:bg-muted/40 dark:hover:bg-white/[0.04]"
                              onClick={() => addActionNode(template)}
                            >
                              <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.04]">
                                <Icon className="size-4 text-foreground dark:text-slate-100" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="text-sm font-semibold text-foreground dark:text-white">
                                    {template.label}
                                  </p>
                                  <span className="rounded-full border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.05] px-2 py-0.5 text-[10px] text-muted-foreground dark:text-slate-300">
                                    {template.connectorLabel}
                                  </span>
                                </div>
                                <p className="mt-1 text-xs text-muted-foreground dark:text-slate-400">
                                  {template.summary}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </aside>

          <main className="min-w-0 bg-card/80 dark:bg-[#0B111D]">
            <div className="border-b border-border/60 dark:border-white/10 px-5 py-4">
              <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_180px]">
                <label className="space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                    Workflow name
                  </span>
                  <Input
                    value={draft.name}
                    onChange={(event) =>
                      setDraft((prev) => ({ ...prev, name: event.target.value }))
                    }
                    placeholder="Task created -> notify team"
                    className="border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] text-foreground dark:text-white placeholder:text-muted-foreground dark:placeholder:text-slate-500"
                  />
                </label>
                <label className="space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                    Status
                  </span>
                  <select
                    value={draft.status}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        status: event.target.value as DraftState["status"],
                      }))
                    }
                    className="h-10 w-full rounded-xl border border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] px-3 text-sm text-foreground dark:text-white outline-none"
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="ACTIVE">Active</option>
                    <option value="PAUSED">Paused</option>
                  </select>
                </label>
              </div>

              <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
                <label className="space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                    Description
                  </span>
                  <textarea
                    value={draft.description}
                    onChange={(event) =>
                      setDraft((prev) => ({
                        ...prev,
                        description: event.target.value,
                      }))
                    }
                    className="min-h-[84px] w-full rounded-2xl border border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] px-4 py-3 text-sm text-foreground dark:text-slate-100 outline-none placeholder:text-muted-foreground dark:placeholder:text-slate-500"
                    placeholder="Describe what this workflow should do."
                  />
                </label>

                <div className="flex flex-col justify-between rounded-2xl border border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] px-4 py-3 lg:min-w-[220px]">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                      Selected node
                    </p>
                    <p className="mt-2 text-sm font-semibold text-foreground dark:text-white">
                      {selectedNode?.label || "No node selected"}
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground dark:text-slate-400">
                      {selectedNodeTemplate?.summary ?? "Pick a node to edit its config."}
                    </p>
                  </div>
                  {draft.sourcePrompt ? (
                    <p className="mt-3 line-clamp-3 text-xs text-muted-foreground dark:text-slate-500">
                      Source: {draft.sourcePrompt}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex min-h-[640px] flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 dark:border-white/10 px-5 py-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                    Flow canvas
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground dark:text-slate-300">
                    {builderMode === "manual"
                      ? "Build a trigger-first action chain. Click any node to inspect and edit."
                      : "Preview generated automation flow. Switch to Flow Designer for deep editing."}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground dark:text-slate-400">
                  <span className="rounded-full border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.04] px-3 py-1.5">
                    {Math.max(0, draft.nodes.length - 1)} actions
                  </span>
                  <span className="rounded-full border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.04] px-3 py-1.5">
                    {draft.triggerType.replace(/_/g, " ")} trigger
                  </span>
                </div>
              </div>

              <div className="flex-1 overflow-auto p-5">
                <div className="relative min-h-full rounded-[24px] border border-border/60 dark:border-white/10 bg-muted/20 dark:bg-[#09111D] p-6 [background-image:linear-gradient(rgba(148,163,184,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.08)_1px,transparent_1px)] [background-size:28px_28px]">
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.16),transparent_42%)]" />
                  <div className="relative mx-auto w-full max-w-[820px] space-y-4 py-4">
                    {triggerNode ? (
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => setSelectedNodeId(triggerNode.id)}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            setSelectedNodeId(triggerNode.id);
                          }
                        }}
                        className={cn(
                          "rounded-[22px] border px-5 py-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:focus-visible:ring-offset-[#09111D]",
                          selectedNode?.id === triggerNode.id
                            ? "border-[#6366F1]/55 bg-background dark:bg-[#111A2B] shadow-[0_0_0_1px_rgba(99,102,241,0.18),0_20px_45px_rgba(2,6,23,0.34)]"
                            : "border-border/60 dark:border-white/10 bg-background dark:bg-[#101826] hover:bg-muted/60 dark:hover:bg-[#131D2D]",
                        )}
                      >
                        <div className="flex items-start gap-4">
                          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-[#6366F1]/35 bg-[#6366F1]/15 text-[#C7D2FE]">
                            <MousePointerClick className="size-5" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-[#6366F1]/16 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-[#A5B4FC]">
                                When this happens
                              </span>
                              <span className="rounded-full border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.06] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground dark:text-slate-300">
                                Trigger
                              </span>
                            </div>
                            <p className="mt-3 text-base font-semibold text-foreground dark:text-white">
                              {triggerNode.label}
                            </p>
                            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground dark:text-slate-400">
                              {nodeSummary(triggerNode, draft.triggerType)}
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : null}

                    <div className="flex items-center gap-3">
                      <div className="h-px flex-1 bg-border/70 dark:bg-white/10" />
                      <span className="rounded-full border border-border/60 dark:border-white/10 bg-background/90 dark:bg-[#101826] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground dark:text-slate-300">
                        Then do these actions
                      </span>
                      <div className="h-px flex-1 bg-border/70 dark:bg-white/10" />
                    </div>

                    {actionNodes.length === 0 ? (
                      <div className="space-y-3 rounded-[22px] border border-dashed border-border/60 dark:border-white/10 bg-background/70 dark:bg-[#101826]/60 p-5 text-center">
                        <p className="text-sm font-semibold text-foreground dark:text-white">
                          No action steps yet
                        </p>
                        <p className="text-xs text-muted-foreground dark:text-slate-400">
                          Add your first action to build a complete flow.
                        </p>
                        {builderMode === "manual" ? (
                          <Button
                            type="button"
                            variant="outline"
                            className="rounded-xl border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] text-foreground dark:text-slate-100"
                            onClick={() =>
                              setActionPickerAfterIndex((prev) => (prev === 0 ? null : 0))
                            }
                          >
                            <Plus className="size-4" />
                            Add first action
                          </Button>
                        ) : null}
                      </div>
                    ) : null}

                    {builderMode === "manual" && actionPickerAfterIndex === 0 ? (
                      <div className="rounded-[20px] border border-border/60 dark:border-white/10 bg-background dark:bg-[#101826] p-4 shadow-sm">
                        <div className="mb-3 flex items-center justify-between gap-2">
                          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground dark:text-slate-400">
                            Choose first action
                          </p>
                          <button
                            type="button"
                            className="text-xs font-medium text-muted-foreground hover:text-foreground dark:text-slate-400 dark:hover:text-white"
                            onClick={() => setActionPickerAfterIndex(null)}
                          >
                            Close
                          </button>
                        </div>
                        <div className="grid gap-3 md:grid-cols-3">
                          {groupedActionTemplates.map((group) => (
                            <div key={group.category} className="space-y-2">
                              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground dark:text-slate-500">
                                {group.category}
                              </p>
                              {group.templates.map((template) => {
                                const Icon = template.icon;
                                return (
                                  <button
                                    key={template.actionKey}
                                    type="button"
                                    className="flex w-full items-center gap-2 rounded-xl border border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] px-3 py-2 text-left text-xs text-foreground dark:text-slate-100 transition hover:bg-muted/60 dark:hover:bg-white/[0.06]"
                                    onClick={() => insertActionNode(template, 1)}
                                  >
                                    <Icon className="size-3.5" />
                                    <span className="truncate">{template.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}

                    {actionNodes.map((node, actionIndex) => {
                      const nodeIndex = draft.nodes.findIndex((item) => item.id === node.id);
                      const selected = node.id === selectedNode?.id;
                      const template = actionTemplateForKey(node.actionKey);
                      const Icon = template?.icon ?? Workflow;
                      const canMoveUp = nodeIndex > 1;
                      const canMoveDown = nodeIndex < draft.nodes.length - 1;

                      return (
                        <div key={node.id} className="space-y-3">
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => setSelectedNodeId(node.id)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter" || event.key === " ") {
                                event.preventDefault();
                                setSelectedNodeId(node.id);
                              }
                            }}
                            className={cn(
                              "rounded-[22px] border px-5 py-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background dark:focus-visible:ring-offset-[#09111D]",
                              selected
                                ? "border-[#6366F1]/55 bg-background dark:bg-[#111A2B] shadow-[0_0_0_1px_rgba(99,102,241,0.18),0_20px_45px_rgba(2,6,23,0.34)]"
                                : "border-border/60 dark:border-white/10 bg-background dark:bg-[#101826] hover:bg-muted/60 dark:hover:bg-[#131D2D]",
                            )}
                          >
                            <div className="flex items-start gap-4">
                              <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.05] text-foreground dark:text-slate-100">
                                <Icon className="size-5" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="rounded-full bg-muted/50 dark:bg-white/[0.08] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground dark:text-slate-300">
                                    Action {actionIndex + 1}
                                  </span>
                                  <span className="rounded-full border border-border/60 dark:border-white/10 bg-background/90 dark:bg-[#0f1728] px-2.5 py-1 text-[10px] font-medium text-muted-foreground dark:text-slate-300">
                                    {template?.connectorLabel ?? "Portal360"}
                                  </span>
                                </div>
                                <p className="mt-3 text-base font-semibold text-foreground dark:text-white">
                                  {node.label}
                                </p>
                                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground dark:text-slate-400">
                                  {nodeSummary(node, draft.triggerType)}
                                </p>
                              </div>
                              {builderMode === "manual" ? (
                                <div className="flex shrink-0 items-center gap-1">
                                  <button
                                    type="button"
                                    className="rounded-xl p-2 text-muted-foreground transition hover:bg-muted dark:text-slate-400 dark:hover:bg-white/[0.06] disabled:opacity-40"
                                    disabled={!canMoveUp}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      moveNode(node.id, "up");
                                    }}
                                  >
                                    <ArrowUp className="size-4" />
                                  </button>
                                  <button
                                    type="button"
                                    className="rounded-xl p-2 text-muted-foreground transition hover:bg-muted dark:text-slate-400 dark:hover:bg-white/[0.06] disabled:opacity-40"
                                    disabled={!canMoveDown}
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      moveNode(node.id, "down");
                                    }}
                                  >
                                    <ArrowDown className="size-4" />
                                  </button>
                                  <button
                                    type="button"
                                    className="rounded-xl p-2 text-muted-foreground transition hover:bg-red-500/10 hover:text-red-500 dark:text-slate-400 dark:hover:text-red-400"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      removeNode(node.id);
                                    }}
                                  >
                                    <Trash2 className="size-4" />
                                  </button>
                                </div>
                              ) : null}
                            </div>
                          </div>

                          {builderMode === "manual" ? (
                            <div className="flex justify-center">
                              <button
                                type="button"
                                className="inline-flex items-center gap-2 rounded-full border border-dashed border-border/70 dark:border-white/15 bg-background/80 dark:bg-[#0f1728] px-4 py-2 text-xs font-semibold text-muted-foreground transition hover:border-[#6366F1]/45 hover:text-foreground dark:text-slate-300 dark:hover:text-white"
                                onClick={() =>
                                  setActionPickerAfterIndex((prev) =>
                                    prev === nodeIndex ? null : nodeIndex,
                                  )
                                }
                              >
                                <Plus className="size-3.5" />
                                Add action below
                              </button>
                            </div>
                          ) : null}

                          {builderMode === "manual" && actionPickerAfterIndex === nodeIndex ? (
                            <div className="rounded-[20px] border border-border/60 dark:border-white/10 bg-background dark:bg-[#101826] p-4 shadow-sm">
                              <div className="mb-3 flex items-center justify-between gap-2">
                                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground dark:text-slate-400">
                                  Add next action
                                </p>
                                <button
                                  type="button"
                                  className="text-xs font-medium text-muted-foreground hover:text-foreground dark:text-slate-400 dark:hover:text-white"
                                  onClick={() => setActionPickerAfterIndex(null)}
                                >
                                  Close
                                </button>
                              </div>
                              <div className="grid gap-3 md:grid-cols-3">
                                {groupedActionTemplates.map((group) => (
                                  <div key={`${node.id}-${group.category}`} className="space-y-2">
                                    <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground dark:text-slate-500">
                                      {group.category}
                                    </p>
                                    {group.templates.map((templateItem) => {
                                      const TemplateIcon = templateItem.icon;
                                      return (
                                        <button
                                          key={`${node.id}-${templateItem.actionKey}`}
                                          type="button"
                                          className="flex w-full items-center gap-2 rounded-xl border border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] px-3 py-2 text-left text-xs text-foreground dark:text-slate-100 transition hover:bg-muted/60 dark:hover:bg-white/[0.06]"
                                          onClick={() =>
                                            insertActionNode(templateItem, nodeIndex + 1)
                                          }
                                        >
                                          <TemplateIcon className="size-3.5" />
                                          <span className="truncate">{templateItem.label}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-border/60 dark:border-white/10 px-5 py-4">
                {builderMode === "manual" ? (
                  <div className="flex flex-wrap gap-2">
                    {ACTION_TEMPLATES.map((template) => {
                      const Icon = template.icon;
                      return (
                        <button
                          key={template.actionKey}
                          type="button"
                          className="inline-flex items-center gap-2 rounded-full border border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-foreground dark:text-slate-200 transition hover:bg-muted/60 dark:hover:bg-white/[0.06]"
                          onClick={() => addActionNode(template)}
                        >
                          <Icon className="size-3.5" />
                          {template.label}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-border/60 dark:border-white/10 bg-muted/20 dark:bg-white/[0.03] px-3 py-2 text-xs text-muted-foreground dark:text-slate-400">
                    Prompt mode active. For node-level edits and full flow control, switch to Flow Designer.
                  </div>
                )}

                <div className="flex flex-wrap justify-end gap-2">
                  {selectedWorkflow ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        className="rounded-2xl border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] text-foreground dark:text-slate-100 hover:bg-white/[0.06]"
                        disabled={runSavedWorkflow.isPending}
                        onClick={() => void handleRunSelectedWorkflow()}
                      >
                        <Play className="size-4" />
                        Run workflow
                      </Button>
                      <Button
                        type="button"
                        variant="destructive"
                        className="rounded-2xl"
                        disabled={archiveWorkflow.isPending}
                        onClick={() => void handleArchiveSelectedWorkflow()}
                      >
                        Archive
                      </Button>
                    </>
                  ) : null}

                  <Button
                    type="button"
                    className="rounded-2xl bg-[#6366F1] text-white hover:bg-[#585AE6]"
                    disabled={createWorkflow.isPending || updateWorkflow.isPending}
                    onClick={() => void saveDraft()}
                  >
                    {draft.workflowId ? "Update workflow" : "Save workflow"}
                    <ArrowRight className="size-4" />
                  </Button>
                </div>
              </div>
            </div>
          </main>

          <aside className="border-t border-border/60 dark:border-white/10 bg-muted/30 dark:bg-[#0D1523] xl:border-l xl:border-t-0">
            <div
              className={cn(
                "grid h-full min-h-[780px]",
                builderMode === "manual"
                  ? "grid-rows-[minmax(0,1fr)_minmax(260px,auto)]"
                  : "grid-rows-[minmax(0,1fr)]",
              )}
            >
              {builderMode === "manual" ? (
                <div className="overflow-y-auto p-4">
                  <div className="rounded-[22px] border border-border/60 dark:border-white/10 bg-background dark:bg-[#111A2B] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                        Node inspector
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground dark:text-slate-300">
                        Edit the selected node configuration here.
                      </p>
                    </div>
                    {selectedNode ? (
                      <span className="rounded-full border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-muted-foreground dark:text-slate-300">
                        {selectedNode.type}
                      </span>
                    ) : null}
                  </div>

                  {selectedNode ? (
                    <div className="mt-4 space-y-4">
                      <div className="rounded-2xl border border-border/60 dark:border-white/10 bg-card dark:bg-[#0A101B] p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                          Selected node
                        </p>
                        <p className="mt-2 text-base font-semibold text-foreground dark:text-white">
                          {selectedNode.label}
                        </p>
                        <p className="mt-1 text-sm text-muted-foreground dark:text-slate-400">
                          {selectedNodeTemplate?.summary ?? "Configure this node."}
                        </p>
                      </div>

                      <label className="space-y-2 text-sm">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                          Label
                        </span>
                        <Input
                          value={selectedNode.label}
                          onChange={(event) =>
                            updateNode(selectedNode.id, {
                              label: event.target.value,
                            })
                          }
                          className="border-border/60 dark:border-white/10 bg-card dark:bg-[#0A101B] text-foreground dark:text-white placeholder:text-muted-foreground dark:placeholder:text-slate-500"
                        />
                      </label>

                      {selectedNode.type === "trigger" ? (
                        <label className="space-y-2 text-sm">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                            Trigger type
                          </span>
                          <select
                            value={draft.triggerType}
                            onChange={(event) =>
                              applyTriggerTemplate(
                                event.target.value as WorkflowTriggerType,
                              )
                            }
                            className="h-11 w-full rounded-xl border border-border/60 dark:border-white/10 bg-card dark:bg-[#0A101B] px-3 text-sm text-foreground dark:text-white outline-none"
                          >
                            {TRIGGER_TEMPLATES.map((template) => (
                              <option
                                key={template.triggerType}
                                value={template.triggerType}
                              >
                                {template.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      ) : (
                        <>
                          <label className="space-y-2 text-sm">
                            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                              Action type
                            </span>
                            <select
                              value={selectedNode.actionKey}
                              onChange={(event) => {
                                const template =
                                  ACTION_TEMPLATES.find(
                                    (item) => item.actionKey === event.target.value,
                                  ) ?? ACTION_TEMPLATES[0];
                                updateNode(selectedNode.id, {
                                  actionKey: template.actionKey,
                                  label: template.label,
                                  config: structuredClone(template.defaultConfig),
                                });
                              }}
                              className="h-11 w-full rounded-xl border border-border/60 dark:border-white/10 bg-card dark:bg-[#0A101B] px-3 text-sm text-foreground dark:text-white outline-none"
                            >
                              {ACTION_TEMPLATES.map((template) => (
                                <option
                                  key={template.actionKey}
                                  value={template.actionKey}
                                >
                                  {template.label}
                                </option>
                              ))}
                            </select>
                          </label>

                          <div className="space-y-2 text-sm">
                            <div className="flex items-center justify-between gap-3">
                              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                                Config JSON
                              </span>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="rounded-xl border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] text-foreground dark:text-slate-100 hover:bg-white/[0.06]"
                                onClick={applyConfigText}
                              >
                                Apply
                              </Button>
                            </div>
                            <textarea
                              value={configText}
                              onChange={(event) => setConfigText(event.target.value)}
                              onBlur={applyConfigText}
                              className="min-h-[240px] w-full rounded-2xl border border-border/60 dark:border-white/10 bg-card dark:bg-[#0A101B] px-4 py-3 font-mono text-xs text-foreground dark:text-slate-100 outline-none placeholder:text-muted-foreground dark:placeholder:text-slate-500"
                            />
                            {configError ? (
                              <p className="text-xs text-red-400">{configError}</p>
                            ) : null}
                          </div>

                          <div className="grid gap-2 sm:grid-cols-2">
                            <Button
                              type="button"
                              variant="outline"
                              className="rounded-2xl border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] text-foreground dark:text-slate-100 hover:bg-white/[0.06]"
                              disabled={selectedNodeIndex <= 1}
                              onClick={() => moveSelectedNode("up")}
                            >
                              <ArrowUp className="size-4" />
                              Move up
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              className="rounded-2xl border-border/60 dark:border-white/10 bg-muted/30 dark:bg-white/[0.03] text-foreground dark:text-slate-100 hover:bg-white/[0.06]"
                              disabled={selectedNodeIndex >= draft.nodes.length - 1}
                              onClick={() => moveSelectedNode("down")}
                            >
                              <ArrowDown className="size-4" />
                              Move down
                            </Button>
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            className="w-full rounded-2xl border-red-500/30 bg-red-500/5 text-red-500 hover:bg-red-500/10 dark:border-red-500/30 dark:text-red-300 dark:hover:bg-red-500/15"
                            onClick={removeSelectedNode}
                          >
                            <Trash2 className="size-4" />
                            Remove action
                          </Button>
                        </>
                      )}
                    </div>
                  ) : (
                    <p className="mt-4 text-sm text-muted-foreground dark:text-slate-500">
                      Select a node from the canvas to edit it.
                    </p>
                  )}
                </div>
                </div>
              ) : null}

              <div
                className={cn(
                  "p-4",
                  builderMode === "manual" &&
                    "border-t border-border/60 dark:border-white/10",
                )}
              >
                <div className="rounded-[22px] border border-border/60 dark:border-white/10 bg-background dark:bg-[#111A2B] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground dark:text-slate-500">
                        Execution output
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground dark:text-slate-300">
                        {builderMode === "manual"
                          ? "Prompt and workflow run results."
                          : "Prompt-based execution results and generated payloads."}
                      </p>
                    </div>
                    {selectedWorkflow?.runs?.length ? (
                      <span className="rounded-full border border-border/60 dark:border-white/10 bg-muted/40 dark:bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-muted-foreground dark:text-slate-300">
                        {selectedWorkflow.runs.length} runs
                      </span>
                    ) : null}
                  </div>

                  {feedback ? (
                    <div className="mt-4 rounded-2xl border border-border/60 dark:border-white/10 bg-card dark:bg-[#0A101B] px-4 py-3 text-sm text-foreground dark:text-slate-100">
                      {feedback}
                    </div>
                  ) : null}

                  <div className="mt-4 rounded-2xl border border-dashed border-border/60 dark:border-white/10 bg-card dark:bg-[#0A101B] p-4">
                    {result ? (
                      <pre className="overflow-x-auto whitespace-pre-wrap text-xs text-muted-foreground dark:text-slate-400">
                        {prettyJson(result)}
                      </pre>
                    ) : (
                      <p className="text-sm text-muted-foreground dark:text-slate-500">
                        Run a prompt or saved workflow to inspect the output here.
                      </p>
                    )}
                  </div>

                  {selectedWorkflow?.runs?.length ? (
                    <div className="mt-4 space-y-2">
                      {selectedWorkflow.runs.map((run) => (
                        <div
                          key={run.id}
                          className="rounded-2xl border border-border/60 dark:border-white/10 bg-card dark:bg-[#0A101B] px-4 py-3 text-sm"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-foreground dark:text-white">{run.status}</span>
                            <span className="text-xs text-muted-foreground dark:text-slate-500">
                              {new Date(run.startedAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="mt-2 text-xs text-muted-foreground dark:text-slate-400">
                            {run.eventKey || run.sourcePrompt || run.triggerType}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
