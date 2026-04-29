"use client";

import { PanelLeft } from "lucide-react";

import { cn } from "@/lib/utils";

import {
  type ActionTemplate,
  type DraftState,
  type TemplatePayload,
  type TriggerTemplate,
} from "@/components/automation/automation-flow-kit";

type SidebarProps = {
  draft: DraftState;
  groupedActionTemplates: { category: string; templates: ActionTemplate[] }[];
  triggerTemplates: TriggerTemplate[];
  onTriggerSelect: (triggerType: TriggerTemplate["triggerType"]) => void;
  onActionAdd: (template: ActionTemplate) => void;
};

export function Sidebar({
  draft,
  groupedActionTemplates,
  triggerTemplates,
  onTriggerSelect,
  onActionAdd,
}: SidebarProps) {
  return (
    <aside className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[18px] border border-border bg-card/85 p-2 shadow-sm backdrop-blur-sm dark:bg-card/60">
      <div className="flex items-center gap-2 px-1 py-1.5">
        <div className="flex size-8 items-center justify-center rounded-lg border border-border bg-muted/50 text-muted-foreground">
          <PanelLeft className="size-4" />
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
            Step library
          </p>
          <p className="text-xs text-muted-foreground">Pick a starter or outcome, then place it on the canvas.</p>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-1 pb-1 pr-1">
        <section className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            When…
          </p>
          {triggerTemplates.map((template) => {
            const Icon = template.icon;
            return (
              <button
                key={template.triggerType}
                type="button"
                draggable
                onDragStart={(event) => {
                  event.dataTransfer.setData(
                    "application/x-portal-flow",
                    JSON.stringify({
                      kind: "trigger",
                      triggerType: template.triggerType,
                    } satisfies TemplatePayload),
                  );
                }}
                onClick={() => onTriggerSelect(template.triggerType)}
                className={cn(
                  "flex w-full items-start gap-3 rounded-xl border px-3 py-3 text-left transition",
                  draft.triggerType === template.triggerType
                    ? "border-primary/35 bg-primary/10"
                    : "border-border bg-muted/30 hover:border-primary/35 hover:bg-card",
                )}
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-primary">
                  <Icon className="size-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-foreground">{template.label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{template.summary}</p>
                </div>
              </button>
            );
          })}
        </section>

        {groupedActionTemplates.map((group) => (
          <section key={group.category} className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {group.category}
            </p>
            {group.templates.map((template) => {
              const Icon = template.icon;
              return (
                <button
                  key={template.actionKey}
                  type="button"
                  draggable
                  onDragStart={(event) => {
                    event.dataTransfer.setData(
                      "application/x-portal-flow",
                      JSON.stringify({
                        kind: "action",
                        actionKey: template.actionKey,
                      } satisfies TemplatePayload),
                    );
                  }}
                  onClick={() => onActionAdd(template)}
                  className="flex w-full items-start gap-3 rounded-xl border border-border bg-muted/30 px-3 py-3 text-left transition hover:border-primary/35 hover:bg-card"
                >
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground">
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-foreground">{template.label}</p>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{template.summary}</p>
                  </div>
                </button>
              );
            })}
          </section>
        ))}
      </div>
    </aside>
  );
}
