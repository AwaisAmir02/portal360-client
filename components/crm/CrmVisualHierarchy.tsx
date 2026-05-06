"use client";

import React, { useMemo } from "react";
import ReactFlow, {
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  MarkerType,
  Handle,
  Position,
} from "reactflow";
import "reactflow/dist/style.css";
import dagre from "dagre";
import { Building2, Shield, User, Landmark } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CrmEntityV2 } from "@/lib/crm/types";

// ─── Custom Entity Node ────────────────────────────────────────────────────────

interface EntityNodeData {
  label: string;
  entityType?: string;
  percentage?: string | number | null;
  subLabel?: string;
}

function EntityNode({ data, selected }: { data: EntityNodeData; selected?: boolean }) {
  const entityType = data.entityType ?? "";
  const Icon =
    entityType === "INDIVIDUAL"
      ? User
      : entityType === "TRUST" || entityType === "SUPERANNUATION_FUND"
        ? Shield
        : entityType === "SOLE_TRADER"
          ? Landmark
          : Building2;

  const typeLabel =
    entityType === "INDIVIDUAL"
      ? "Individual"
      : entityType === "TRUST"
        ? "Trust"
        : entityType === "SUPERANNUATION_FUND"
          ? "Superannuation Fund"
          : entityType === "SOLE_TRADER"
            ? "Sole Trader"
            : entityType === "PARTNERSHIP"
              ? "Partnership"
              : "Company";

  return (
    <div
      className={cn(
        "relative flex min-w-[200px] max-w-[240px] flex-col items-center gap-1.5 rounded-xl border-2 bg-white px-5 py-4 text-center shadow-md transition-all duration-150 dark:bg-slate-900",
        selected
          ? "border-indigo-500 shadow-indigo-200/60 dark:shadow-indigo-900/40"
          : "border-slate-200 dark:border-white/10",
      )}
    >
      <Handle type="target" position={Position.Top} style={{ opacity: 0, pointerEvents: "none" }} />

      {data.percentage != null && String(data.percentage).trim() !== "" && (
        <div className="absolute -top-5 left-1/2 -translate-x-1/2 flex h-10 w-10 items-center justify-center rounded-full border-4 border-white bg-indigo-600 text-[11px] font-bold text-white shadow-sm dark:border-slate-900 dark:bg-indigo-500">
          {data.percentage}%
        </div>
      )}

      <div className="flex items-center justify-center rounded-lg bg-indigo-50 p-2 dark:bg-indigo-500/15">
        <Icon className="size-5 text-indigo-600 dark:text-indigo-400" strokeWidth={1.5} />
      </div>

      <p className="max-w-[190px] truncate text-[13px] font-semibold leading-tight text-foreground">
        {data.label}
      </p>
      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:bg-white/10 dark:text-slate-400">
        {typeLabel}
      </span>

      {data.subLabel && (
        <div className="mt-1 flex items-center gap-1 rounded-full border border-indigo-200/60 bg-indigo-50 px-2.5 py-0.5 dark:border-indigo-500/30 dark:bg-indigo-500/10">
          <span className="size-1.5 rounded-full bg-indigo-400 dark:bg-indigo-500" />
          <span className="text-[10px] font-medium text-indigo-700 dark:text-indigo-300">{data.subLabel}</span>
        </div>
      )}

      <Handle type="source" position={Position.Bottom} style={{ opacity: 0, pointerEvents: "none" }} />
    </div>
  );
}

const nodeTypes = { entity: EntityNode };

// ─── Dagre Auto-Layout ─────────────────────────────────────────────────────────

const NODE_WIDTH = 240;
const NODE_HEIGHT = 130;

function getLayoutedElements(nodes: any[], edges: any[]) {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: "TB", nodesep: 100, ranksep: 140 });

  nodes.forEach((n) => g.setNode(n.id, { width: NODE_WIDTH, height: NODE_HEIGHT }));
  edges.forEach((e) => g.setEdge(e.source, e.target));

  dagre.layout(g);

  const layoutedNodes = nodes.map((n) => {
    const pos = g.node(n.id);
    return {
      ...n,
      targetPosition: Position.Top,
      sourcePosition: Position.Bottom,
      position: {
        x: pos.x - NODE_WIDTH / 2,
        y: pos.y - NODE_HEIGHT / 2,
      },
    };
  });

  return { nodes: layoutedNodes, edges };
}

// ─── Main Component ────────────────────────────────────────────────────────────

export function CrmVisualHierarchy({ data }: { data: any }) {
  const { nodes: initNodes, edges: initEdges } = useMemo(() => {
    if (!data?.entities?.length) return { nodes: [], edges: [] };

    const rawNodes: any[] = [];
    const rawEdges: any[] = [];
    const ownershipEdgeKeys = new Set<string>();

    // Ownership-based edges (solid indigo arrows with % badges)
    if (Array.isArray(data.ownerships)) {
      data.ownerships.forEach((o: any) => {
        if (!o.ownerEntityId || !o.entityId) return;
        const key = [o.ownerEntityId, o.entityId].join("->");
        ownershipEdgeKeys.add(key);
        rawEdges.push({
          id: "ow-" + key,
          source: o.ownerEntityId,
          target: o.entityId,
          type: "smoothstep",
          animated: true,
          style: { stroke: "#6366f1", strokeWidth: 2 },
          markerEnd: { type: MarkerType.ArrowClosed, color: "#6366f1" },
          label: o.percentage != null ? String(o.percentage) + "%" : undefined,
          labelStyle: { fontSize: 11, fill: "#4f46e5", fontWeight: 700 },
          labelBgStyle: { fill: "#eef2ff", borderRadius: 4 },
        });
      });
    }

    // Parent-entity fallback edges (dashed slate arrows — no ownership row)
    data.entities.forEach((e: CrmEntityV2) => {
      if (!e.parentEntityId) return;
      const key = [e.parentEntityId, e.id].join("->");
      if (ownershipEdgeKeys.has(key)) return;
      rawEdges.push({
        id: "par-" + key,
        source: e.parentEntityId,
        target: e.id,
        type: "smoothstep",
        style: { stroke: "#94a3b8", strokeWidth: 1.5, strokeDasharray: "6,4" },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#94a3b8" },
      });
    });

    // Nodes
    data.entities.forEach((e: CrmEntityV2) => {
      const incomingOwnership = Array.isArray(data.ownerships)
        ? data.ownerships.find((o: any) => o.entityId === e.id && o.ownerEntityId)
        : null;

      // Extract primary contact name to show which client this entity belongs to
      const contacts = (e as any).contacts ?? [];
      const primary = contacts.find((c: any) => c.isPrimaryContact) ?? contacts[0] ?? null;
      const clientName = primary
        ? `${primary.firstName ?? ""} ${primary.lastName ?? ""}`.trim() || null
        : null;

      rawNodes.push({
        id: e.id,
        type: "entity",
        position: { x: 0, y: 0 },
        data: {
          label: e.entityName,
          entityType: e.entityType,
          percentage: incomingOwnership?.percentage ?? null,
          subLabel: clientName ?? undefined,
        },
      });
    });

    return getLayoutedElements(rawNodes, rawEdges);
  }, [data]);

  const [nodes, , onNodesChange] = useNodesState(initNodes);
  const [edges, , onEdgesChange] = useEdgesState(initEdges);

  if (!data?.entities?.length) {
    return (
      <div className="flex h-[500px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/80 bg-muted/20">
        <Building2 className="size-9 text-muted-foreground/50" strokeWidth={1.25} />
        <p className="text-sm text-muted-foreground">No entities to display.</p>
        <p className="text-xs text-muted-foreground">Add ownership links between entities to see the hierarchy.</p>
      </div>
    );
  }

  return (
    <div className="h-[65vh] min-h-[520px] w-full overflow-hidden rounded-xl border border-border/70 bg-slate-50/50 dark:border-white/10 dark:bg-neutral-950/60">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.3 }}
        minZoom={0.15}
        maxZoom={1.5}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#e2e8f0" gap={20} size={1} />
        <Controls
          className="rounded-lg border border-border/70 bg-white shadow-sm dark:border-white/10 dark:bg-slate-900"
          showInteractive={false}
        />
      </ReactFlow>
    </div>
  );
}
