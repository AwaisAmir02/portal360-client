"use client";

import * as React from "react";
import ReactFlow, {
  Background,
  Controls,
  MarkerType,
  type Connection,
  type Edge,
  type OnEdgesChange,
  type OnNodesChange,
  type Node,
  useReactFlow,
} from "reactflow";
import { useTheme } from "next-themes";
import "reactflow/dist/style.css";

import { flowNodeTypes } from "@/components/automation/NodeTypes";
import {
  type FlowEdgeData,
  type FlowNodeData,
  type TemplatePayload,
} from "@/components/automation/automation-flow-kit";

export type FlowCanvasProps = {
  nodes: Node<FlowNodeData>[];
  edges: Edge<FlowEdgeData>[];
  onNodesChange: OnNodesChange;
  onEdgesChange: OnEdgesChange;
  onConnect: (connection: Connection) => void;
  onDropTemplate: (payload: TemplatePayload, position: { x: number; y: number }) => void;
  onSelectNode: (nodeId: string) => void;
  onDeleteNode: (nodeId: string) => void;
};

export function FlowCanvas({
  nodes,
  edges,
  onNodesChange,
  onEdgesChange,
  onConnect,
  onDropTemplate,
  onSelectNode,
  onDeleteNode,
}: FlowCanvasProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === "dark";
  const { fitView, screenToFlowPosition } = useReactFlow<FlowNodeData, FlowEdgeData>();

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

  React.useEffect(() => {
    if (!nodes.length) return;
    const handle = window.requestAnimationFrame(() => {
      void fitView({ padding: 0.14, duration: 220 });
    });
    return () => window.cancelAnimationFrame(handle);
  }, [fitView, nodes, edges]);

  const gridColor = isDark ? "rgba(255,255,255,0.07)" : "rgba(100,116,154,0.22)";

  return (
    <div className="relative h-full min-h-0 w-full overflow-hidden rounded-[16px] border border-border bg-muted/30 shadow-sm dark:bg-muted/20">
      <ReactFlow
        style={{ width: "100%", height: "100%" }}
        nodes={nodes}
        edges={edges}
        nodeTypes={flowNodeTypes}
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
        fitViewOptions={{ padding: 0.14 }}
        minZoom={0.45}
        maxZoom={1.5}
        defaultEdgeOptions={{
          type: "smoothstep",
          animated: true,
          markerEnd: { type: MarkerType.ArrowClosed },
          style: { stroke: "var(--primary)", strokeWidth: 2 },
        }}
      >
        <Background gap={24} size={1} color={gridColor} />
        <Controls className="!rounded-xl !border !border-border !bg-card !shadow-none" />
      </ReactFlow>

      <div className="pointer-events-none absolute left-4 top-4 rounded-full border border-border bg-background/90 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground shadow-sm backdrop-blur-sm dark:bg-card/95">
        Build your flow
      </div>
    </div>
  );
}
