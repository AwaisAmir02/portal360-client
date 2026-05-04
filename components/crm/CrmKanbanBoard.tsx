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
import {
  type CrmLeadRecord,
  type CrmLeadStatus,
  CRM_LEAD_STATUSES,
} from "@/hooks/use-crm-leads";
import { GripVertical, DollarSign, TrendingUp } from "lucide-react";

function normalizeColumnOrder(order?: CrmLeadStatus[] | null): CrmLeadStatus[] {
  const base = [...CRM_LEAD_STATUSES];
  if (!order?.length) return base;
  const seen = new Set<CrmLeadStatus>();
  const out: CrmLeadStatus[] = [];
  for (const s of order) {
    if (base.includes(s) && !seen.has(s)) {
      seen.add(s);
      out.push(s);
    }
  }
  for (const s of base) {
    if (!seen.has(s)) out.push(s);
  }
  return out;
}

function labelStatus(s: CrmLeadStatus) {
  return s.replace(/_/g, " ");
}

/** Subtle column identity — readability on wide boards */
function columnHeaderSurface(status: CrmLeadStatus): string {
  switch (status) {
    case "NEW":
      return "border-indigo-300/30 bg-gradient-to-br from-indigo-500/[0.11] to-transparent dark:border-indigo-500/25 dark:from-indigo-500/[0.14]";
    case "CONTACTED":
      return "border-sky-300/30 bg-gradient-to-br from-sky-500/[0.10] to-transparent dark:border-sky-500/25 dark:from-sky-500/[0.12]";
    case "QUALIFIED":
      return "border-cyan-300/30 bg-gradient-to-br from-cyan-500/[0.10] to-transparent dark:border-cyan-500/25 dark:from-cyan-500/[0.12]";
    case "PROPOSAL":
      return "border-amber-300/35 bg-gradient-to-br from-amber-500/[0.11] to-transparent dark:border-amber-500/25 dark:from-amber-500/[0.12]";
    case "NEGOTIATION":
      return "border-violet-300/30 bg-gradient-to-br from-violet-500/[0.10] to-transparent dark:border-violet-500/25 dark:from-violet-500/[0.12]";
    case "CLOSED_WON":
      return "border-emerald-300/35 bg-gradient-to-br from-emerald-500/[0.12] to-transparent dark:border-emerald-500/25 dark:from-emerald-500/[0.14]";
    case "CLOSED_LOST":
      return "border-rose-300/35 bg-gradient-to-br from-rose-500/[0.10] to-transparent dark:border-rose-500/25 dark:from-rose-500/[0.12]";
    default:
      return "border-border/60 bg-muted/20 dark:border-white/10";
  }
}

function sortInColumn(a: CrmLeadRecord, b: CrmLeadRecord) {
  const pa = a.boardPosition ?? 0;
  const pb = b.boardPosition ?? 0;
  if (pa !== pb) return pa - pb;
  return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
}

function KanbanColumn({
  status,
  columnTitle,
  count,
  children,
}: {
  status: CrmLeadStatus;
  columnTitle: string;
  count: number;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `col-${status}` });
  return (
    <div
      ref={setNodeRef}
      className={cn(
        "flex w-[min(100vw-2rem,292px)] shrink-0 flex-col overflow-hidden rounded-2xl border shadow-sm transition-[box-shadow,transform] max-md:snap-start md:w-[min(100%,292px)]",
        "border-border/55 bg-card/40 backdrop-blur-[2px] dark:border-white/[0.09] dark:bg-slate-950/40",
        isOver &&
          "z-[1] scale-[1.01] ring-2 ring-indigo-500/45 ring-offset-2 ring-offset-background dark:ring-indigo-400/40 dark:ring-offset-neutral-950",
      )}
    >
      <div
        className={cn(
          "flex items-center justify-between border-b px-3 py-2.5 dark:border-white/[0.08]",
          columnHeaderSurface(status),
        )}
      >
        <span className="min-w-0 truncate text-[11px] font-bold uppercase tracking-wide text-foreground/90">
          {columnTitle}
        </span>
        <span className="ml-2 shrink-0 rounded-full border border-border/50 bg-background/90 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-muted-foreground shadow-sm dark:border-white/10 dark:bg-white/[0.07]">
          {count}
        </span>
      </div>
      <div
        className={cn(
          "flex min-h-[132px] max-h-[min(58vh,560px)] flex-col gap-2 overflow-y-auto overflow-x-hidden p-2.5 [scrollbar-width:thin]",
          "[scrollbar-color:rgba(99,102,241,0.35)_transparent]",
        )}
      >
        {children}
      </div>
    </div>
  );
}

function DraggableLeadCard({
  lead,
  contactLine,
  onClick,
}: {
  lead: CrmLeadRecord;
  contactLine: string;
  onClick?: () => void;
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
        "rounded-xl border border-border/50 bg-card p-2.5 shadow-sm transition-[box-shadow,transform] hover:border-indigo-400/25 hover:shadow-md dark:border-white/[0.08] dark:bg-slate-950/90 dark:hover:border-indigo-400/20",
        isDragging && "opacity-45 shadow-lg ring-2 ring-indigo-400/30",
        onClick && "cursor-pointer"
      )}
      onClick={onClick}
    >
      <div className="flex gap-1">
        <button
          type="button"
          className="mt-0.5 shrink-0 cursor-grab touch-none text-muted-foreground hover:text-foreground active:cursor-grabbing"
          aria-label="Drag"
          {...listeners}
          {...attributes}
          onClick={(e) => e.stopPropagation()}
        >
          <GripVertical className="size-4" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold leading-snug text-foreground">{lead.title}</p>
          <p className="text-xs text-muted-foreground">{lead.companyName || "—"}</p>
          <p className="mt-1 text-[11px] text-muted-foreground line-clamp-1">{contactLine}</p>
          {(lead.pipelineValue != null || lead.winProbability != null) && (
            <div className="mt-2 flex items-center gap-3 border-t border-border/40 pt-2 text-[10px] font-medium">
              {lead.pipelineValue != null && (
                <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <DollarSign className="size-3" />
                  {new Intl.NumberFormat(undefined, { style: 'currency', currency: 'AUD', maximumFractionDigits: 0 }).format(lead.pipelineValue)}
                </span>
              )}
              {lead.winProbability != null && (
                <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400">
                  <TrendingUp className="size-3" />
                  {lead.winProbability}%
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function CrmKanbanBoard({
  leads,
  onMoveToColumn,
  onLeadClick,
  disabled,
  columnOrder,
  columnLabels,
}: {
  leads: CrmLeadRecord[];
  onMoveToColumn: (leadId: string, newStatus: CrmLeadStatus) => void | Promise<void>;
  onLeadClick?: (lead: CrmLeadRecord) => void;
  disabled?: boolean;
  /** Tenant CRM hub preference; merged with defaults so every stage still has a column. */
  columnOrder?: CrmLeadStatus[];
  columnLabels?: Partial<Record<CrmLeadStatus, string>>;
}) {
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const statuses = React.useMemo(() => normalizeColumnOrder(columnOrder), [columnOrder]);

  const columnTitle = React.useCallback(
    (st: CrmLeadStatus) => {
      const custom = columnLabels?.[st]?.trim();
      if (custom) return custom;
      return labelStatus(st);
    },
    [columnLabels],
  );

  const byStatus = React.useMemo(() => {
    const map = new Map<CrmLeadStatus, CrmLeadRecord[]>();
    for (const s of statuses) map.set(s, []);
    for (const l of leads) {
      const list = map.get(l.status);
      if (list) {
        list.push(l);
      }
    }
    for (const s of statuses) {
      map.set(s, (map.get(s) ?? []).sort(sortInColumn));
    }
    return map;
  }, [leads, statuses]);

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

  const columnOrderKey = statuses.join("|");

  return (
    <DndContext
      key={columnOrderKey}
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-2 pt-0.5 [-webkit-overflow-scrolling:touch] scroll-pl-1 scroll-pr-2 md:gap-3.5 max-md:snap-x max-md:snap-proximity">
        {statuses.map((st) => {
          const col = byStatus.get(st) ?? [];
          return (
            <KanbanColumn key={st} status={st} columnTitle={columnTitle(st)} count={col.length}>
              {col.map((lead) => (
                <DraggableLeadCard
                  key={lead.id}
                  lead={lead}
                  contactLine={contactLine(lead)}
                  onClick={() => onLeadClick?.(lead)}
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
