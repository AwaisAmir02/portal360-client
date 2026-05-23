"use client";

import React, { useMemo, useState, useEffect } from "react";
import ReactFlow, {
  MiniMap,
  Controls,
  Background,
  Handle,
  Position,
  useNodesState,
  useEdgesState,
  Edge,
  Node,
} from "reactflow";
import "reactflow/dist/style.css";
import dagre from "dagre";
import {
  Building2,
  Users,
  User,
  Mail,
  Phone,
  ChevronDown,
  ChevronUp,
  Star,
  Maximize2,
  ZoomIn,
  ZoomOut,
  Network,
  X,
  ShieldCheck,
  Percent,
  CheckCircle2,
  FileCheck2,
  AlertTriangle,
  FileText,
  DollarSign,
  TrendingUp,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Custom node data types
interface ClientNodeData {
  clientName: string;
  clientNumber: string;
  clientStatus: string;
  clientType: string;
  industry?: string;
  totalEntities: number;
  activeCount: number;
  onNodeClick: () => void;
}

interface EntityNodeData {
  entityId: string;
  entityName: string;
  entityType?: string;
  status?: string;
  contactsCount: number;
  directorsCount: number;
  ownersCount: number;
  complianceStatus?: string;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onNodeClick: () => void;
}

interface ContactNodeData {
  firstName: string;
  lastName: string;
  role?: string;
  email?: string;
  phone?: string;
  isPrimary?: boolean;
  isDirector: boolean;
  isShareholder: boolean;
  isOwner: boolean;
  ownershipPercentage: number | null;
  sharesHeld?: number;
  shareClass?: string;
  entityName: string;
  onNodeClick: () => void;
}

// =========================================================================
// CUSTOM CLIENT NODE COMPONENT
// =========================================================================
function ClientNode({ data }: { data: ClientNodeData }) {
  const isActive = data.clientStatus === "Active";
  return (
    <div
      onClick={data.onNodeClick}
      className="bg-card border-2 border-indigo-600 rounded-2xl p-4 shadow-md w-[280px] text-left relative cursor-pointer hover:shadow-lg hover:scale-[1.02] transition-all"
    >
      <div className="flex items-start gap-2.5">
        <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-200/50">
          <Star className="size-5 fill-indigo-500 text-indigo-500" />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="text-xs font-bold text-foreground truncate">{data.clientName}</h4>
          <p className="text-[9px] font-bold text-muted-foreground uppercase mt-0.5 tracking-wider">
            {data.clientType}
          </p>
        </div>
      </div>
      <div className="border-t border-border/40 my-3" />
      <div className="flex items-center justify-between text-[10px]">
        <span className="text-muted-foreground font-semibold">Group Core</span>
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[8px] font-bold uppercase border",
            isActive
              ? "bg-indigo-50 text-indigo-700 border-indigo-200/60 dark:bg-indigo-500/10 dark:text-indigo-300"
              : "bg-zinc-100 text-zinc-600 border-zinc-200/60 dark:bg-zinc-800"
          )}
        >
          {data.clientStatus}
        </span>
      </div>
      <Handle type="source" position={Position.Bottom} className="!bg-indigo-600 !w-2.5 !h-2.5" />
    </div>
  );
}

// =========================================================================
// CUSTOM ENTITY NODE COMPONENT
// =========================================================================
function EntityNode({ data }: { data: EntityNodeData }) {
  const isActive = data.status === "ACTIVE";
  return (
    <div
      onClick={data.onNodeClick}
      className="bg-card border border-border/80 border-l-4 border-l-cyan-500 rounded-xl p-3.5 shadow-sm w-[260px] text-left relative cursor-pointer hover:border-cyan-500 hover:shadow-md transition-all"
    >
      <Handle type="target" position={Position.Top} className="!bg-cyan-500 !w-2 !h-2" />
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-cyan-50 dark:bg-cyan-950/40 text-cyan-600 flex items-center justify-center shrink-0 border border-cyan-200/40">
          <Building2 className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="text-xs font-bold text-foreground truncate">{data.entityName}</h4>
          <p className="text-[9px] font-bold text-cyan-600 dark:text-cyan-400 uppercase mt-0.5 tracking-wider">
            {data.entityType?.replace(/_/g, " ") || "COMPANY"}
          </p>
        </div>
      </div>
      
      {/* Visual Counters */}
      <div className="flex items-center gap-2 mt-2.5">
        <span className="text-[9px] font-semibold bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
          Board: {data.directorsCount}
        </span>
        <span className="text-[9px] font-semibold bg-muted px-1.5 py-0.5 rounded text-muted-foreground">
          Owners: {data.ownersCount}
        </span>
      </div>

      <div className="border-t border-border/40 my-2.5" />
      
      <div className="flex items-center justify-between">
        <span className="text-[10px] text-muted-foreground font-semibold">
          Structure Node
        </span>
        <span
          className={cn(
            "rounded-full px-1.5 py-0.5 text-[8px] font-bold uppercase border",
            isActive
              ? "bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-500/10 dark:text-emerald-300"
              : "bg-zinc-100 text-zinc-600 border border-zinc-200 dark:bg-zinc-800"
          )}
        >
          {data.status || "ACTIVE"}
        </span>
      </div>

      {data.contactsCount > 0 && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            data.onToggleExpand();
          }}
          className="mt-2.5 w-full flex items-center justify-center gap-1 py-1 rounded bg-muted/60 text-muted-foreground hover:text-foreground hover:bg-muted transition-all text-[9px] font-bold uppercase tracking-wider border border-border/30"
        >
          {data.isExpanded ? (
            <>
              <ChevronUp className="size-3" />
              Hide Contacts
            </>
          ) : (
            <>
              <ChevronDown className="size-3" />
              Show Contacts ({data.contactsCount})
            </>
          )}
        </button>
      )}
      <Handle type="source" position={Position.Bottom} className="!bg-cyan-500 !w-2 !h-2" />
    </div>
  );
}

// =========================================================================
// CUSTOM CONTACT NODE COMPONENT
// =========================================================================
function ContactNode({ data }: { data: ContactNodeData }) {
  return (
    <div
      onClick={data.onNodeClick}
      className="bg-card border border-border/70 rounded-xl p-3.5 shadow-sm w-[260px] text-left relative cursor-pointer hover:border-indigo-500/50 hover:shadow-md transition-all"
    >
      <Handle type="target" position={Position.Top} className="!bg-indigo-500/60 !w-2 !h-2" />
      <div className="flex gap-2">
        <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-zinc-800 text-foreground font-bold text-[10px] flex items-center justify-center shrink-0 border border-border/30">
          <User className="size-4 text-muted-foreground" />
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="text-xs font-bold text-foreground truncate flex items-center gap-1">
            {data.firstName} {data.lastName}
          </h4>
          <p className="text-[9px] text-muted-foreground font-medium truncate mt-0.5">
            {data.role || "Executive Support"}
          </p>
        </div>
      </div>

      {/* Dynamic badging for multiple roles */}
      <div className="flex flex-wrap gap-1 mt-2.5">
        {data.isOwner && (
          <span className="inline-flex items-center gap-0.5 bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300 text-[8px] font-extrabold px-1.5 py-0.5 rounded border border-amber-200/50 uppercase">
            Owner {data.ownershipPercentage ? `${data.ownershipPercentage}%` : ""}
          </span>
        )}
        {data.isDirector && (
          <span className="bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300 text-[8px] font-extrabold px-1.5 py-0.5 rounded border border-indigo-200/50 uppercase">
            Director
          </span>
        )}
        {data.isShareholder && !data.isOwner && (
          <span className="bg-cyan-50 text-cyan-700 dark:bg-cyan-500/10 dark:text-cyan-300 text-[8px] font-extrabold px-1.5 py-0.5 rounded border border-cyan-200/50 uppercase">
            Shareholder
          </span>
        )}
        {data.isPrimary && (
          <span className="bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 text-[8px] font-extrabold px-1.5 py-0.5 rounded border border-emerald-200/50 uppercase">
            Signatory
          </span>
        )}
      </div>

      {data.ownershipPercentage && (
        <div className="mt-2 text-[9px] font-bold text-amber-600 flex items-center gap-1">
          <Percent className="size-3" /> Holding: {data.ownershipPercentage}% Equity shares
        </div>
      )}
    </div>
  );
}

// Register Custom Node Types
const nodeTypes = {
  client: ClientNode,
  entity: EntityNode,
  contact: ContactNode,
};

// =========================================================================
// HIERARCHY AUTO-LAYOUT CALCULATIONS (DAGRE)
// =========================================================================
const getLayoutedElements = (nodes: Node[], edges: Edge[]) => {
  const dagreGraph = new dagre.graphlib.Graph();
  dagreGraph.setDefaultEdgeLabel(() => ({}));
  dagreGraph.setGraph({ rankdir: "TB", ranksep: 75, nodesep: 40 });

  nodes.forEach((node) => {
    let width = 260;
    let height = 95;
    if (node.type === "client") {
      width = 280;
      height = 115;
    } else if (node.type === "contact") {
      width = 260;
      height = 100;
    }
    dagreGraph.setNode(node.id, { width, height });
  });

  edges.forEach((edge) => {
    dagreGraph.setEdge(edge.source, edge.target);
  });

  dagre.layout(dagreGraph);

  nodes.forEach((node) => {
    const nodeWithPosition = dagreGraph.node(node.id);
    node.targetPosition = Position.Top;
    node.sourcePosition = Position.Bottom;

    let width = 260;
    let height = 95;
    if (node.type === "client") {
      width = 280;
      height = 115;
    } else if (node.type === "contact") {
      width = 260;
      height = 100;
    }

    node.position = {
      x: nodeWithPosition.x - width / 2,
      y: nodeWithPosition.y - height / 2,
    };
  });

  return { nodes, edges };
};

// =========================================================================
// MAIN HIERARCHY VIEW COMPONENT
// =========================================================================
interface HierarchyViewProps {
  clientRecord: {
    id: string;
    clientName: string;
    clientNumber: string;
    clientStatus: string;
    clientType: string;
    profile?: {
      industry?: string;
    };
  };
  entities: Array<{
    id: string;
    entityName: string;
    entityType?: string;
    status?: string;
    acn?: string;
    abn?: string;
    tfn?: string;
    email?: string;
    phone?: string;
    street?: string;
    suburb?: string;
    state?: string;
    postcode?: string;
    currency?: string;
    gstRegistered?: boolean;
    atoDebtFlag?: boolean;
    div7aExposure?: boolean;
    bankName?: string;
    contacts?: Array<{
      id: string;
      firstName: string;
      lastName: string;
      role?: string;
      email?: string;
      phone?: string;
      isPrimaryContact?: boolean;
    }>;
    ownerships?: Array<{
      id: string;
      ownerContact?: {
        id?: string;
        firstName: string;
        lastName: string;
        email?: string;
      };
      percentage?: number;
      ownershipPercentage?: number;
      sharesHeld?: number;
      shareClass?: string;
    }>;
  }>;
}

export function HierarchyView({ clientRecord, entities }: HierarchyViewProps) {
  const [expandedEntities, setExpandedEntities] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    entities.forEach((e) => {
      initial[e.id] = true; // Expanded by default
    });
    return initial;
  });

  // Selected Node State for Detail Drawer
  const [selectedNode, setSelectedNode] = useState<{
    type: "client" | "entity" | "contact";
    data: any;
  } | null>(null);

  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);

  const toggleEntityExpand = (entityId: string) => {
    setExpandedEntities((prev) => ({
      ...prev,
      [entityId]: !prev[entityId],
    }));
  };

  // Build the tree nodes and edges based on expanded state
  const { nodes: initialNodes, edges: initialEdges } = useMemo(() => {
    const newNodes: Node[] = [];
    const newEdges: Edge[] = [];

    if (!clientRecord) return { nodes: [], edges: [] };

    // 1. Add Client Node
    const clientNodeId = `client-${clientRecord.id}`;
    newNodes.push({
      id: clientNodeId,
      type: "client",
      position: { x: 0, y: 0 },
      data: {
        clientName: clientRecord.clientName,
        clientNumber: clientRecord.clientNumber,
        clientStatus: clientRecord.clientStatus,
        clientType: clientRecord.clientType,
        industry: clientRecord.profile?.industry,
        totalEntities: entities.length,
        activeCount: entities.filter((e) => e.status === "ACTIVE").length,
        onNodeClick: () =>
          setSelectedNode({
            type: "client",
            data: clientRecord,
          }),
      },
    });

    // 2. Add Entities
    entities.forEach((e) => {
      const entityNodeId = `entity-${e.id}`;
      const isExpanded = expandedEntities[e.id] ?? false;
      const contacts = e.contacts || [];
      const directors = contacts.filter((c) => c.role?.toLowerCase() === "director");
      const owners = e.ownerships || [];

      newNodes.push({
        id: entityNodeId,
        type: "entity",
        position: { x: 0, y: 0 },
        data: {
          entityId: e.id,
          entityName: e.entityName,
          entityType: e.entityType,
          status: e.status,
          contactsCount: contacts.length,
          directorsCount: directors.length,
          ownersCount: owners.length,
          isExpanded,
          onToggleExpand: () => toggleEntityExpand(e.id),
          onNodeClick: () => setSelectedNode({ type: "entity", data: e }),
        },
      });

      // Edge from Client to Entity
      newEdges.push({
        id: `edge-${clientNodeId}-${entityNodeId}`,
        source: clientNodeId,
        target: entityNodeId,
        type: "smoothstep",
        animated: true,
        style: { stroke: "#6366f1", strokeWidth: 1.5 },
      });

      // 3. Add Contacts (only if Entity is expanded)
      if (isExpanded) {
        contacts.forEach((c) => {
          const contactNodeId = `contact-${c.id}`;

          // Correlate with e.ownerships
          const contactFullName = `${c.firstName} ${c.lastName}`.toLowerCase();
          const matchedOwnership = owners.find((o) => {
            if (o.ownerContact) {
              const oName = `${o.ownerContact.firstName} ${o.ownerContact.lastName}`.toLowerCase();
              return (
                oName === contactFullName ||
                (o.ownerContact.email &&
                  c.email &&
                  o.ownerContact.email.toLowerCase() === c.email.toLowerCase())
              );
            }
            return false;
          });

          const isDirector = c.role?.toLowerCase() === "director";
          const isShareholder = !!matchedOwnership;
          const ownershipPercentage = matchedOwnership
            ? matchedOwnership.percentage ?? matchedOwnership.ownershipPercentage ?? null
            : null;
          const isOwner = isShareholder && (ownershipPercentage ?? 0) > 0;

          newNodes.push({
            id: contactNodeId,
            type: "contact",
            position: { x: 0, y: 0 },
            data: {
              firstName: c.firstName,
              lastName: c.lastName,
              role: c.role,
              email: c.email,
              phone: c.phone,
              isPrimary: c.isPrimaryContact,
              isDirector,
              isShareholder,
              isOwner,
              ownershipPercentage,
              sharesHeld: matchedOwnership?.sharesHeld,
              shareClass: matchedOwnership?.shareClass,
              entityName: e.entityName,
              onNodeClick: () =>
                setSelectedNode({
                  type: "contact",
                  data: {
                    ...c,
                    isDirector,
                    isShareholder,
                    isOwner,
                    ownershipPercentage,
                    sharesHeld: matchedOwnership?.sharesHeld,
                    shareClass: matchedOwnership?.shareClass,
                    entityName: e.entityName,
                  },
                }),
            },
          });

          // Style connection line based on role
          let stroke = "#94a3b8"; // Slate (General)
          let strokeWidth = 1.2;
          let strokeDasharray = undefined;

          if (isOwner || isShareholder) {
            stroke = "#c5a880"; // Gold (Ownership)
            strokeWidth = 2.0;
            strokeDasharray = "5, 5"; // Dashed line for corporate ownership
          } else if (isDirector) {
            stroke = "#6366f1"; // Indigo (Executive/Director)
            strokeWidth = 1.6;
          }

          newEdges.push({
            id: `edge-${entityNodeId}-${contactNodeId}`,
            source: entityNodeId,
            target: contactNodeId,
            type: "smoothstep",
            style: { stroke, strokeWidth, strokeDasharray },
          });
        });
      }
    });

    return getLayoutedElements(newNodes, newEdges);
  }, [clientRecord, entities, expandedEntities]);

  // Synchronise flow nodes & edges upon layout calculations
  useEffect(() => {
    setNodes(initialNodes);
    setEdges(initialEdges);
  }, [initialNodes, initialEdges, setNodes, setEdges]);

  return (
    <div className="flex-1 flex flex-col min-h-[560px] border border-border/50 rounded-2xl bg-muted/5 relative overflow-hidden">
      {/* Floating Info Board */}
      <div className="absolute top-4 left-4 z-10 bg-background/90 backdrop-blur border border-border/50 rounded-xl px-3.5 py-2 shadow-sm pointer-events-none max-w-xs">
        <h4 className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 flex items-center gap-1">
          <Network className="size-3.5" /> Corporate Ownership Explorer
        </h4>
        <p className="text-[9.5px] text-muted-foreground mt-1 leading-normal">
          Click any card to inspect full legal profile and compliance registry in the sidebar drawer.
        </p>

        {/* Legend */}
        <div className="mt-3.5 space-y-1 text-[8.5px] border-t pt-2 border-border/40">
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-0.5 border-t-2 border-dashed border-[#c5a880]" />
            <span className="font-semibold text-muted-foreground">Ownership / Holding Share</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-indigo-500" />
            <span className="font-semibold text-muted-foreground">Executive Board Director</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-slate-400" />
            <span className="font-semibold text-muted-foreground">General Officer Link</span>
          </div>
        </div>
      </div>

      {/* Main Flow Canvas */}
      <div className="flex-1 min-h-[540px] relative flex">
        <div className="flex-1 relative">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={nodeTypes}
            fitView
            fitViewOptions={{ padding: 0.25 }}
            minZoom={0.25}
            maxZoom={1.5}
          >
            <Background color="#cbd5e1" gap={16} size={1} className="opacity-[0.12]" />
            <Controls showInteractive={false} className="!bg-background !border-border/60 !rounded-xl !shadow-sm !left-auto !right-4 !bottom-4 !top-auto" />
            <MiniMap
              zoomable
              pannable
              nodeColor={(n) => {
                if (n.type === "client") return "#6366f1";
                if (n.type === "entity") return "#06b6d4";
                return "#94a3b8";
              }}
              className="!bg-background/80 !border-border/50 !rounded-xl !shadow-sm !bottom-4 !left-4"
            />
          </ReactFlow>
        </div>

        {/* =========================================================================
            SLIDING SIDE DRAWER INSPECTOR
            ========================================================================= */}
        {selectedNode && (
          <div className="w-[380px] shrink-0 border-l border-border/60 bg-background flex flex-col shadow-2xl relative z-20 animate-in slide-in-from-right duration-250">
            {/* Header */}
            <div className="p-4 border-b border-border/40 flex items-center justify-between bg-muted/10">
              <div className="flex items-center gap-2">
                {selectedNode.type === "client" && (
                  <Star className="size-4 text-indigo-600 fill-indigo-600" />
                )}
                {selectedNode.type === "entity" && (
                  <Building2 className="size-4 text-cyan-600" />
                )}
                {selectedNode.type === "contact" && (
                  <User className="size-4 text-indigo-600" />
                )}
                <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
                  {selectedNode.type} Profile details
                </h3>
              </div>
              <button
                onClick={() => setSelectedNode(null)}
                className="p-1 rounded-lg border hover:bg-muted text-muted-foreground hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            {/* Content Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Node Card Summary */}
              <div className="p-4 rounded-xl bg-muted/30 border border-border/60">
                <h4 className="font-bold text-foreground text-sm">
                  {selectedNode.type === "client" && selectedNode.data.clientName}
                  {selectedNode.type === "entity" && selectedNode.data.entityName}
                  {selectedNode.type === "contact" &&
                    `${selectedNode.data.firstName} ${selectedNode.data.lastName}`}
                </h4>
                <p className="text-[10px] text-muted-foreground uppercase font-semibold mt-1">
                  {selectedNode.type === "client" && selectedNode.data.clientType}
                  {selectedNode.type === "entity" &&
                    (selectedNode.data.entityType || "Company File")}
                  {selectedNode.type === "contact" &&
                    (selectedNode.data.role || "Associated Person")}
                </p>
              </div>

              {/* CLIENT PROFILE DETAILS */}
              {selectedNode.type === "client" && (
                <div className="space-y-4">
                  <div className="space-y-2.5 text-xs">
                    <h5 className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                      Reference & Status
                    </h5>
                    <div className="flex justify-between border-b pb-2 border-border/30">
                      <span className="font-semibold text-muted-foreground">Client number</span>
                      <span className="font-bold text-foreground">
                        {selectedNode.data.clientNumber}
                      </span>
                    </div>
                    <div className="flex justify-between border-b pb-2 border-border/30">
                      <span className="font-semibold text-muted-foreground">Industry profile</span>
                      <span className="font-bold text-foreground">
                        {selectedNode.data.profile?.industry || "Advisory Services"}
                      </span>
                    </div>
                    <div className="flex justify-between border-b pb-2 border-border/30">
                      <span className="font-semibold text-muted-foreground">Active file count</span>
                      <span className="font-bold text-indigo-600">
                        {entities.length} Connected files
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* ENTITY DETAILED PROFILE */}
              {selectedNode.type === "entity" && (
                <div className="space-y-5 text-xs">
                  {/* Registry Details */}
                  <div className="space-y-2.5">
                    <h5 className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                      REGISTRATION NUMBERS
                    </h5>
                    <div className="flex justify-between border-b pb-2 border-border/30">
                      <span className="font-semibold text-muted-foreground">ABN</span>
                      <span className="font-bold text-foreground">
                        {selectedNode.data.abn || "—"}
                      </span>
                    </div>
                    <div className="flex justify-between border-b pb-2 border-border/30">
                      <span className="font-semibold text-muted-foreground">ACN</span>
                      <span className="font-bold text-foreground">
                        {selectedNode.data.acn || "—"}
                      </span>
                    </div>
                    <div className="flex justify-between border-b pb-2 border-border/30">
                      <span className="font-semibold text-muted-foreground">TFN</span>
                      <span className="font-bold text-foreground">
                        {selectedNode.data.tfn ? "•••••••••" : "—"}
                      </span>
                    </div>
                  </div>

                  {/* Financial Metrics */}
                  <div className="space-y-2.5">
                    <h5 className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                      ATO COMPLIANCE METRICS
                    </h5>
                    <div className="flex justify-between border-b pb-2 border-border/30">
                      <span className="font-semibold text-muted-foreground">GST Registration</span>
                      <span
                        className={cn(
                          "font-bold",
                          selectedNode.data.gstRegistered ? "text-emerald-600" : "text-muted-foreground"
                        )}
                      >
                        {selectedNode.data.gstRegistered ? "Registered" : "No"}
                      </span>
                    </div>
                    <div className="flex justify-between border-b pb-2 border-border/30">
                      <span className="font-semibold text-muted-foreground">ATO Debt recorded</span>
                      <span
                        className={cn(
                          "font-bold",
                          selectedNode.data.atoDebtFlag ? "text-red-500" : "text-emerald-600"
                        )}
                      >
                        {selectedNode.data.atoDebtFlag ? "Yes, Pending" : "No debt flags"}
                      </span>
                    </div>
                    <div className="flex justify-between border-b pb-2 border-border/30">
                      <span className="font-semibold text-muted-foreground">Div7A Exposures</span>
                      <span
                        className={cn(
                          "font-bold",
                          selectedNode.data.div7aExposure ? "text-amber-600 animate-pulse" : "text-muted-foreground"
                        )}
                      >
                        {selectedNode.data.div7aExposure ? "Exposure Detected" : "No"}
                      </span>
                    </div>
                  </div>

                  {/* Street address */}
                  <div className="space-y-2.5">
                    <h5 className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                      REGISTERED ADDRESS
                    </h5>
                    <p className="text-muted-foreground font-medium bg-muted/20 p-2.5 rounded-lg border border-border/40 leading-relaxed">
                      {selectedNode.data.street || selectedNode.data.suburb
                        ? `${selectedNode.data.street || ""}, ${selectedNode.data.suburb || ""}, ${
                            selectedNode.data.state || ""
                          } ${selectedNode.data.postcode || ""}`
                        : "No registration address documented in crm record."}
                    </p>
                  </div>
                </div>
              )}

              {/* CONTACT COMPREHENSIVE INTELLIGENCE */}
              {selectedNode.type === "contact" && (
                <div className="space-y-5 text-xs">
                  {/* Scope of Relationship */}
                  <div className="space-y-2.5">
                    <h5 className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                      CO-ORDINATING STRUCTURE
                    </h5>
                    <div className="flex justify-between border-b pb-2 border-border/30">
                      <span className="font-semibold text-muted-foreground">Primary entity</span>
                      <span className="font-bold text-foreground">
                        {selectedNode.data.entityName}
                      </span>
                    </div>
                    <div className="flex justify-between border-b pb-2 border-border/30">
                      <span className="font-semibold text-muted-foreground">Designation</span>
                      <span className="font-bold text-indigo-600">
                        {selectedNode.data.role || "Advisor"}
                      </span>
                    </div>
                  </div>

                  {/* Share holdings & percentages */}
                  {selectedNode.data.isShareholder && (
                    <div className="space-y-2.5 p-3.5 rounded-xl border border-amber-200/50 bg-amber-50/30 dark:bg-amber-950/10">
                      <h5 className="text-[10px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1">
                        <TrendingUp className="size-3.5" /> SHAREHOLDER METRICS
                      </h5>
                      <div className="space-y-2 mt-2">
                        <div className="flex justify-between text-[11px] font-semibold text-muted-foreground">
                          <span>Holding share percentage:</span>
                          <span className="font-bold text-amber-600">
                            {selectedNode.data.ownershipPercentage ?? "—"}%
                          </span>
                        </div>
                        <div className="flex justify-between text-[11px] font-semibold text-muted-foreground">
                          <span>Total Shares Held:</span>
                          <span className="font-bold text-foreground">
                            {selectedNode.data.sharesHeld ?? "—"} shares
                          </span>
                        </div>
                        <div className="flex justify-between text-[11px] font-semibold text-muted-foreground">
                          <span>Stock Class:</span>
                          <span className="font-bold text-foreground">
                            {selectedNode.data.shareClass || "Ordinary Shares"}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Email & phone details */}
                  <div className="space-y-2.5">
                    <h5 className="text-[10px] font-extrabold uppercase tracking-wider text-muted-foreground">
                      COMMUNICATION DIRECTORIES
                    </h5>
                    <div className="space-y-2">
                      {selectedNode.data.email && (
                        <div className="flex items-center gap-2 p-2 rounded bg-muted/30 border border-border/30">
                          <Mail className="size-3.5 text-indigo-400" />
                          <span className="font-semibold text-foreground truncate select-all">
                            {selectedNode.data.email}
                          </span>
                        </div>
                      )}
                      {selectedNode.data.phone && (
                        <div className="flex items-center gap-2 p-2 rounded bg-muted/30 border border-border/30">
                          <Phone className="size-3.5 text-indigo-400" />
                          <span className="font-semibold text-foreground select-all">
                            {selectedNode.data.phone}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
