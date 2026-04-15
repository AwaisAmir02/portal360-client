"use client";

import * as React from "react";
import ReactFlow, {
  Background,
  Controls,
  MiniMap,
  MarkerType,
  addEdge,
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
      void fitView({ padding: 0.22, duration: 250 });
    });
    return () => window.cancelAnimationFrame(handle);
  }, [fitView, nodes, edges]);

  return (
    <div className="relative h-[calc(100vh-12rem)] min-h-[720px] overflow-hidden rounded-[20px] border border-slate-200 bg-[#F8FAFF] shadow-[0_10px_28px_rgba(15,23,42,0.06)]">
      <ReactFlow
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
        fitViewOptions={{ padding: 0.22 }}
        minZoom={0.35}
        maxZoom={1.5}
        defaultEdgeOptions={{
          type: "smoothstep",
          animated: true,
          markerEnd: { type: MarkerType.ArrowClosed },
          style: { stroke: "#6366F1", strokeWidth: 2 },
        }}
      >
        <Background gap={24} size={1} color="#D8E1FF" />
        <MiniMap
          nodeColor={(node) =>
            node.data.kind === "trigger" ? "#60A5FA" : "#6366F1"
          }
          maskColor="rgba(241,245,249,0.7)"
          className="!rounded-2xl !border !border-slate-200 !bg-white/90"
        />
        <Controls className="!rounded-2xl !border !border-slate-200 !bg-white/90 !shadow-none" />
      </ReactFlow>

      <div className="pointer-events-none absolute left-4 top-4 rounded-full border border-slate-200 bg-white/90 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-500 shadow-sm">
        Drag nodes here
      </div>
      {nodes.length <= 1 ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="max-w-sm rounded-[26px] border border-dashed border-[#C7D2FE] bg-white/88 px-5 py-4 text-center shadow-sm backdrop-blur">
            <p className="text-sm font-semibold text-slate-900">Build the flow</p>
            <p className="mt-1 text-xs text-slate-500">
              Drag an action from the left panel or connect nodes manually.
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
