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
    <aside className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[18px] border border-slate-200/80 bg-white/78 p-2 shadow-[0_14px_30px_rgba(15,23,42,0.05)] backdrop-blur">
      <div className="flex items-center gap-2 px-1 py-1.5">
        <div className="flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500">
          <PanelLeft className="size-4" />
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
            Node palette
          </p>
          <p className="text-xs text-slate-500">Drag or click to add nodes.</p>
        </div>
      </div>

      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-1 pb-1 pr-1">
        <section className="space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
            Triggers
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
                    ? "border-[#6366F1]/40 bg-[#EEF2FF]"
                    : "border-slate-200 bg-slate-50 hover:border-[#A5B4FC] hover:bg-white",
                )}
              >
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#4F46E5]">
                  <Icon className="size-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900">{template.label}</p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">{template.summary}</p>
                </div>
              </button>
            );
          })}
        </section>

        {groupedActionTemplates.map((group) => (
          <section key={group.category} className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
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
                  className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-left transition hover:border-[#A5B4FC] hover:bg-white"
                >
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-900">
                    <Icon className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900">{template.label}</p>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-500">{template.summary}</p>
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
