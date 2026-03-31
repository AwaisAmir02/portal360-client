"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { cn } from "@/lib/utils";
import type { CrmLeadRecord, CrmLeadStatus } from "@/hooks/use-crm-leads";
import { GripVertical } from "lucide-react";

const STATUSES: CrmLeadStatus[] = [
  "NEW",
  "CONTACTED",
  "QUALIFIED",
  "PROPOSAL",
  "NEGOTIATION",
  "CLOSED_WON",
  "CLOSED_LOST",
];

function labelStatus(s: CrmLeadStatus) {
  return s.replace(/_/g, " ");
}

function sortInColumn(a: CrmLeadRecord, b: CrmLeadRecord) {
  const pa = a.boardPosition ?? 0;
  const pb = b.boardPosition ?? 0;
  if (pa !== pb) return pa - pb;
  return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
}

function KanbanColumn({
  status,
  count,
  children,
}: {
  status: CrmLeadStatus;
  count: number;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col-${status}` });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex w-[min(100%,280px)] shrink-0 flex-col rounded-2xl border border-border/60 bg-muted/15 dark:border-white/10",
        isOver && "ring-2 ring-[#6366F1]/40 ring-offset-2 ring-offset-background dark:ring-offset-neutral-950",
      )}
    >
      <div className="flex items-center justify-between border-b border-border/50 px-3 py-2 dark:border-white/10">
        <span className="text-xs font-bold uppercase tracking-wide text-muted-foreground">
          {labelStatus(status)}
        </span>
        <span className="rounded-full bg-background/80 px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground dark:bg-white/10">
          {count}
        </span>
      </div>
      <div className="flex min-h-[120px] flex-col gap-2 p-2">{children}</div>
    </div>
  );
}

function DraggableLeadCard({
  lead,
  contactLine,
}: {
  lead: CrmLeadRecord;
  contactLine: string;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: lead.id,
  });
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        "rounded-xl border border-border/60 bg-card p-2.5 shadow-sm dark:border-white/10",
        isDragging && "opacity-40",
      )}
    >
      <div className="flex gap-1">
        <button
          type="button"
          className="mt-0.5 shrink-0 cursor-grab touch-none text-muted-foreground hover:text-foreground active:cursor-grabbing"
          aria-label="Drag"
          {...listeners}
          {...attributes}
        >
          <GripVertical className="size-4" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug text-foreground">{lead.title}</p>
          <p className="text-xs text-muted-foreground">{lead.companyName || "—"}</p>
          <p className="mt-1 text-[11px] text-muted-foreground line-clamp-1">{contactLine}</p>
        </div>
      </div>
    </div>
  );
}

export function CrmKanbanBoard({
  leads,
  onMoveToColumn,
  disabled,
}: {
  leads: CrmLeadRecord[];
  onMoveToColumn: (leadId: string, newStatus: CrmLeadStatus) => void | Promise<void>;
  disabled?: boolean;
}) {
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const byStatus = React.useMemo(() => {
    const map = new Map<CrmLeadStatus, CrmLeadRecord[]>();
    for (const s of STATUSES) map.set(s, []);
    for (const l of leads) {
      const list = map.get(l.status);
      if (list) {
        list.push(l);
      }
    }
    for (const s of STATUSES) {
      map.set(s, (map.get(s) ?? []).sort(sortInColumn));
    }
    return map;
  }, [leads]);

  const activeLead = activeId ? leads.find((l) => l.id === activeId) : null;

  const contactLine = (lead: CrmLeadRecord) => {
    const name = [lead.firstName, lead.lastName].filter(Boolean).join(" ").trim();
    return lead.email || name || "—";
  };

  function handleDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
  }

  function handleDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const { active, over } = e;
    if (!over || disabled) return;
    const leadId = String(active.id);
    const lead = leads.find((l) => l.id === leadId);
    if (!lead) return;

    const overId = String(over.id);
    let targetStatus: CrmLeadStatus | undefined;
    if (overId.startsWith("col-")) {
      targetStatus = overId.replace("col-", "") as CrmLeadStatus;
    } else {
      const overLead = leads.find((l) => l.id === overId);
      targetStatus = overLead?.status;
    }
    if (!targetStatus || targetStatus === lead.status) return;
    void onMoveToColumn(leadId, targetStatus);
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-3 overflow-x-auto pb-3 pt-1">
        {STATUSES.map((st) => {
          const col = byStatus.get(st) ?? [];
          return (
            <KanbanColumn key={st} status={st} count={col.length}>
              {col.map((lead) => (
                <DraggableLeadCard
                  key={lead.id}
                  lead={lead}
                  contactLine={contactLine(lead)}
                />
              ))}
            </KanbanColumn>
          );
        })}
      </div>
      <DragOverlay dropAnimation={null}>
        {activeLead ? (
          <div className="w-[260px] rounded-xl border border-border/60 bg-card p-2.5 shadow-lg dark:border-white/10">
            <p className="text-sm font-semibold">{activeLead.title}</p>
            <p className="text-xs text-muted-foreground">{activeLead.companyName || "—"}</p>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
