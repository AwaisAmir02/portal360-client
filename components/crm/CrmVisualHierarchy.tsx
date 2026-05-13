"use client";

import { useEffect, useMemo, useState } from "react";
import ReactFlow, {
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  MarkerType,
  Handle,
  Position,
  ReactFlowProvider,
} from "reactflow";
import "reactflow/dist/style.css";
import dagre from "dagre";
import {
  Briefcase,
  Building2,
  ChevronDown,
  ChevronRight,
  Landmark,
  Shield,
  User,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import type { CrmClientRecordV2Row, CrmHierarchyEngagementRow } from "@/lib/crm/types";

// ─── Types ───────────────────────────────────────────────────────────────────

type HierarchyEntity = {
  id: string;
  entityName: string;
  entityType?: string;
  status?: string;
  parentEntityId?: string | null;
  abn?: string | null;
  contacts?: Array<{
    id: string;
    firstName: string;
    lastName: string;
    isPrimaryContact?: boolean;
    role?: string | null;
    email?: string | null;
  }>;
  children?: HierarchyEntity[];
};

type Ownership = {
  id?: string;
  entityId: string;
  ownerEntityId?: string | null;
  ownerContactId?: string | null;
  percentage?: string | number | null;
  shares?: number | null;
  ownerContact?: { id: string; firstName: string; lastName: string } | null;
  ownerEntity?: { id: string; entityName: string } | null;
};

type ClientGroup = {
  key: string;
  contactName: string;
  contactEmail?: string;
  contactId?: string | null;
  entities: HierarchyEntity[];
};

/** CRM passes client records as clientGroups — normalize to ClientGroup using live entity list */
function clientRecordsToClientGroups(
  records: CrmClientRecordV2Row[],
  allFromApi: HierarchyEntity[],
): ClientGroup[] {
  const byId = new Map(allFromApi.map((e) => [e.id, e]));
  return records.map((cr) => {
    const ids = new Set<string>();
    for (const l of cr.entityLinks ?? []) {
      if (l?.entity?.id) ids.add(l.entity.id);
    }
    if (cr.primaryEntityId?.trim()) ids.add(cr.primaryEntityId.trim());
    const entities = [...ids]
      .map((id) => byId.get(id))
      .filter((e): e is HierarchyEntity => Boolean(e));
    return {
      key: cr.id,
      contactName: cr.clientName.trim() || "Client",
      contactEmail: undefined,
      contactId: cr.primaryContactId ?? null,
      entities,
    };
  });
}

function linkedEntityIdsForClientRecord(cr: {
  entityLinks?: Array<{ entity?: { id?: string } }>;
  primaryEntityId?: string | null;
  entities?: HierarchyEntity[];
}): Set<string> {
  const ids = new Set<string>();
  if (Array.isArray(cr.entities)) {
    for (const e of cr.entities) if (e?.id) ids.add(e.id);
  }
  for (const l of cr.entityLinks ?? []) {
    const id = l?.entity?.id;
    if (id) ids.add(id);
  }
  const pe = cr.primaryEntityId?.trim();
  if (pe) ids.add(pe);
  return ids;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const ENTITY_TYPE_LABELS: Record<string, string> = {
  COMPANY: "Company",
  INDIVIDUAL: "Individual",
  TRUST: "Trust",
  SOLE_TRADER: "Sole Trader",
  PARTNERSHIP: "Partnership",
  SUPERANNUATION_FUND: "SMSF",
  ASSOCIATION: "Association",
  GOVERNMENT_ENTITY: "Government",
  JOINT_VENTURE: "JV",
};

const ENTITY_TYPE_COLORS: Record<string, string> = {
  COMPANY: "text-blue-500 bg-blue-500/10",
  INDIVIDUAL: "text-violet-500 bg-violet-500/10",
  TRUST: "text-amber-500 bg-amber-500/10",
  SOLE_TRADER: "text-green-500 bg-green-500/10",
  PARTNERSHIP: "text-cyan-500 bg-cyan-500/10",
  SUPERANNUATION_FUND: "text-pink-500 bg-pink-500/10",
};

function EntityIcon({ type, className }: { type?: string; className?: string }) {
  const cls = cn("size-4", className);
  if (type === "INDIVIDUAL") return <User className={cls} />;
  if (type === "TRUST" || type === "SUPERANNUATION_FUND") return <Shield className={cls} />;
  if (type === "SOLE_TRADER") return <Landmark className={cls} />;
  if (type === "PARTNERSHIP") return <Users className={cls} />;
  return <Building2 className={cls} />;
}

// ─── ReactFlow custom node ────────────────────────────────────────────────────

interface NodeData {
  label: string;
  entityType?: string;
  status?: string;
  percentage?: string | number | null;
  contactNames?: string;
  isRoot?: boolean;
}

function EntityNode({ data, selected }: { data: NodeData; selected?: boolean }) {
  const typeColor = ENTITY_TYPE_COLORS[data.entityType ?? ""] ?? "text-slate-500 bg-slate-500/10";
  const typeLabel = ENTITY_TYPE_LABELS[data.entityType ?? ""] ?? "Entity";
  const isInactive = data.status === "INACTIVE";

  return (
    <div
      className={cn(
        "relative flex min-w-[200px] max-w-[240px] flex-col gap-1.5 rounded-xl border-2 bg-white px-4 py-3.5 shadow-md transition-all dark:bg-slate-900",
        selected
          ? "border-indigo-500 shadow-lg shadow-indigo-200/50 dark:shadow-indigo-900/40"
          : data.isRoot
            ? "border-indigo-300 dark:border-indigo-700"
            : "border-slate-200 dark:border-white/10",
        isInactive && "opacity-60",
      )}
    >
      <Handle type="target" position={Position.Top} style={{ opacity: 0, pointerEvents: "none" }} />

      {data.percentage != null && String(data.percentage).trim() !== "" && (
        <div className="absolute -top-4 left-1/2 -translate-x-1/2 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-indigo-600 text-[10px] font-bold text-white shadow dark:border-slate-900">
          {data.percentage}%
        </div>
      )}

      <div className="flex items-center gap-2">
        <div className={cn("flex items-center justify-center rounded-lg p-1.5", typeColor)}>
          <EntityIcon type={data.entityType} className="size-3.5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-semibold leading-tight text-foreground">
            {data.label}
          </p>
          <span className={cn("text-[10px] font-medium", typeColor.split(" ")[0])}>
            {typeLabel}
          </span>
        </div>
        {isInactive && (
          <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground">
            Inactive
          </span>
        )}
      </div>

      {data.contactNames && (
        <p className="truncate text-[10px] text-muted-foreground border-t border-border/50 pt-1 mt-0.5">
          {data.contactNames}
        </p>
      )}

      <Handle type="source" position={Position.Bottom} style={{ opacity: 0, pointerEvents: "none" }} />
    </div>
  );
}

function ContactNode({
  data,
  selected,
}: {
  data: { label: string; role?: string | null; email?: string | null };
  selected?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative flex min-w-[160px] max-w-[200px] flex-col gap-0.5 rounded-lg border-2 bg-teal-50/90 px-3 py-2 shadow-sm dark:bg-teal-950/40",
        selected ? "border-teal-600" : "border-teal-200 dark:border-teal-700",
      )}
    >
      <Handle type="target" position={Position.Top} style={{ opacity: 0, pointerEvents: "none" }} />
      <div className="flex items-center gap-2">
        <User className="size-3.5 shrink-0 text-teal-700 dark:text-teal-300" />
        <span className="truncate text-[11px] font-semibold text-teal-900 dark:text-teal-100">{data.label}</span>
      </div>
      {data.role ? <p className="truncate text-[9px] text-teal-700/80">{data.role}</p> : null}
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0, pointerEvents: "none" }} />
    </div>
  );
}

function ClientRootNode({ data, selected }: { data: { label: string }; selected?: boolean }) {
  return (
    <div
      className={cn(
        "relative flex min-w-[180px] max-w-[220px] flex-col gap-1 rounded-xl border-2 bg-violet-50 px-3 py-2.5 shadow-md dark:bg-violet-950/50",
        selected ? "border-violet-600" : "border-violet-300 dark:border-violet-700",
      )}
    >
      <Handle type="target" position={Position.Top} style={{ opacity: 0, pointerEvents: "none" }} />
      <div className="flex items-center gap-2">
        <Users className="size-4 text-violet-600" />
        <span className="truncate text-[12px] font-bold text-violet-900 dark:text-violet-100">{data.label}</span>
      </div>
      <span className="text-[9px] font-semibold uppercase tracking-wide text-violet-600/80">Client</span>
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0, pointerEvents: "none" }} />
    </div>
  );
}

function EngagementNode({
  data,
  selected,
}: {
  data: { label: string; status?: string; subtitle?: string };
  selected?: boolean;
}) {
  return (
    <div
      className={cn(
        "relative flex min-w-[170px] max-w-[210px] flex-col gap-0.5 rounded-lg border-2 bg-amber-50 px-3 py-2 shadow-sm dark:bg-amber-950/40",
        selected ? "border-amber-600" : "border-amber-200 dark:border-amber-700",
      )}
    >
      <Handle type="target" position={Position.Top} style={{ opacity: 0, pointerEvents: "none" }} />
      <div className="flex items-center gap-2">
        <Briefcase className="size-3.5 shrink-0 text-amber-700" />
        <span className="truncate text-[11px] font-semibold text-amber-950">{data.label}</span>
      </div>
      {data.status ? <span className="text-[9px] font-medium text-amber-800/80">{data.status}</span> : null}
      {data.subtitle ? <p className="truncate text-[9px] text-amber-800/70">{data.subtitle}</p> : null}
      <Handle type="source" position={Position.Bottom} style={{ opacity: 0, pointerEvents: "none" }} />
    </div>
  );
}

const nodeTypes = {
  entity: EntityNode,
  contact: ContactNode,
  clientRoot: ClientRootNode,
  engagement: EngagementNode,
};

/** Must render under `<ReactFlowProvider />`; keeps node state in sync when layout data changes. */
function HierarchyGraphCanvas({
  layoutNodes,
  layoutEdges,
}: {
  layoutNodes: Parameters<typeof useNodesState>[0];
  layoutEdges: Parameters<typeof useEdgesState>[0];
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState(layoutNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(layoutEdges);

  useEffect(() => {
    setNodes(layoutNodes);
  }, [layoutNodes, setNodes]);

  useEffect(() => {
    setEdges(layoutEdges);
  }, [layoutEdges, setEdges]);

  return (
    <div className="h-[60vh] min-h-[480px] w-full overflow-hidden rounded-xl border border-border/70 bg-slate-50/50 dark:border-white/10 dark:bg-neutral-950/60">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.35 }}
        minZoom={0.1}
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

// ─── Dagre layout ─────────────────────────────────────────────────────────────

const NODE_W = 250;
const NODE_H = 100;

function applyDagreLayout(nodes: any[], edges: any[]) {
  if (nodes.length === 0) return { nodes: [], edges: [] };
  /* Dagre expects at least one edge for a sensible rank; lay out disconnected nodes in a simple grid */
  if (edges.length === 0) {
    const cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(nodes.length))));
    return {
      nodes: nodes.map((n, i) => {
        const col = i % cols;
        const row = Math.floor(i / cols);
        return {
          ...n,
          targetPosition: Position.Top,
          sourcePosition: Position.Bottom,
          position: { x: col * (NODE_W + 48), y: row * (NODE_H + 48) },
        };
      }),
      edges: [],
    };
  }
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({ rankdir: "TB", nodesep: 80, ranksep: 100 });
  nodes.forEach((n) => g.setNode(n.id, { width: NODE_W, height: NODE_H }));
  edges.forEach((e) => g.setEdge(e.source, e.target));
  dagre.layout(g);
  return {
    nodes: nodes.map((n) => {
      const pos = g.node(n.id);
      return { ...n, targetPosition: Position.Top, sourcePosition: Position.Bottom, position: { x: pos.x - NODE_W / 2, y: pos.y - NODE_H / 2 } };
    }),
    edges,
  };
}

// ─── Graph builder ────────────────────────────────────────────────────────────

function buildGraph(
  tree: HierarchyEntity[],
  ownerships: Ownership[],
  allEntities: HierarchyEntity[],
  engagements: CrmHierarchyEngagementRow[],
) {
  const rawNodes: any[] = [];
  const rawEdges: any[] = [];
  const addedEntityIds = new Set<string>();
  const graphNodeIds = new Set<string>();
  const entityById = new Map(allEntities.map((e) => [e.id, e]));
  /** Entity ids that appear in the legal/ownership graph (excludes lone engagement targets). */
  const connectedIds = new Set<string>();
  const ownershipEdgeKeys = new Set<string>();

  const ensureContactNode = (c: {
    id: string;
    firstName?: string | null;
    lastName?: string | null;
    role?: string | null;
    email?: string | null;
  }) => {
    const nid = `contact:${c.id}`;
    if (graphNodeIds.has(nid)) return nid;
    graphNodeIds.add(nid);
    const label =
      `${c.firstName ?? ""} ${c.lastName ?? ""}`.trim() || c.email?.trim() || "Contact";
    rawNodes.push({
      id: nid,
      type: "contact",
      position: { x: 0, y: 0 },
      data: { label, role: c.role, email: c.email },
    });
    return nid;
  };

  const addEntityNode = (e: HierarchyEntity, isRoot = false) => {
    if (addedEntityIds.has(e.id)) return;
    addedEntityIds.add(e.id);
    graphNodeIds.add(e.id);
    connectedIds.add(e.id);

    const full = entityById.get(e.id) ?? e;
    const contacts = full.contacts ?? [];
    const contactNames = contacts
      .slice(0, 2)
      .map((x) => `${x.firstName} ${x.lastName}`.trim())
      .join(", ");

    rawNodes.push({
      id: e.id,
      type: "entity",
      position: { x: 0, y: 0 },
      data: {
        label: e.entityName,
        entityType: e.entityType,
        status: e.status,
        contactNames: contactNames || undefined,
        isRoot,
      },
    });

    if (e.children?.length) {
      for (const child of e.children) {
        addEntityNode(child as HierarchyEntity);
        rawEdges.push({
          id: `par-${e.id}-${child.id}`,
          source: e.id,
          target: (child as HierarchyEntity).id,
          type: "smoothstep",
          style: { stroke: "#94a3b8", strokeWidth: 1.5, strokeDasharray: "6,4" },
          markerEnd: { type: MarkerType.ArrowClosed, color: "#94a3b8" },
        });
      }
    }
  };

  for (const root of tree as Array<
    HierarchyEntity & { isClientRecord?: boolean; clientName?: string; children?: HierarchyEntity[] }
  >) {
    if (root.isClientRecord) {
      const clientNodeId = root.id;
      if (!graphNodeIds.has(clientNodeId)) {
        graphNodeIds.add(clientNodeId);
        rawNodes.push({
          id: clientNodeId,
          type: "clientRoot",
          position: { x: 0, y: 0 },
          data: { label: root.clientName ?? "Client" },
        });
      }
      for (const child of root.children ?? []) {
        const ce = child as HierarchyEntity;
        addEntityNode(ce, false);
        rawEdges.push({
          id: `cli-${clientNodeId}-${ce.id}`,
          source: clientNodeId,
          target: ce.id,
          type: "smoothstep",
          style: { stroke: "#9333ea", strokeWidth: 1.5 },
          markerEnd: { type: MarkerType.ArrowClosed, color: "#9333ea" },
        });
      }
    } else {
      addEntityNode(root as HierarchyEntity, true);
    }
  }

  for (const o of ownerships) {
    if (!o.ownerEntityId || !o.entityId) continue;
    const key = `${o.ownerEntityId}->${o.entityId}`;
    if (ownershipEdgeKeys.has(key)) continue;
    ownershipEdgeKeys.add(key);

    const ownerE = entityById.get(o.ownerEntityId);
    const targetE = entityById.get(o.entityId);
    if (ownerE && !addedEntityIds.has(o.ownerEntityId)) addEntityNode(ownerE, true);
    if (targetE && !addedEntityIds.has(o.entityId)) addEntityNode(targetE);

    if (!addedEntityIds.has(o.ownerEntityId) || !addedEntityIds.has(o.entityId)) continue;

    rawEdges.push({
      id: `ow-${key}`,
      source: o.ownerEntityId,
      target: o.entityId,
      type: "smoothstep",
      animated: true,
      style: { stroke: "#6366f1", strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: "#6366f1" },
      label: o.percentage != null ? `${o.percentage}%` : undefined,
      labelStyle: { fontSize: 10, fill: "#4f46e5", fontWeight: 700 },
      labelBgStyle: { fill: "#eef2ff", borderRadius: 4 },
    });
  }

  for (const e of allEntities) {
    const clist = e.contacts ?? [];
    if (clist.length === 0) continue;
    if (!addedEntityIds.has(e.id)) addEntityNode(e, true);
    for (const c of clist) {
      const nid = ensureContactNode(c);
      rawEdges.push({
        id: `ec-${e.id}-${c.id}`,
        source: e.id,
        target: nid,
        type: "smoothstep",
        style: { stroke: "#0d9488", strokeWidth: 1.25, strokeDasharray: "4,3" },
        markerEnd: { type: MarkerType.ArrowClosed, color: "#0d9488" },
      });
    }
  }

  for (const o of ownerships) {
    if (!o.ownerContactId || !o.entityId) continue;
    const key = `c:${o.ownerContactId}->${o.entityId}`;
    if (ownershipEdgeKeys.has(key)) continue;
    ownershipEdgeKeys.add(key);

    const c = o.ownerContact;
    ensureContactNode(
      c
        ? {
            id: c.id,
            firstName: c.firstName,
            lastName: c.lastName,
            role: null,
            email: null,
          }
        : { id: o.ownerContactId, firstName: "", lastName: "" },
    );
    const nid = `contact:${o.ownerContactId}`;
    if (!addedEntityIds.has(o.entityId)) {
      const te = entityById.get(o.entityId);
      if (te) addEntityNode(te, true);
    }
    if (!addedEntityIds.has(o.entityId)) continue;

    rawEdges.push({
      id: `owc-${o.ownerContactId}-${o.entityId}`,
      source: nid,
      target: o.entityId,
      type: "smoothstep",
      animated: true,
      style: { stroke: "#6366f1", strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: "#6366f1" },
      label: o.percentage != null ? `${o.percentage}%` : undefined,
      labelStyle: { fontSize: 10, fill: "#4f46e5", fontWeight: 700 },
      labelBgStyle: { fill: "#eef2ff", borderRadius: 4 },
    });
  }

  for (const eng of engagements) {
    const eid = eng.entityId?.trim();
    if (!eid) continue;
    if (!addedEntityIds.has(eid)) {
      const ent = entityById.get(eid);
      if (ent) addEntityNode(ent, true);
    }
    if (!addedEntityIds.has(eid)) continue;

    const nid = `engagement:${eng.id}`;
    if (!graphNodeIds.has(nid)) {
      graphNodeIds.add(nid);
      const pkgName = eng.package?.name?.trim();
      const lineHint = (eng.lines ?? [])
        .map((l) => l.customServiceName || l.catalogueItem?.name)
        .filter(Boolean)
        .slice(0, 2)
        .join(", ");
      const label = pkgName || lineHint || "Engagement";
      rawNodes.push({
        id: nid,
        type: "engagement",
        position: { x: 0, y: 0 },
        data: {
          label,
          status: eng.status,
          subtitle: pkgName && lineHint ? lineHint : !pkgName ? undefined : lineHint || undefined,
        },
      });
    }

    rawEdges.push({
      id: `eng-${eng.id}-${eid}`,
      source: nid,
      target: eid,
      type: "smoothstep",
      style: { stroke: "#d97706", strokeWidth: 1.5 },
      markerEnd: { type: MarkerType.ArrowClosed, color: "#d97706" },
    });
  }

  const orphanList = allEntities.filter((e) => !connectedIds.has(e.id));
  for (const e of orphanList) {
    if (addedEntityIds.has(e.id)) continue;
    addedEntityIds.add(e.id);
    graphNodeIds.add(e.id);
    const contacts = e.contacts ?? [];
    const contactNames = contacts
      .slice(0, 2)
      .map((c) => `${c.firstName} ${c.lastName}`.trim())
      .join(", ");
    rawNodes.push({
      id: e.id,
      type: "entity",
      position: { x: 0, y: 0 },
      data: {
        label: e.entityName,
        entityType: e.entityType,
        status: e.status,
        contactNames: contactNames || undefined,
        isRoot: true,
      },
    });
  }

  return { nodes: rawNodes, edges: rawEdges, orphans: [] };
}

// ─── Entity tree node (collapsible) ──────────────────────────────────────────

function EntityTreeNode({ entity, depth = 0 }: { entity: HierarchyEntity; depth?: number }) {
  const [open, setOpen] = useState(depth < 2);
  const hasChildren = (entity.children?.length ?? 0) > 0;
  const typeColor = ENTITY_TYPE_COLORS[entity.entityType ?? ""] ?? "text-slate-500 bg-slate-500/10";

  return (
    <li>
      <div
        className={cn(
          "flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/50 cursor-pointer select-none",
        )}
        style={{ paddingLeft: depth > 0 ? `${depth * 16 + 8}px` : "8px" }}
        onClick={() => hasChildren && setOpen((v) => !v)}
      >
        {hasChildren ? (
          open ? <ChevronDown className="size-3.5 text-muted-foreground shrink-0" /> : <ChevronRight className="size-3.5 text-muted-foreground shrink-0" />
        ) : (
          <span className="size-3.5 shrink-0" />
        )}
        <div className={cn("flex items-center justify-center rounded-md p-1 shrink-0", typeColor)}>
          <EntityIcon type={entity.entityType} className="size-3" />
        </div>
        <span className="text-sm font-medium truncate">{entity.entityName}</span>
        <div className="flex gap-1.5 ml-auto shrink-0 items-center">
          {entity.abn && (
            <span className="text-[10px] text-muted-foreground bg-muted/30 px-1.5 py-0.5 rounded border border-border/40 font-mono">
              {entity.abn}
            </span>
          )}
          <span className={cn("text-[10px] font-medium", typeColor.split(" ")[0])}>
            {ENTITY_TYPE_LABELS[entity.entityType ?? ""] ?? ""}
          </span>
        </div>
        {entity.status === "INACTIVE" && (
          <span className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] text-muted-foreground shrink-0">Inactive</span>
        )}
      </div>
      {open && hasChildren && (
        <ul className="space-y-0.5">
          {entity.children!.map((child) => (
            <EntityTreeNode key={(child as HierarchyEntity).id} entity={child as HierarchyEntity} depth={depth + 1} />
          ))}
        </ul>
      )}
    </li>
  );
}

// ─── Client group card ────────────────────────────────────────────────────────

function ClientGroupCard({ group }: { group: ClientGroup }) {
  const [open, setOpen] = useState(true);
  const initials = group.contactName
    .split(/\s+/)
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase() || "?";

  return (
    <div className="group relative flex flex-col overflow-hidden rounded-[24px] border border-border/60 bg-white shadow-sm transition-all hover:border-indigo-500/30 hover:shadow-xl hover:shadow-indigo-500/5 dark:border-white/10 dark:bg-neutral-950/80">
      <div className="p-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-base font-bold text-white shadow-lg shadow-indigo-500/20">
              {initials}
            </div>
            <div>
              <h3 className="text-sm font-bold tracking-tight text-foreground">{group.contactName}</h3>
              <p className="text-[11px] text-muted-foreground truncate max-w-[180px]">
                {group.contactEmail || "No email"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="h-6 rounded-lg bg-indigo-500/5 text-indigo-600 border-indigo-500/20 text-[10px] font-bold">
              {group.entities.length} {group.entities.length === 1 ? "Entity" : "Entities"}
            </Badge>
            <button
              onClick={() => setOpen(!open)}
              className="h-8 w-8 flex items-center justify-center rounded-xl hover:bg-indigo-500/10 hover:text-indigo-600 transition-colors"
            >
              {open ? <ChevronDown className="size-4" /> : <ChevronRight className="size-4" />}
            </button>
          </div>
        </div>
      </div>

      {open && (
        <div className="border-t border-border/40 bg-muted/20 dark:border-white/5 dark:bg-white/5">
          <div className="p-3 space-y-2">
            {group.entities.map((e) => {
              const typeColor = ENTITY_TYPE_COLORS[e.entityType ?? ""] ?? "text-slate-500 bg-slate-500/10";
              return (
                <div 
                  key={e.id} 
                  className="flex items-center justify-between gap-3 rounded-xl border border-border/40 bg-white p-2.5 transition-all hover:border-indigo-500/40 hover:shadow-sm dark:border-white/5 dark:bg-neutral-900/50"
                >
                  <div className="flex items-center gap-2.5">
                    <div className={cn("flex items-center justify-center size-8 rounded-lg shrink-0", typeColor)}>
                      <EntityIcon type={e.entityType} className="size-3.5" />
                    </div>
                    <div>
                      <p className="text-[12.5px] font-bold text-foreground leading-tight">{e.entityName}</p>
                      <p className="text-[10px] text-muted-foreground/80 font-medium uppercase tracking-wider">
                        {ENTITY_TYPE_LABELS[e.entityType ?? ""] ?? "Entity"}
                      </p>
                    </div>
                  </div>
                  {e.status === "INACTIVE" && (
                    <span className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-bold text-muted-foreground uppercase">Inactive</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

type ViewMode = "groups" | "graph" | "tree";

export function CrmVisualHierarchy({ data }: { data: any }) {
  const [viewMode, setViewMode] = useState<ViewMode>("tree");

  /** Table/list entities often omit `contacts`; merge from full hierarchy payload for graph links. */
  const mergedEntities: HierarchyEntity[] = useMemo(() => {
    const list: HierarchyEntity[] = Array.isArray(data?.entities) ? data.entities : [];
    const src = Array.isArray((data as { hierarchyEntities?: HierarchyEntity[] })?.hierarchyEntities)
      ? (data as { hierarchyEntities?: HierarchyEntity[] }).hierarchyEntities
      : undefined;
    if (!src?.length) return list;
    const contactMap = new Map(src.map((e) => [e.id, e.contacts]));
    return list.map((e) => {
      const c = contactMap.get(e.id);
      if (c?.length && !(e.contacts && e.contacts.length)) return { ...e, contacts: c };
      return e;
    });
  }, [data]);

  // ── Build tree from API data ────────────────────────────────────────────────
  const tree: any[] = useMemo(() => {
    const all: HierarchyEntity[] = mergedEntities;
    const clientRecords: any[] = Array.isArray(data?.clientGroups) ? data.clientGroups : [];
    
    // First, build the legal entity parent-child tree
    const byId = new Map(all.map((e) => [e.id, { ...e, children: [] as HierarchyEntity[] }]));
    const entityRoots: HierarchyEntity[] = [];
    
    for (const e of all) {
      const node = byId.get(e.id)!;
      if (e.parentEntityId && byId.has(e.parentEntityId)) {
        byId.get(e.parentEntityId)!.children!.push(node);
      } else {
        entityRoots.push(node);
      }
    }
    
    // If we have client records, use them as roots
    if (clientRecords.length > 0) {
      return clientRecords.map((cr: any) => {
        const clientEntityIds = linkedEntityIdsForClientRecord(cr);

        // Top-level entities for this client (roots of legal-entity tree that belong to the group)
        const rootsForClient = entityRoots.filter((root) => clientEntityIds.has(root.id));

        const label = (cr.clientName ?? cr.contactName ?? "Client") as string;
        return {
          id: `client-${cr.id ?? cr.key}`,
          isClientRecord: true,
          clientName: label,
          children: rootsForClient,
        };
      });
    }

    return entityRoots;
  }, [mergedEntities, data?.clientGroups]);

  const allEntities: HierarchyEntity[] = useMemo(() => {
    const fromTree: HierarchyEntity[] = [];
    const walk = (nodes: HierarchyEntity[]) => {
      nodes.forEach((n) => {
        fromTree.push(n);
        walk(n.children ?? []);
      });
    };
    walk(tree);
    const byId = new Map(fromTree.map((e) => [e.id, e]));
    for (const e of mergedEntities) if (!byId.has(e.id)) fromTree.push(e);
    return fromTree;
  }, [tree, mergedEntities]);

  const ownerships: Ownership[] = useMemo(() => (Array.isArray(data?.ownerships) ? data.ownerships : []), [data]);

  // ── Client groups (passed from parent OR built from contacts) ───────────────
  const clientGroups: ClientGroup[] = useMemo(() => {
    const raw = Array.isArray(data?.clientGroups) ? data.clientGroups : [];
    // EntityManager passes CRM client records — map to ClientGroup (contactName + entities[])
    if (raw.length > 0) {
      return clientRecordsToClientGroups(raw as CrmClientRecordV2Row[], mergedEntities);
    }
    // Build from contacts on entities
    const map = new Map<string, ClientGroup>();
    for (const e of allEntities) {
      const contacts = e.contacts ?? [];
      const primary = contacts.find((c) => c.isPrimaryContact) ?? contacts[0] ?? null;
      const key = primary ? primary.id : "__none__";
      const name = primary
        ? `${primary.firstName ?? ""} ${primary.lastName ?? ""}`.trim() || primary.email || "Unknown"
        : e.entityName;
      if (!map.has(key)) {
        map.set(key, {
          key,
          contactName: name,
          contactEmail: primary?.email ?? undefined,
          contactId: primary?.id ?? null,
          entities: [],
        });
      }
      map.get(key)!.entities.push(e);
    }
    return [...map.values()].sort((a, b) => a.contactName.localeCompare(b.contactName));
  }, [allEntities, data, mergedEntities]);

  const hasEntityRows = allEntities.length > 0;
  const hasClientRows =
    Array.isArray(data?.clientGroups) && (data.clientGroups as unknown[]).length > 0;

  const engagements: CrmHierarchyEngagementRow[] = useMemo(
    () =>
      Array.isArray((data as { engagements?: CrmHierarchyEngagementRow[] })?.engagements)
        ? ((data as { engagements?: CrmHierarchyEngagementRow[] }).engagements ?? [])
        : [],
    [data],
  );

  // ── Graph edges: parent, ownership, contacts, client bridge, engagements ───
  const hasParentLinks = useMemo(() => tree.some((r) => (r.children?.length ?? 0) > 0), [tree]);
  const hasOwnershipLinks = ownerships.length > 0;
  const hasContactLinks = useMemo(
    () => allEntities.some((e) => (e.contacts?.length ?? 0) > 0),
    [allEntities],
  );
  const hasEngagementLinks = engagements.length > 0;
  const hasClientBridge = useMemo(() => tree.some((r: { isClientRecord?: boolean }) => r.isClientRecord), [tree]);
  const hasLinks =
    hasParentLinks ||
    hasOwnershipLinks ||
    hasContactLinks ||
    hasEngagementLinks ||
    hasClientBridge;

  const { nodes: rawNodes, edges: rawEdges } = useMemo(
    () => buildGraph(tree, ownerships, allEntities, engagements),
    [tree, ownerships, allEntities, engagements],
  );

  const { nodes: layoutNodes, edges: layoutEdges } = useMemo(
    () => (rawNodes.length ? applyDagreLayout(rawNodes, rawEdges) : { nodes: [], edges: [] }),
    [rawNodes, rawEdges],
  );

  if (!hasEntityRows && !hasClientRows) {
    return (
      <div className="flex h-[500px] w-full flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-border/80 bg-muted/20">
        <Building2 className="size-9 text-muted-foreground/50" strokeWidth={1.25} />
        <p className="text-sm text-muted-foreground">No clients or entities to display.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 p-3">
      {/* View toggle + stats */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex rounded-lg border border-border overflow-hidden text-xs font-medium">
          {(
            [
              { id: "groups" as const, label: "By Client" },
              { id: "tree" as const, label: "Tree" },
              { id: "graph" as const, label: "Graph" },
            ] as const
          ).map((v) => (
            <button
              key={v.id}
              className={cn(
                "px-3 py-1.5 transition-colors",
                viewMode === v.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-background text-muted-foreground hover:bg-muted",
              )}
              onClick={() => setViewMode(v.id)}
            >
              {v.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3 text-xs text-muted-foreground">
          <span>{allEntities.length} entities · {clientGroups.length} clients</span>
          {hasLinks && (
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {hasClientBridge ? (
                <span className="flex items-center gap-1">
                  <span className="h-px w-5 inline-block" style={{ borderTop: "2px solid #9333ea" }} /> Client
                </span>
              ) : null}
              <span className="flex items-center gap-1">
                <span className="h-px w-5 inline-block" style={{ borderTop: "2px dashed #94a3b8" }} /> Parent
              </span>
              <span className="flex items-center gap-1">
                <span className="h-px w-5 inline-block" style={{ borderTop: "2px solid #6366f1" }} /> Ownership
              </span>
              {hasContactLinks ? (
                <span className="flex items-center gap-1">
                  <span className="h-px w-5 inline-block" style={{ borderTop: "2px dashed #0d9488" }} /> Contact
                </span>
              ) : null}
              {hasEngagementLinks ? (
                <span className="flex items-center gap-1">
                  <span className="h-px w-5 inline-block" style={{ borderTop: "2px solid #d97706" }} /> Package / engagement
                </span>
              ) : null}
            </span>
          )}
        </div>
      </div>

      {/* ── By Client view (default) ── */}
      {viewMode === "groups" && (
        <div className="grid gap-6 sm:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3">
          {clientGroups.length > 0 ? (
            clientGroups.map((group) => (
              <ClientGroupCard key={group.key} group={group} />
            ))
          ) : (
            <div className="col-span-full flex h-40 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-border bg-muted/10">
              <Users className="size-8 text-muted-foreground/30" />
              <p className="text-sm text-muted-foreground">No client groups to display.</p>
            </div>
          )}
        </div>
      )}

      {/* ── Tree view ── */}
      {viewMode === "tree" && (
        <div className="rounded-xl border border-border/60 bg-card">
          {tree.length > 0 ? (
            <div className="divide-y divide-border">
              {tree.map((root) => {
                const childCount = countDescendants(root);
                const isClient = root.isClientRecord;
                const typeColor = isClient ? "text-indigo-600 bg-indigo-500/10" : (ENTITY_TYPE_COLORS[root.entityType ?? ""] ?? "text-slate-500 bg-slate-500/10");
                
                return (
                  <div key={root.id} className="p-4 hover:bg-muted/10 transition-colors">
                    <div className="mb-2 flex items-center gap-3">
                      <div className={cn("flex items-center justify-center rounded-xl p-2 shadow-sm", typeColor)}>
                        {isClient ? <Users className="size-5" /> : <EntityIcon type={root.entityType} className="size-5" />}
                      </div>
                      <div>
                        <span className="font-bold text-base tracking-tight">{isClient ? root.clientName : root.entityName}</span>
                        <div className="flex gap-2 items-center mt-0.5">
                          {isClient ? (
                            <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-600/70">Client Group</span>
                          ) : (
                            <>
                              {root.abn && <span className="text-[10px] font-mono text-muted-foreground">{root.abn}</span>}
                              <Badge className="text-[10px] px-2 py-0.5 bg-muted text-muted-foreground border-border font-bold">
                                {ENTITY_TYPE_LABELS[root.entityType ?? ""] ?? "Entity"}
                              </Badge>
                            </>
                          )}
                          {childCount > 0 && (
                            <Badge className="text-[10px] px-2 py-0.5 bg-indigo-500/10 text-indigo-600 border-indigo-200/50 font-bold">
                              {childCount} {isClient ? "Entities" : "Sub-entities"}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>
                    {(root.children?.length ?? 0) > 0 && (
                      <ul className="space-y-1 mt-4 pl-4 border-l-2 border-indigo-100/50 dark:border-indigo-500/10">
                        {root.children!.map((child: any) => (
                          <EntityTreeNode key={child.id} entity={child} depth={0} />
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="flex h-32 items-center justify-center">
              <p className="text-sm text-muted-foreground">No hierarchy links set up yet. Add parent entities in the entity detail.</p>
            </div>
          )}
        </div>
      )}

      {/* ── Graph view ── */}
      {viewMode === "graph" && (
        <>
          {layoutNodes.length > 0 ? (
            <ReactFlowProvider>
              <HierarchyGraphCanvas layoutNodes={layoutNodes} layoutEdges={layoutEdges} />
            </ReactFlowProvider>
          ) : (
            <div className="flex h-48 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-muted/20">
              <p className="text-sm text-muted-foreground">No entities to display in the graph.</p>
            </div>
          )}
          <p className="text-[11px] text-muted-foreground">
            Purple: client record → entities. Gray dashed: legal parent → child. Indigo: ownership (%). Teal dashed: entity → contacts. Amber: service package / engagement → entity. Zoom or drag to explore.
          </p>
        </>
      )}
    </div>
  );
}

function countDescendants(node: HierarchyEntity): number {
  return (node.children ?? []).reduce((sum, c) => sum + 1 + countDescendants(c as HierarchyEntity), 0);
}
