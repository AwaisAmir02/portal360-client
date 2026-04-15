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

  return (
    <div className="relative h-full min-h-0 w-full overflow-hidden rounded-[16px] border border-slate-200 bg-[#F8FAFF] shadow-[0_12px_28px_rgba(15,23,42,0.06)]">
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
          style: { stroke: "#6366F1", strokeWidth: 2 },
        }}
      >
        <Background gap={24} size={1} color="#D8E1FF" />
        <Controls className="!rounded-xl !border !border-slate-200 !bg-white/90 !shadow-none" />
      </ReactFlow>

      <div className="pointer-events-none absolute left-4 top-4 rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500 shadow-sm">
        Drag nodes here
      </div>
    </div>
  );
}
