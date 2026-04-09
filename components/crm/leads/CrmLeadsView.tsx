"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { CrmLead, LeadStage } from "@/components/crm/crm-types";
import { cn } from "@/lib/utils";
import { SelectField } from "@/components/ui/select-field";
import { GripVertical, LayoutGrid, List, Search } from "lucide-react";

const stages: LeadStage[] = ["new", "contacted", "qualified", "proposal", "negotiation"];

export function CrmLeadsView({
  onOpenProposal,
  leads,
  setLeads,
  onResetBoard,
}: {
  onOpenProposal: () => void;
  leads: CrmLead[];
  setLeads: React.Dispatch<React.SetStateAction<CrmLead[]>>;
  onResetBoard: () => void;
}) {
  const [query, setQuery] = React.useState("");
  const [view, setView] = React.useState<"grid" | "list">("grid");
  const [draggingLeadId, setDraggingLeadId] = React.useState<string | null>(null);
  const [dropStage, setDropStage] = React.useState<LeadStage | null>(null);

  const filtered = leads.filter((l) => {
    const q = query.trim().toLowerCase();
    return !q || l.name.toLowerCase().includes(q) || l.email.toLowerCase().includes(q) || l.company.toLowerCase().includes(q);
  });

  const moveLeadToStage = React.useCallback((leadId: string, stage: LeadStage) => {
    setLeads((current) => current.map((lead) => (lead.id === leadId ? { ...lead, stage } : lead)));
  }, []);
  const handleDragStart = React.useCallback((event: React.DragEvent<HTMLDivElement>, leadId: string) => {
    event.dataTransfer.setData("text/plain", leadId);
    event.dataTransfer.effectAllowed = "move";
    setDraggingLeadId(leadId);
  }, []);

  return (
    <section className="rounded-3xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
      <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-border/60 bg-muted/20 p-2 dark:border-white/10">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search leads by name or email..." className="h-9 rounded-lg border-border/60 bg-background pl-9" />
        </div>
        <div className="inline-flex rounded-lg border border-border/60 bg-background p-0.5">
          <button type="button" className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs", view === "grid" && "bg-[#6366F1]/15 text-[#6366F1]")} onClick={() => setView("grid")}>
            <LayoutGrid className="size-3.5" /> Grid
          </button>
          <button type="button" className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs", view === "list" && "bg-[#6366F1]/15 text-[#6366F1]")} onClick={() => setView("list")}>
            <List className="size-3.5" /> List
          </button>
        </div>
        <Button size="sm" className="h-9 rounded-lg bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={onOpenProposal}>
          Add New Lead
        </Button>
        <Button size="sm" variant="outline" className="h-9 rounded-lg" onClick={onResetBoard}>
          Reset Board
        </Button>
      </div>
      <p className="mb-3 text-xs text-muted-foreground">Kanban tip: card ko hold karke drag karo. Agar browser drag na de to card ke "Move to" dropdown se stage change karo.</p>

      {view === "grid" ? (
        <div className="overflow-x-auto">
          <div className="grid min-w-[980px] grid-cols-5 gap-3">
            {stages.map((stage) => {
              const rows = filtered.filter((l) => l.stage === stage);
              return (
                <div
                  key={stage}
                  className={cn(
                    "rounded-2xl border border-border/60 bg-muted/20 p-2 transition-colors dark:border-white/10",
                    dropStage === stage && "border-[#6366F1]/50 bg-[#6366F1]/10"
                  )}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDropStage(stage);
                  }}
                  onDragLeave={() => setDropStage((s) => (s === stage ? null : s))}
                  onDrop={(e) => {
                    e.preventDefault();
                    const leadId = e.dataTransfer.getData("text/plain");
                    if (leadId) moveLeadToStage(leadId, stage);
                    setDropStage(null);
                    setDraggingLeadId(null);
                  }}
                >
                  <div className="mb-2 flex items-center justify-between text-xs font-semibold uppercase">
                    <span>{stage}</span>
                    <span className="rounded-full bg-background px-2 py-0.5">{rows.length}</span>
                  </div>
                  <div className="space-y-2">
                    {rows.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-border/60 p-6 text-center text-xs text-muted-foreground">No leads</div>
                    ) : (
                      rows.map((lead) => (
                        <div
                          key={lead.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, lead.id)}
                          onDragEnd={() => {
                            setDraggingLeadId(null);
                            setDropStage(null);
                          }}
                          className={cn(
                            "cursor-grab rounded-xl border border-border/60 bg-background p-2.5 text-xs active:cursor-grabbing dark:border-white/10",
                            draggingLeadId === lead.id && "opacity-50"
                          )}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold">{lead.name}</p>
                            <span className="inline-flex items-center gap-1 rounded-md border border-border/60 bg-muted/30 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              <GripVertical className="size-3" />
                              Drag
                            </span>
                          </div>
                          <p className="text-muted-foreground">{lead.company}</p>
                          <p className="mt-1 text-[11px] text-[#6366F1]">{lead.email}</p>
                          <p className="mt-1 font-semibold">${lead.value.toLocaleString()}</p>
                          <div className="mt-2">
                            <label className="mb-1 block text-[10px] uppercase text-muted-foreground">Move to</label>
                            <SelectField
                              className="h-7 px-2 text-[11px] uppercase"
                              value={lead.stage}
                              onChange={(e) => moveLeadToStage(lead.id, e.target.value as LeadStage)}
                            >
                              {stages.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </SelectField>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border/60 dark:border-white/10">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-border/60 bg-muted/35 text-[10px] font-bold uppercase tracking-wide text-muted-foreground dark:border-white/10">
                <th className="px-4 py-2">Name</th>
                <th className="px-4 py-2">Company</th>
                <th className="px-4 py-2">Email</th>
                <th className="px-4 py-2">Value</th>
                <th className="px-4 py-2">Stage</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((l) => (
                <tr key={l.id} className="border-b border-border/40 hover:bg-muted/25 dark:border-white/5">
                  <td className="px-4 py-2.5 font-medium">{l.name}</td>
                  <td className="px-4 py-2.5 text-xs">{l.company}</td>
                  <td className="px-4 py-2.5 text-xs text-[#6366F1]">{l.email}</td>
                  <td className="px-4 py-2.5 text-xs">${l.value.toLocaleString()}</td>
                  <td className="px-4 py-2.5 text-xs uppercase">{l.stage}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

