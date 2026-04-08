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
    defaultConfig: {
      name: "New worksheet",
      description: "",
    },
  },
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
  const [prompt, setPrompt] = React.useState("");
  const [promptTrigger, setPromptTrigger] = React.useState<PromptTriggerMode>("AUTO");
  const [draft, setDraft] = React.useState<DraftState>(makeDefaultDraft);
  const [configText, setConfigText] = React.useState("{}");
  const [configError, setConfigError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<Record<string, unknown> | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);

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
  }, [selectedWorkflowId, workflows]);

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

  const addActionNode = React.useCallback((template: ActionTemplate) => {
    setDraft((prev) => {
      const nextNode = createActionNode(template, prev.nodes.length);
      setSelectedNodeId(nextNode.id);
      return {
        ...prev,
        nodes: reorderNodes([...prev.nodes, nextNode]),
      };
    });
  }, []);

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

  const moveSelectedNode = React.useCallback(
    (direction: "up" | "down") => {
      if (!selectedNode || selectedNode.type !== "action") return;
      setDraft((prev) => {
        const currentIndex = prev.nodes.findIndex((node) => node.id === selectedNode.id);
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
    },
    [selectedNode],
  );

  const removeSelectedNode = React.useCallback(() => {
    if (!selectedNode || selectedNode.type !== "action") return;
    setDraft((prev) => {
      const nextNodes = reorderNodes(
        prev.nodes.filter((node) => node.id !== selectedNode.id),
      );
      setSelectedNodeId(nextNodes[0]?.id ?? "trigger-1");
      return {
        ...prev,
        nodes: nextNodes,
      };
    });
  }, [selectedNode]);

  const selectedNodeTemplate = selectedNode
    ? nodeMeta(selectedNode, draft.triggerType)
    : null;

  const startNewWorkflow = React.useCallback(() => {
    const nextDraft = makeDefaultDraft();
    setSelectedWorkflowId(null);
    setDraft(nextDraft);
    setSelectedNodeId(nextDraft.nodes[0]?.id ?? "trigger-1");
    setFeedback(null);
    setResult(null);
  }, []);

  const handleRunPrompt = React.useCallback(async () => {
    if (!prompt.trim()) return;
    setFeedback(null);
    setResult(null);
    try {
      const response = await runPrompt.mutateAsync({ prompt });
      setResult(response);
      setFeedback("Prompt executed.");
    } catch (error) {
      setFeedback(apiErrorMessage(error));
    }
  }, [prompt, runPrompt]);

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
      <section className="overflow-hidden rounded-[26px] border border-white/10 bg-[#0A101B] shadow-[0_24px_70px_rgba(2,6,23,0.38)]">
        <div className="flex flex-col gap-4 border-b border-white/10 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#6366F1]/30 bg-[#6366F1]/10 px-3 py-1 text-[#A5B4FC]">
                <Workflow className="size-3.5" />
                Automation Studio
              </span>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-slate-400">
                {draft.triggerType.replace(/_/g, " ")}
              </span>
              {selectedWorkflow ? (
                <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-3 py-1 text-emerald-300">
                  {selectedWorkflow.status}
                </span>
              ) : (
                <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-slate-400">
                  Unsaved draft
                </span>
              )}
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-white">
              n8n-style workflow builder
            </h1>
            <p className="mt-1 text-sm text-slate-400">
              Prompt se draft banao, trigger choose karo, nodes stack karo, phir save ya run karo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Workflows
              </p>
              <p className="mt-1 text-lg font-semibold text-white">{workflows.length}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-2.5">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                Nodes
              </p>
              <p className="mt-1 text-lg font-semibold text-white">{draft.nodes.length}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="rounded-2xl border-white/10 bg-white/[0.03] text-slate-100 hover:bg-white/[0.06]"
              onClick={startNewWorkflow}
            >
              <Plus className="size-4" />
              New workflow
            </Button>
          </div>
        </div>

        <div className="grid min-h-[780px] xl:grid-cols-[290px_minmax(0,1fr)_350px]">
          <aside className="border-b border-white/10 bg-[#0D1523] xl:border-r xl:border-b-0">
            <div className="space-y-4 p-4">
              <div className="rounded-[22px] border border-white/10 bg-[#111A2B] p-4">
                <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  <Sparkles className="size-3.5 text-[#818CF8]" />
                  Prompt Studio
                </div>
                <textarea
                  value={prompt}
                  onChange={(event) => setPrompt(event.target.value)}
                  placeholder="When a task is created, send email and post a team chat update."
                  className="mt-3 min-h-[150px] w-full rounded-2xl border border-white/10 bg-[#0A101B] px-4 py-3 text-sm text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-[#6366F1]/50"
                />
                <div className="mt-3 grid gap-3">
                  <label className="space-y-2 text-sm">
                    <span className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
                      Draft trigger
                    </span>
                    <select
                      value={promptTrigger}
                      onChange={(event) =>
                        setPromptTrigger(event.target.value as PromptTriggerMode)
                      }
                      className="h-11 w-full rounded-xl border border-white/10 bg-[#0A101B] px-3 text-sm text-slate-100 outline-none"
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
                      className="rounded-2xl border-white/10 bg-white/[0.03] text-slate-100 hover:bg-white/[0.06]"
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
                    "Create a task in this worksheet due tomorrow",
                    "Create an entity for a new client",
                    "Send a team chat update",
                    "When a task is created, send an email",
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      className="rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-left text-[11px] text-slate-300 transition hover:bg-white/[0.06]"
                      onClick={() => setPrompt(sample)}
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-[22px] border border-white/10 bg-[#111A2B] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                      Saved workflows
                    </p>
                    <p className="mt-1 text-sm text-slate-300">
                      Recent automations for this workspace.
                    </p>
                  </div>
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-300">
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
                            : "border-white/10 bg-[#0A101B] hover:bg-white/[0.04]",
                        )}
                        onClick={() => setSelectedWorkflowId(workflow.id)}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-white">
                              {workflow.name}
                            </p>
                            <p className="mt-1 text-xs uppercase tracking-[0.14em] text-slate-500">
                              {workflow.triggerType.replace(/_/g, " ")}
                            </p>
                          </div>
                          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-300">
                            {workflow.status}
                          </span>
                        </div>
                        {workflow.description ? (
                          <p className="mt-2 line-clamp-2 text-xs text-slate-400">
                            {workflow.description}
                          </p>
                        ) : null}
                      </button>
                    ))
                  ) : (
                    <div className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-500">
                      No workflows yet.
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-[22px] border border-white/10 bg-[#111A2B] p-4">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                  Node library
                </p>
                <div className="mt-3 space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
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
                              : "border-white/10 bg-[#0A101B] hover:bg-white/[0.04]",
                          )}
                          onClick={() => applyTriggerTemplate(template.triggerType)}
                        >
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
                            <Icon className="size-4 text-[#A5B4FC]" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white">{template.label}</p>
                            <p className="mt-1 text-xs text-slate-400">{template.summary}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-2">
                    <p className="text-xs font-medium uppercase tracking-[0.16em] text-slate-500">
                      Actions
                    </p>
                    {ACTION_TEMPLATES.map((template) => {
                      const Icon = template.icon;
                      return (
                        <button
                          key={template.actionKey}
                          type="button"
                          className="flex w-full items-start gap-3 rounded-2xl border border-white/10 bg-[#0A101B] px-3 py-3 text-left transition hover:bg-white/[0.04]"
                          onClick={() => addActionNode(template)}
                        >
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
                            <Icon className="size-4 text-slate-100" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white">{template.label}</p>
                            <p className="mt-1 text-xs text-slate-400">{template.summary}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </aside>

          <main className="min-w-0 bg-[#0B111D]">
            <div className="border-b border-white/10 px-5 py-4">
              <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_180px]">
                <label className="space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                    Workflow name
                  </span>
                  <Input
                    value={draft.name}
                    onChange={(event) =>
                      setDraft((prev) => ({ ...prev, name: event.target.value }))
                    }
                    placeholder="Task created -> notify team"
                    className="border-white/10 bg-white/[0.03] text-white placeholder:text-slate-500"
                  />
                </label>
                <label className="space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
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
                    className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.03] px-3 text-sm text-white outline-none"
                  >
                    <option value="DRAFT">Draft</option>
                    <option value="ACTIVE">Active</option>
                    <option value="PAUSED">Paused</option>
                  </select>
                </label>
              </div>

              <div className="mt-3 grid gap-3 lg:grid-cols-[minmax(0,1fr)_auto]">
                <label className="space-y-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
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
                    className="min-h-[84px] w-full rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-slate-100 outline-none placeholder:text-slate-500"
                    placeholder="Describe what this workflow should do."
                  />
                </label>

                <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 lg:min-w-[220px]">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                      Selected node
                    </p>
                    <p className="mt-2 text-sm font-semibold text-white">
                      {selectedNode?.label || "No node selected"}
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      {selectedNodeTemplate?.summary ?? "Pick a node to edit its config."}
                    </p>
                  </div>
                  {draft.sourcePrompt ? (
                    <p className="mt-3 line-clamp-3 text-xs text-slate-500">
                      Source: {draft.sourcePrompt}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="flex min-h-[640px] flex-col">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-5 py-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                    Flow canvas
                  </p>
                  <p className="mt-1 text-sm text-slate-300">
                    Start trigger se neeche action chain banao. Click any node to inspect.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                    {Math.max(0, draft.nodes.length - 1)} actions
                  </span>
                  <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5">
                    {draft.triggerType.replace(/_/g, " ")} trigger
                  </span>
                </div>
              </div>

              <div className="flex-1 overflow-auto p-5">
                <div className="relative min-h-full rounded-[24px] border border-white/10 bg-[#09111D] p-6 [background-image:linear-gradient(rgba(148,163,184,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.08)_1px,transparent_1px)] [background-size:28px_28px]">
                  <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.16),transparent_42%)]" />
                  <div className="relative mx-auto flex max-w-[560px] flex-col items-center py-6">
                    {draft.nodes.map((node, index) => {
                      const meta = nodeMeta(node, draft.triggerType);
                      const Icon = meta?.icon ?? Workflow;
                      const selected = node.id === selectedNode?.id;

                      return (
                        <div key={node.id} className="flex w-full flex-col items-center">
                          {index > 0 ? (
                            <div className="h-10 w-px bg-gradient-to-b from-[#6366F1]/60 to-white/10" />
                          ) : null}

                          <button
                            type="button"
                            onClick={() => setSelectedNodeId(node.id)}
                            className={cn(
                              "group relative w-full rounded-[22px] border px-4 py-4 text-left transition",
                              selected
                                ? "border-[#6366F1]/55 bg-[#111A2B] shadow-[0_0_0_1px_rgba(99,102,241,0.18),0_20px_45px_rgba(2,6,23,0.34)]"
                                : "border-white/10 bg-[#101826] hover:bg-[#131D2D]",
                            )}
                          >
                            <span className="absolute left-1/2 top-0 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#6366F1]/50 bg-[#09111D]" />
                            <span className="absolute left-1/2 bottom-0 size-3 -translate-x-1/2 translate-y-1/2 rounded-full border border-[#6366F1]/40 bg-[#09111D]" />

                            <div className="flex items-start gap-4">
                              <div
                                className={cn(
                                  "flex size-12 shrink-0 items-center justify-center rounded-2xl border",
                                  node.type === "trigger"
                                    ? "border-[#6366F1]/35 bg-[#6366F1]/15 text-[#C7D2FE]"
                                    : "border-white/10 bg-white/[0.05] text-slate-100",
                                )}
                              >
                                <Icon className="size-5" />
                              </div>

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span
                                    className={cn(
                                      "rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em]",
                                      node.type === "trigger"
                                        ? "bg-[#6366F1]/16 text-[#A5B4FC]"
                                        : "bg-white/[0.06] text-slate-300",
                                    )}
                                  >
                                    {node.type}
                                  </span>
                                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                                    {index === 0 ? "Start node" : `Step ${index}`}
                                  </span>
                                </div>

                                <div className="mt-3 flex items-start justify-between gap-4">
                                  <div className="min-w-0">
                                    <p className="text-base font-semibold text-white">
                                      {node.label}
                                    </p>
                                    <p className="mt-1.5 text-sm leading-relaxed text-slate-400">
                                      {nodeSummary(node, draft.triggerType)}
                                    </p>
                                  </div>

                                  {node.type === "action" ? (
                                    <div className="flex shrink-0 items-center gap-1">
                                      <button
                                        type="button"
                                        className="rounded-xl p-2 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          setSelectedNodeId(node.id);
                                          void moveSelectedNode("up");
                                        }}
                                      >
                                        <ArrowUp className="size-4" />
                                      </button>
                                      <button
                                        type="button"
                                        className="rounded-xl p-2 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          setSelectedNodeId(node.id);
                                          void moveSelectedNode("down");
                                        }}
                                      >
                                        <ArrowDown className="size-4" />
                                      </button>
                                      <button
                                        type="button"
                                        className="rounded-xl p-2 text-slate-400 transition hover:bg-red-500/10 hover:text-red-400"
                                        onClick={(event) => {
                                          event.stopPropagation();
                                          setSelectedNodeId(node.id);
                                          removeSelectedNode();
                                        }}
                                      >
                                        <Trash2 className="size-4" />
                                      </button>
                                    </div>
                                  ) : null}
                                </div>
                              </div>
                            </div>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-3 border-t border-white/10 px-5 py-4">
                <div className="flex flex-wrap gap-2">
                  {ACTION_TEMPLATES.map((template) => {
                    const Icon = template.icon;
                    return (
                      <button
                        key={template.actionKey}
                        type="button"
                        className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/[0.06]"
                        onClick={() => addActionNode(template)}
                      >
                        <Icon className="size-3.5" />
                        {template.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap justify-end gap-2">
                  {selectedWorkflow ? (
                    <>
                      <Button
                        type="button"
                        variant="outline"
                        className="rounded-2xl border-white/10 bg-white/[0.03] text-slate-100 hover:bg-white/[0.06]"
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

          <aside className="border-t border-white/10 bg-[#0D1523] xl:border-l xl:border-t-0">
            <div className="grid h-full min-h-[780px] grid-rows-[minmax(0,1fr)_minmax(260px,auto)]">
              <div className="overflow-y-auto p-4">
                <div className="rounded-[22px] border border-white/10 bg-[#111A2B] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                        Node inspector
                      </p>
                      <p className="mt-1 text-sm text-slate-300">
                        Selected node ki config yahan edit karo.
                      </p>
                    </div>
                    {selectedNode ? (
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-300">
                        {selectedNode.type}
                      </span>
                    ) : null}
                  </div>

                  {selectedNode ? (
                    <div className="mt-4 space-y-4">
                      <div className="rounded-2xl border border-white/10 bg-[#0A101B] p-4">
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                          Selected node
                        </p>
                        <p className="mt-2 text-base font-semibold text-white">
                          {selectedNode.label}
                        </p>
                        <p className="mt-1 text-sm text-slate-400">
                          {selectedNodeTemplate?.summary ?? "Configure this node."}
                        </p>
                      </div>

                      <label className="space-y-2 text-sm">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                          Label
                        </span>
                        <Input
                          value={selectedNode.label}
                          onChange={(event) =>
                            updateNode(selectedNode.id, {
                              label: event.target.value,
                            })
                          }
                          className="border-white/10 bg-[#0A101B] text-white placeholder:text-slate-500"
                        />
                      </label>

                      {selectedNode.type === "trigger" ? (
                        <label className="space-y-2 text-sm">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                            Trigger type
                          </span>
                          <select
                            value={draft.triggerType}
                            onChange={(event) =>
                              applyTriggerTemplate(
                                event.target.value as WorkflowTriggerType,
                              )
                            }
                            className="h-11 w-full rounded-xl border border-white/10 bg-[#0A101B] px-3 text-sm text-white outline-none"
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
                            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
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
                              className="h-11 w-full rounded-xl border border-white/10 bg-[#0A101B] px-3 text-sm text-white outline-none"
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
                              <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                                Config JSON
                              </span>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="rounded-xl border-white/10 bg-white/[0.03] text-slate-100 hover:bg-white/[0.06]"
                                onClick={applyConfigText}
                              >
                                Apply
                              </Button>
                            </div>
                            <textarea
                              value={configText}
                              onChange={(event) => setConfigText(event.target.value)}
                              onBlur={applyConfigText}
                              className="min-h-[240px] w-full rounded-2xl border border-white/10 bg-[#0A101B] px-4 py-3 font-mono text-xs text-slate-100 outline-none placeholder:text-slate-500"
                            />
                            {configError ? (
                              <p className="text-xs text-red-400">{configError}</p>
                            ) : null}
                          </div>

                          <div className="grid gap-2 sm:grid-cols-2">
                            <Button
                              type="button"
                              variant="outline"
                              className="rounded-2xl border-white/10 bg-white/[0.03] text-slate-100 hover:bg-white/[0.06]"
                              disabled={selectedNodeIndex <= 1}
                              onClick={() => moveSelectedNode("up")}
                            >
                              <ArrowUp className="size-4" />
                              Move up
                            </Button>
                            <Button
                              type="button"
                              variant="outline"
                              className="rounded-2xl border-white/10 bg-white/[0.03] text-slate-100 hover:bg-white/[0.06]"
                              disabled={selectedNodeIndex >= draft.nodes.length - 1}
                              onClick={() => moveSelectedNode("down")}
                            >
                              <ArrowDown className="size-4" />
                              Move down
                            </Button>
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <p className="mt-4 text-sm text-slate-500">
                      Select a node from the canvas to edit it.
                    </p>
                  )}
                </div>
              </div>

              <div className="border-t border-white/10 p-4">
                <div className="rounded-[22px] border border-white/10 bg-[#111A2B] p-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                        Execution output
                      </p>
                      <p className="mt-1 text-sm text-slate-300">
                        Prompt aur workflow runs ka result.
                      </p>
                    </div>
                    {selectedWorkflow?.runs?.length ? (
                      <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-300">
                        {selectedWorkflow.runs.length} runs
                      </span>
                    ) : null}
                  </div>

                  {feedback ? (
                    <div className="mt-4 rounded-2xl border border-white/10 bg-[#0A101B] px-4 py-3 text-sm text-slate-100">
                      {feedback}
                    </div>
                  ) : null}

                  <div className="mt-4 rounded-2xl border border-dashed border-white/10 bg-[#0A101B] p-4">
                    {result ? (
                      <pre className="overflow-x-auto whitespace-pre-wrap text-xs text-slate-400">
                        {prettyJson(result)}
                      </pre>
                    ) : (
                      <p className="text-sm text-slate-500">
                        Run a prompt or saved workflow to inspect the output here.
                      </p>
                    )}
                  </div>

                  {selectedWorkflow?.runs?.length ? (
                    <div className="mt-4 space-y-2">
                      {selectedWorkflow.runs.map((run) => (
                        <div
                          key={run.id}
                          className="rounded-2xl border border-white/10 bg-[#0A101B] px-4 py-3 text-sm"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="font-medium text-white">{run.status}</span>
                            <span className="text-xs text-slate-500">
                              {new Date(run.startedAt).toLocaleString()}
                            </span>
                          </div>
                          <p className="mt-2 text-xs text-slate-400">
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
