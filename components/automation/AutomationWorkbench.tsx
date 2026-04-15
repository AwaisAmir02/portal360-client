"use client";

import * as React from "react";
import ReactFlow, {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlowProvider,
  addEdge,
  type Connection,
  type Edge,
  type Node,
  type OnEdgesChange,
  type OnNodesChange,
  type NodeProps,
  useEdgesState,
  useNodesState,
  useReactFlow,
} from "reactflow";
import "reactflow/dist/style.css";

import {
  ArrowRight,
  Building2,
  FolderOpen,
  ListTodo,
  Mail,
  MessageSquareText,
  MousePointerClick,
  Play,
  Sparkles,
  Workflow,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FlowCanvas } from "@/components/automation/FlowCanvas";
import { Inspector } from "@/components/automation/Inspector";
import { Sidebar } from "@/components/automation/Sidebar";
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
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

type DraftState = {
  workflowId?: string;
  name: string;
  description: string;
  triggerType: WorkflowTriggerType;
  status: "DRAFT" | "ACTIVE" | "PAUSED";
  sourcePrompt?: string;
};

type PromptTriggerMode = "AUTO" | WorkflowTriggerType;
type ActionCategory = "Communication" | "CRM" | "Workspace";
type BuilderNodeKind = "trigger" | "action";
type BuilderNodeIcon =
  | "trigger-manual"
  | "trigger-task"
  | "send-chat"
  | "send-email"
  | "create-task"
  | "create-entity"
  | "create-worksheet";

type TriggerTemplate = {
  label: string;
  triggerType: WorkflowTriggerType;
  summary: string;
  icon: React.ComponentType<{ className?: string }>;
  iconKey: BuilderNodeIcon;
};

type ActionTemplate = {
  label: string;
  actionKey: NonNullable<WorkflowNode["actionKey"]>;
  summary: string;
  icon: React.ComponentType<{ className?: string }>;
  iconKey: BuilderNodeIcon;
  category: ActionCategory;
  connectorLabel: string;
  defaultConfig: Record<string, unknown>;
};

type FlowNodeData = {
  kind: BuilderNodeKind;
  iconKey: BuilderNodeIcon;
  title: string;
  summary: string;
  connectorLabel?: string;
  actionKey?: NonNullable<WorkflowNode["actionKey"]>;
  triggerType?: WorkflowTriggerType;
  config: Record<string, unknown>;
};

type FlowEdgeData = {
  label?: string;
};

type TemplatePayload =
  | { kind: "trigger"; triggerType: WorkflowTriggerType }
  | { kind: "action"; actionKey: NonNullable<WorkflowNode["actionKey"]> };

const NODE_ICONS: Record<BuilderNodeIcon, React.ComponentType<{ className?: string }>> =
  {
    "trigger-manual": MousePointerClick,
    "trigger-task": Workflow,
    "send-chat": MessageSquareText,
    "send-email": Mail,
    "create-task": ListTodo,
    "create-entity": Building2,
    "create-worksheet": FolderOpen,
  };

const TRIGGER_TEMPLATES: TriggerTemplate[] = [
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

const ACTION_TEMPLATES: ActionTemplate[] = [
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

const ACTION_CATEGORY_ORDER: ActionCategory[] = ["Communication", "CRM", "Workspace"];

function safeJson(value: unknown) {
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

function defaultId(prefix: string) {
  return `${prefix}-${globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2, 10)}`;
}

function getTemplateIcon(iconKey: BuilderNodeIcon) {
  return NODE_ICONS[iconKey] ?? Sparkles;
}

function getTriggerTemplate(triggerType: WorkflowTriggerType) {
  return (
    TRIGGER_TEMPLATES.find((item) => item.triggerType === triggerType) ??
    TRIGGER_TEMPLATES[0]
  );
}

function getActionTemplate(actionKey?: string) {
  return ACTION_TEMPLATES.find((item) => item.actionKey === actionKey) ?? null;
}

function stripInternalConfig(config: Record<string, unknown> | undefined) {
  const next = { ...(config ?? {}) };
  delete next.__ui;
  return next;
}

const CANVAS_LAYOUT = {
  x: 220,
  startY: 88,
  gapY: 204,
} as const;

function layoutNodesVertically(nodes: Node<FlowNodeData>[]) {
  const trigger = nodes.find((node) => node.data.kind === "trigger");
  const actions = nodes.filter((node) => node.data.kind !== "trigger");
  const ordered = trigger ? [trigger, ...actions] : actions;
  return ordered.map((node, index) => ({
    ...node,
    position: {
      x: CANVAS_LAYOUT.x,
      y: CANVAS_LAYOUT.startY + index * CANVAS_LAYOUT.gapY,
    },
  }));
}

function buildTriggerNode(
  triggerType: WorkflowTriggerType,
  position: { x: number; y: number },
  nodeId = "trigger-1",
): Node<FlowNodeData> {
  const template = getTriggerTemplate(triggerType);
  return {
    id: nodeId,
    type: "automation",
    position,
    data: {
      kind: "trigger",
      iconKey: template.iconKey,
      title: template.label,
      summary: template.summary,
      triggerType,
      config: {},
    },
  };
}

function buildActionNode(
  template: ActionTemplate,
  position: { x: number; y: number },
  config?: Record<string, unknown>,
  nodeId?: string,
): Node<FlowNodeData> {
  return {
    id: nodeId ?? defaultId("action"),
    type: "automation",
    position,
    data: {
      kind: "action",
      iconKey: template.iconKey,
      title: template.label,
      summary: template.summary,
      actionKey: template.actionKey,
      connectorLabel: template.connectorLabel,
      config: {
        ...structuredClone(template.defaultConfig),
        ...(config ?? {}),
      },
    },
  };
}

function buildEdges(nodes: Node<FlowNodeData>[]) {
  const sorted = [...nodes].sort(
    (a, b) => a.position.y - b.position.y || a.position.x - b.position.x,
  );
  const edges: Edge<FlowEdgeData>[] = [];
  for (let index = 1; index < sorted.length; index += 1) {
    const source = sorted[index - 1];
    const target = sorted[index];
    edges.push({
      id: `edge-${source.id}-${target.id}`,
      source: source.id,
      target: target.id,
      type: "smoothstep",
      animated: true,
      markerEnd: { type: MarkerType.ArrowClosed },
      style: { stroke: "#6366F1", strokeWidth: 2 },
      data: { label: "next" },
    });
  }
  return edges;
}

function workflowToCanvas(workflow: WorkflowAutomation) {
  const sourceNodes = workflow.nodes?.length
    ? [...workflow.nodes].sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    : [];

  const normalizedSourceNodes =
    sourceNodes.length && sourceNodes[0]?.type === "trigger"
      ? sourceNodes
      : [createFallbackTrigger(workflow.triggerType), ...sourceNodes];

  const nodes = layoutNodesVertically(
    normalizedSourceNodes.map((node) => {
      if (node.type === "trigger") {
        const template = getTriggerTemplate(workflow.triggerType);
        return {
          id: node.id,
          type: "automation",
          position: { x: CANVAS_LAYOUT.x, y: CANVAS_LAYOUT.startY },
          data: {
            kind: "trigger",
            iconKey: template.iconKey,
            title: node.label,
            summary: template.summary,
            triggerType: workflow.triggerType,
            config: stripInternalConfig(node.config),
          },
        } satisfies Node<FlowNodeData>;
      }

      const template = getActionTemplate(node.actionKey) ?? ACTION_TEMPLATES[0];
      return {
        id: node.id,
        type: "automation",
        position: { x: CANVAS_LAYOUT.x, y: CANVAS_LAYOUT.startY },
        data: {
          kind: "action",
          iconKey: template.iconKey,
          title: node.label,
          summary: template.summary,
          actionKey: node.actionKey ?? template.actionKey,
          connectorLabel: template.connectorLabel,
          config: stripInternalConfig(node.config),
        },
      } satisfies Node<FlowNodeData>;
    }),
  );

  const edges = workflow.edges?.length ? workflow.edges.map((edge) => ({
    id: edge.id,
    source: edge.source,
    target: edge.target,
    label: edge.label,
    type: "smoothstep",
    animated: true,
    markerEnd: { type: MarkerType.ArrowClosed },
    style: { stroke: "#6366F1", strokeWidth: 2 },
    data: { label: edge.label ?? "next" },
  })) : buildEdges(nodes);

  return { nodes, edges };
}

function createFallbackTrigger(triggerType: WorkflowTriggerType): WorkflowNode {
  const template = getTriggerTemplate(triggerType);
  return {
    id: "trigger-1",
    type: "trigger",
    label: template.label,
    order: 0,
  };
}

function canvasToWorkflowNodes(nodes: Node<FlowNodeData>[]): WorkflowNode[] {
  const sorted = [...nodes].sort(
    (a, b) => a.position.y - b.position.y || a.position.x - b.position.x,
  );
  return sorted.map((node, index) => {
    const baseConfig = stripInternalConfig(node.data.config);
    const config = {
      ...baseConfig,
      __ui: { position: node.position },
    };
    if (node.data.kind === "trigger") {
      return {
        id: node.id,
        type: "trigger",
        label: node.data.title,
        order: index,
      };
    }
    return {
      id: node.id,
      type: "action",
      label: node.data.title,
      actionKey: node.data.actionKey,
      config,
      order: index,
    };
  });
}

function canvasToWorkflowPayload(
  draft: DraftState,
  nodes: Node<FlowNodeData>[],
  edges: Edge<FlowEdgeData>[],
): CreateWorkflowPayload {
  const workflowNodes = canvasToWorkflowNodes(nodes);
  const workflowEdges = [...edges]
    .sort((a, b) => {
      const sourceA = nodes.findIndex((node) => node.id === a.source);
      const sourceB = nodes.findIndex((node) => node.id === b.source);
      return sourceA - sourceB;
    })
    .map((edge, index) => ({
      id: edge.id || `edge-${index + 1}`,
      source: edge.source,
      target: edge.target,
      label: String(edge.label ?? edge.data?.label ?? "next"),
    }));

  const triggerNode =
    workflowNodes.find((node) => node.type === "trigger") ?? workflowNodes[0];

  return {
    name: draft.name.trim() || "Untitled automation",
    description: draft.description.trim() || undefined,
    status: draft.status,
    triggerType: draft.triggerType,
    sourcePrompt: draft.sourcePrompt,
    nodes: workflowNodes,
    edges: workflowEdges.length ? workflowEdges : buildEdges(nodes).map((edge) => ({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      label: String(edge.label ?? edge.data?.label ?? "next"),
    })),
    triggerConfig: triggerNode?.type === "trigger" ? { __ui: { position: nodes.find((node) => node.id === triggerNode.id)?.position } } : undefined,
  };
}

function createSelectedConfigText(node: Node<FlowNodeData> | undefined) {
  if (!node) return "{}";
  return safeJson(stripInternalConfig(node.data.config));
}

function findDropSourceId(nodes: Node<FlowNodeData>[], dropY: number) {
  const candidates = [...nodes]
    .filter((node) => node.position.y <= dropY || node.data.kind === "trigger")
    .sort((a, b) => b.position.y - a.position.y || a.position.x - b.position.x);
  return candidates[0]?.id ?? nodes[0]?.id;
}

function AutomationNode({ data, selected }: NodeProps<FlowNodeData>) {
  const Icon = getTemplateIcon(data.iconKey);
  const isTrigger = data.kind === "trigger";

  return (
    <div
      className={cn(
        "relative min-w-[250px] rounded-[22px] border px-4 py-4 shadow-[0_1px_0_rgba(255,255,255,0.55)_inset]",
        "transition duration-200",
        selected
          ? "border-[#6366F1]/60 bg-white shadow-[0_16px_42px_rgba(79,70,229,0.16)]"
          : "border-slate-200 bg-white hover:border-[#A5B4FC] hover:shadow-[0_10px_30px_rgba(15,23,42,0.07)]",
      )}
    >
      {!isTrigger ? (
        <Handle
          type="target"
          position={Position.Top}
          className="!h-3 !w-3 !border-2 !border-white !bg-[#6366F1]"
        />
      ) : null}
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-2xl border",
            isTrigger
              ? "border-[#93C5FD]/70 bg-[#EFF6FF] text-[#2563EB]"
              : "border-[#C7D2FE]/70 bg-[#EEF2FF] text-[#4F46E5]",
          )}
        >
          <Icon className="size-4.5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-600">
              {isTrigger ? "Trigger" : "Action"}
            </span>
            {data.connectorLabel ? (
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-slate-500">
                {data.connectorLabel}
              </span>
            ) : null}
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-900">{data.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">{data.summary}</p>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-3 !w-3 !border-2 !border-white !bg-[#6366F1]"
      />
    </div>
  );
}

type FlowStageProps = {
  nodes: Node<FlowNodeData>[];
  edges: Edge<FlowEdgeData>[];
  onNodesChange: OnNodesChange;
  onEdgesChange: OnEdgesChange;
  onConnect: (connection: Connection) => void;
  onDropTemplate: (payload: TemplatePayload, position: { x: number; y: number }) => void;
  onSelectNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
};

function FlowStage({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onDropTemplate,
  onSelectNode,
  onDeleteNode,
}: FlowStageProps) {
  const { screenToFlowPosition } = useReactFlow<FlowNodeData, FlowEdgeData>();

  const handleDrop = React.useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      const raw = event.dataTransfer.getData("application/x-portal-flow");
      if (!raw) return;
      const payload = JSON.parse(raw) as TemplatePayload;
      const position = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      onDropTemplate(payload, position);
    },
    [onDropTemplate, screenToFlowPosition],
  );

  const handleDragOver = React.useCallback((event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
  }, []);

  return (
    <div className="relative h-full min-h-[720px] overflow-hidden rounded-[28px] border border-slate-200 bg-[#F8FAFF] shadow-[0_18px_60px_rgba(15,23,42,0.08)]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={{ automation: AutomationNode }}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onNodeClick={(_, node) => onSelectNode(node.id)}
        onPaneClick={() => onSelectNode("")}
        onNodesDelete={(deleted) => {
          deleted.forEach((node) => onDeleteNode(node.id));
        }}
        fitView
        minZoom={0.35}
        maxZoom={1.5}
        defaultEdgeOptions={{
          type: "smoothstep",
          animated: true,
          markerEnd: { type: MarkerType.ArrowClosed },
          style: { stroke: "#6366F1", strokeWidth: 2 },
        }}
      >
        <Background gap={28} size={1} color="#D8E1FF" />
        <Controls className="!rounded-xl !border !border-slate-200 !bg-white/90 !shadow-none" />
      </ReactFlow>

      <div className="pointer-events-none absolute left-5 top-5 rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500 shadow-sm">
        Drag nodes here
      </div>
    </div>
  );
}

function AutomationWorkbenchContent({
  preferredWorksheetName,
}: {
  preferredWorksheetName?: string;
} = {}) {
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
  const [draft, setDraft] = React.useState<DraftState>({
    name: "",
    description: "",
    triggerType: "MANUAL",
    status: "DRAFT",
  });
  const [nodes, setNodes, onNodesChange] = useNodesState<FlowNodeData>([
    buildTriggerNode("MANUAL", { x: 180, y: 120 }),
  ]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<FlowEdgeData>([]);
  const [selectedNodeId, setSelectedNodeId] = React.useState<string>("trigger-1");
  const [prompt, setPrompt] = React.useState("");
  const [promptTargetWorksheetId, setPromptTargetWorksheetId] = React.useState("");
  const [promptTrigger, setPromptTrigger] = React.useState<PromptTriggerMode>("AUTO");
  const [configText, setConfigText] = React.useState("{}");
  const [configError, setConfigError] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<Record<string, unknown> | null>(null);
  const [feedback, setFeedback] = React.useState<string | null>(null);
  const { data: worksheetsForPrompt = [] } = useWorksheetsListQuery();

  const groupedActionTemplates = React.useMemo(
    () =>
      ACTION_CATEGORY_ORDER.map((category) => ({
        category,
        templates: ACTION_TEMPLATES.filter((template) => template.category === category),
      })).filter((group) => group.templates.length > 0),
    [],
  );

  const selectedWorkflow =
    workflows.find((item) => item.id === selectedWorkflowId) ?? null;
  const selectedNode =
    nodes.find((node) => node.id === selectedNodeId) ?? nodes[0] ?? null;

  React.useEffect(() => {
    if (promptTargetWorksheetId) return;
    const preferred = preferredWorksheetName?.trim();
    if (preferred) {
      const match = worksheetsForPrompt.find((w) => {
        if (w.name === preferred) return true;
        const suffix = w.name.includes(" / ")
          ? w.name.split(" / ").slice(1).join(" / ")
          : w.name;
        return suffix === preferred;
      });
      if (match) {
        setPromptTargetWorksheetId(match.id);
        return;
      }
    }
    if (worksheetsForPrompt.length === 1) {
      setPromptTargetWorksheetId(worksheetsForPrompt[0].id);
    }
  }, [preferredWorksheetName, promptTargetWorksheetId, worksheetsForPrompt]);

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
    const canvas = workflowToCanvas(active);
    setDraft({
      workflowId: active.id,
      name: active.name,
      description: active.description || "",
      triggerType: active.triggerType,
      status: normalizeDraftStatus(active.status),
      sourcePrompt: active.sourcePrompt || undefined,
    });
    setNodes(canvas.nodes.length ? canvas.nodes : layoutNodesVertically([buildTriggerNode(active.triggerType, { x: CANVAS_LAYOUT.x, y: CANVAS_LAYOUT.startY })]));
    setEdges(canvas.edges);
    setSelectedNodeId(canvas.nodes[0]?.id ?? "trigger-1");
    setFeedback(null);
    setResult(null);
  }, [selectedWorkflowId, setEdges, setNodes, workflows]);

  React.useEffect(() => {
    setConfigText(createSelectedConfigText(selectedNode ?? undefined));
    setConfigError(null);
  }, [selectedNode?.id]);

  const orderedNodes = React.useMemo(
    () =>
      [...nodes].sort(
        (a, b) => a.position.y - b.position.y || a.position.x - b.position.x,
      ),
    [nodes],
  );

  const addNodeAtEnd = React.useCallback((template: ActionTemplate) => {
    setNodes((current) => {
      const newNode = buildActionNode(
        template,
        { x: CANVAS_LAYOUT.x, y: CANVAS_LAYOUT.startY },
        undefined,
      );
      const next = layoutNodesVertically([...current, newNode]);
      const appendedNode = next[next.length - 1] ?? newNode;
      const sourceId = findDropSourceId(next, appendedNode.position.y);
      if (sourceId) {
        setEdges((currentEdges) =>
          addEdge(
            {
              id: `edge-${sourceId}-${appendedNode.id}`,
              source: sourceId,
              target: appendedNode.id,
              type: "smoothstep",
              animated: true,
              markerEnd: { type: MarkerType.ArrowClosed },
              style: { stroke: "#6366F1", strokeWidth: 2 },
              data: { label: "next" },
            },
            currentEdges,
          ),
        );
      }
      setSelectedNodeId(appendedNode.id);
      return next;
    });
  }, [setEdges, setNodes]);

  const handleDropTemplate = React.useCallback(
    (payload: TemplatePayload, _position: { x: number; y: number }) => {
      if (payload.kind === "trigger") {
        setNodes((current) => {
          const nextNodes = current.some((node) => node.data.kind === "trigger")
            ? current.map((node) =>
                node.data.kind === "trigger"
                  ? {
                      ...node,
                      position: { x: CANVAS_LAYOUT.x, y: CANVAS_LAYOUT.startY },
                      data: {
                        ...node.data,
                        title:
                          getTriggerTemplate(payload.triggerType).label,
                        summary:
                          getTriggerTemplate(payload.triggerType).summary,
                        iconKey:
                          getTriggerTemplate(payload.triggerType).iconKey,
                        triggerType: payload.triggerType,
                      },
                      }
                  : node,
              )
            : [buildTriggerNode(payload.triggerType, { x: CANVAS_LAYOUT.x, y: CANVAS_LAYOUT.startY }, "trigger-1"), ...current];
          const laidOut = layoutNodesVertically(nextNodes);
          const triggerId =
            laidOut.find((node) => node.data.kind === "trigger")?.id ?? "trigger-1";
          const cleanedEdges = edges.filter(
            (edge) =>
              edge.source !== triggerId ||
              laidOut.some((node) => node.id === edge.target),
          );
          setEdges(
            cleanedEdges.length
              ? cleanedEdges
              : buildEdges(laidOut),
          );
          setSelectedNodeId(triggerId);
          setDraft((prev) => ({ ...prev, triggerType: payload.triggerType }));
          return laidOut;
        });
        return;
      }

      const template = getActionTemplate(payload.actionKey) ?? ACTION_TEMPLATES[0];
      const nextNode = buildActionNode(template, { x: CANVAS_LAYOUT.x, y: CANVAS_LAYOUT.startY });
      setNodes((current) => {
        const next = layoutNodesVertically([...current, nextNode]);
        const appendedNode = next[next.length - 1] ?? nextNode;
        const sourceId = findDropSourceId(next, appendedNode.position.y);
        if (sourceId) {
          setEdges((currentEdges) =>
            addEdge(
              {
                id: `edge-${sourceId}-${appendedNode.id}`,
                source: sourceId,
                target: appendedNode.id,
                type: "smoothstep",
                animated: true,
                markerEnd: { type: MarkerType.ArrowClosed },
                style: { stroke: "#6366F1", strokeWidth: 2 },
                data: { label: "next" },
              },
              currentEdges,
            ),
          );
        }
        setSelectedNodeId(appendedNode.id);
        return next;
      });
    },
    [edges, setEdges, setNodes],
  );

  const onConnect = React.useCallback(
    (connection: Connection) => {
      setEdges((current) =>
        addEdge(
          {
            ...connection,
            id: `edge-${connection.source}-${connection.target}`,
            type: "smoothstep",
            animated: true,
            markerEnd: { type: MarkerType.ArrowClosed },
            style: { stroke: "#6366F1", strokeWidth: 2 },
            data: { label: "next" },
          },
          current,
        ),
      );
    },
    [setEdges],
  );

  const updateNode = React.useCallback(
    (nodeId: string, patch: Partial<Node<FlowNodeData>["data"]>) => {
      setNodes((current) =>
        current.map((node) =>
          node.id === nodeId ? { ...node, data: { ...node.data, ...patch } } : node,
        ),
      );
    },
    [setNodes],
  );

  const deleteNode = React.useCallback(
    (nodeId: string) => {
      setNodes((current) => current.filter((node) => node.id !== nodeId));
      setEdges((current) =>
        current.filter((edge) => edge.source !== nodeId && edge.target !== nodeId),
      );
      setSelectedNodeId((current) => (current === nodeId ? "" : current));
    },
    [setEdges, setNodes],
  );

  const applyConfigText = React.useCallback(() => {
    if (!selectedNode) return;
    try {
      const parsed = JSON.parse(configText) as Record<string, unknown>;
      updateNode(selectedNode.id, {
        config: {
          ...parsed,
          __ui: { position: selectedNode.position },
        },
      });
      setConfigError(null);
    } catch {
      setConfigError("Invalid JSON. Fix the config before saving.");
    }
  }, [configText, selectedNode, updateNode]);

  const saveDraft = React.useCallback(async () => {
    setFeedback(null);
    setResult(null);
    const payload: CreateWorkflowPayload = canvasToWorkflowPayload(draft, nodes, edges);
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
  }, [createWorkflow, draft, edges, nodes, updateWorkflow]);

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
        const canvas = workflowToCanvas(response.workflow);
        setSelectedWorkflowId(response.workflow.id);
        setDraft({
          workflowId: response.workflow.id,
          name: response.workflow.name,
          description: response.workflow.description || "",
          status: normalizeDraftStatus(response.workflow.status),
          triggerType: response.workflow.triggerType,
          sourcePrompt: response.workflow.sourcePrompt || undefined,
        });
        setNodes(canvas.nodes);
        setEdges(canvas.edges);
        setSelectedNodeId(canvas.nodes[0]?.id ?? "trigger-1");
        void workflowsQuery.refetch();
        setFeedback("Workflow draft saved.");
        return;
      }
      if (response.draft) {
        const workflowDraft = response.draft;
        const canvas = workflowToCanvas({
          id: "draft",
          name: workflowDraft.name,
          description: workflowDraft.description,
          status: normalizeDraftStatus(workflowDraft.status),
          triggerType: workflowDraft.triggerType,
          sourcePrompt: workflowDraft.sourcePrompt,
          nodes: workflowDraft.nodes,
          edges: workflowDraft.edges,
          triggerConfig: workflowDraft.triggerConfig,
          lastRunAt: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          runs: [],
        });
        setSelectedWorkflowId(null);
        setDraft({
          name: workflowDraft.name,
          description: workflowDraft.description || "",
          status: normalizeDraftStatus(workflowDraft.status),
          triggerType: workflowDraft.triggerType,
          sourcePrompt: workflowDraft.sourcePrompt,
        });
        setNodes(canvas.nodes);
        setEdges(canvas.edges);
        setSelectedNodeId(canvas.nodes[0]?.id ?? "trigger-1");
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
      setSelectedWorkflowId(null);
      setDraft({
        name: "",
        description: "",
        triggerType: "MANUAL",
        status: "DRAFT",
      });
      setNodes(layoutNodesVertically([buildTriggerNode("MANUAL", { x: CANVAS_LAYOUT.x, y: CANVAS_LAYOUT.startY })]));
      setEdges([]);
      setSelectedNodeId("trigger-1");
      setFeedback("Workflow archived.");
    } catch (error) {
      setFeedback(apiErrorMessage(error));
    }
  }, [archiveWorkflow, selectedWorkflow]);

  const startNewWorkflow = React.useCallback(() => {
    setSelectedWorkflowId(null);
    setDraft({
      name: "",
      description: "",
      triggerType: "MANUAL",
      status: "DRAFT",
    });
    setNodes(layoutNodesVertically([buildTriggerNode("MANUAL", { x: CANVAS_LAYOUT.x, y: CANVAS_LAYOUT.startY })]));
    setEdges([]);
    setSelectedNodeId("trigger-1");
    setFeedback(null);
    setResult(null);
  }, [setEdges, setNodes]);

  const setTriggerTemplate = React.useCallback((triggerType: WorkflowTriggerType) => {
    setDraft((prev) => ({ ...prev, triggerType }));
    setNodes((current) =>
      current.map((node) => {
        if (node.data.kind !== "trigger") return node;
        const template = getTriggerTemplate(triggerType);
        return {
          ...node,
          data: {
            ...node.data,
            title: template.label,
            summary: template.summary,
            iconKey: template.iconKey,
            triggerType,
          },
        };
      }),
    );
  }, [setNodes]);

  const setActionTemplate = React.useCallback(
    (nodeId: string, actionKey: string) => {
      const template = getActionTemplate(actionKey) ?? ACTION_TEMPLATES[0];
      updateNode(nodeId, {
        kind: "action",
        iconKey: template.iconKey,
        title: template.label,
        summary: template.summary,
        actionKey: template.actionKey,
        connectorLabel: template.connectorLabel,
        config: {
          ...structuredClone(template.defaultConfig),
          __ui: { position: selectedNode?.position ?? { x: 120, y: 120 } },
        },
      });
    },
    [selectedNode?.position, updateNode],
  );

  const moveSelectedNode = React.useCallback(
    (direction: "up" | "down") => {
      if (!selectedNode) return;
      const delta = direction === "up" ? -120 : 120;
      const nextPosition = {
        x: selectedNode.position.x,
        y: Math.max(40, selectedNode.position.y + delta),
      };
      updateNode(selectedNode.id, {
        config: {
          ...selectedNode.data.config,
          __ui: { position: nextPosition },
        },
      });
      setNodes((current) =>
        current.map((node) =>
          node.id === selectedNode.id
            ? { ...node, position: nextPosition }
            : node,
        ),
      );
    },
    [selectedNode, setNodes, updateNode],
  );

  const stats = {
    workflows: workflows.length,
    nodes: nodes.length,
    edges: edges.length,
  };

  return (
    <div className="automation-page h-[calc(100vh-8rem)] min-h-[760px] w-full overflow-hidden bg-[#EEF3FB] text-slate-900">
      <div className="grid h-full min-h-0 w-full gap-2 lg:grid-cols-[240px_minmax(0,1fr)_260px]">
        <Sidebar
          draft={draft}
          groupedActionTemplates={groupedActionTemplates}
          triggerTemplates={TRIGGER_TEMPLATES}
          onTriggerSelect={setTriggerTemplate}
          onActionAdd={addNodeAtEnd}
        />

        <main className="relative flex min-w-0 min-h-0 w-full flex-col overflow-hidden rounded-[18px] border border-slate-200/80 bg-white/70 shadow-[0_14px_30px_rgba(15,23,42,0.05)] backdrop-blur">
          <div className="pointer-events-none absolute inset-x-2 top-2 z-20">
            <div className="flex flex-wrap items-center gap-2 rounded-[14px] border border-slate-200/80 bg-white/92 px-2.5 py-2 shadow-[0_8px_20px_rgba(15,23,42,0.06)] backdrop-blur">
              <Input
                value={draft.name}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, name: event.target.value }))
                }
                placeholder="Untitled workflow"
                className="pointer-events-auto h-9 min-w-0 flex-1 border-slate-200 bg-slate-50 text-sm text-slate-900"
              />
              <select
                value={selectedWorkflowId ?? ""}
                onChange={(event) =>
                  event.target.value ? setSelectedWorkflowId(event.target.value) : startNewWorkflow()
                }
                className="pointer-events-auto h-9 w-[180px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none"
              >
                <option value="">New workflow</option>
                {workflows.map((workflow) => (
                  <option key={workflow.id} value={workflow.id}>
                    {workflow.name}
                  </option>
                ))}
              </select>
              <select
                value={draft.status}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    status: event.target.value as DraftState["status"],
                  }))
                }
                className="pointer-events-auto h-9 w-[122px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none"
              >
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="PAUSED">Paused</option>
              </select>
              <div className="hidden items-center gap-2 xl:flex">
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-500">
                  Nodes {orderedNodes.length}
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-500">
                  Edges {edges.length}
                </span>
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] text-slate-500">
                  Workflows {stats.workflows}
                </span>
              </div>
              <div className="pointer-events-auto ml-auto flex items-center gap-2">
                {selectedWorkflow ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-9 rounded-xl border-slate-200 bg-white text-slate-700"
                    disabled={runSavedWorkflow.isPending}
                    onClick={() => void handleRunSelectedWorkflow()}
                  >
                    <Play className="size-4" />
                    Run
                  </Button>
                ) : null}
                {selectedWorkflow ? (
                  <Button
                    type="button"
                    variant="destructive"
                    className="h-9 rounded-xl"
                    disabled={archiveWorkflow.isPending}
                    onClick={() => void handleArchiveSelectedWorkflow()}
                  >
                    Archive
                  </Button>
                ) : null}
                <Button
                  type="button"
                  className="h-9 rounded-xl bg-[#4F46E5] text-white hover:bg-[#4338CA]"
                  disabled={createWorkflow.isPending || updateWorkflow.isPending}
                  onClick={() => void saveDraft()}
                >
                  {draft.workflowId ? "Update" : "Save"}
                  <ArrowRight className="size-4" />
                </Button>
              </div>
            </div>
          </div>

          <div className="relative flex min-h-0 flex-1 overflow-hidden">
            <FlowCanvas
              nodes={nodes}
              edges={edges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onDropTemplate={handleDropTemplate}
              onSelectNode={(nodeId) => setSelectedNodeId(nodeId)}
              onDeleteNode={deleteNode}
            />
          </div>
          {feedback ? (
            <div className="pointer-events-none absolute bottom-3 left-3 z-20 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 shadow-[0_8px_18px_rgba(15,23,42,0.08)]">
              {feedback}
            </div>
          ) : null}
        </main>

        <Inspector
          selectedNode={
            selectedNode
              ? {
                  id: selectedNode.id,
                  data: selectedNode.data,
                }
              : null
          }
          configText={configText}
          configError={configError}
          onNodeLabelChange={(nodeId, label) =>
            updateNode(nodeId, { title: label })
          }
          onTriggerTypeChange={(nodeId, triggerType) => {
            const template = getTriggerTemplate(triggerType);
            setTriggerTemplate(triggerType);
            updateNode(nodeId, {
              triggerType,
              iconKey: template.iconKey,
              summary: template.summary,
            });
            setDraft((prev) => ({ ...prev, triggerType }));
          }}
          onActionTypeChange={(nodeId, actionKey) =>
            setActionTemplate(nodeId, actionKey)
          }
          onConfigTextChange={setConfigText}
          onApplyConfig={applyConfigText}
          onDeleteNode={deleteNode}
          onMoveNode={moveSelectedNode}
        />
      </div>
    </div>
  );
}

export function AutomationWorkbench(
  props: Parameters<typeof AutomationWorkbenchContent>[0],
) {
  return (
    <ReactFlowProvider>
      <AutomationWorkbenchContent {...props} />
    </ReactFlowProvider>
  );
}

export default AutomationWorkbench;
