"use client";

import { ArrowRight, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { type FlowNodeData } from "@/components/automation/automation-flow-kit";
import type { WorkflowTriggerType } from "@/hooks/use-workflow-automation";

type InspectorProps = {
  selectedNode: { id: string; data: FlowNodeData } | null;
  configText: string;
  configError: string | null;
  onNodeLabelChange: (nodeId: string, label: string) => void;
  onTriggerTypeChange: (nodeId: string, triggerType: WorkflowTriggerType) => void;
  onActionTypeChange: (nodeId: string, actionKey: string) => void;
  onConfigTextChange: (value: string) => void;
  onApplyConfig: () => void;
  onDeleteNode: (nodeId: string) => void;
  onMoveNode: (direction: "up" | "down") => void;
};

export function Inspector({
  selectedNode,
  configText,
  configError,
  onNodeLabelChange,
  onTriggerTypeChange,
  onActionTypeChange,
  onConfigTextChange,
  onApplyConfig,
  onDeleteNode,
  onMoveNode,
}: InspectorProps) {
  return (
    <aside className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[18px] border border-border bg-card/85 p-2 shadow-sm backdrop-blur-sm dark:bg-card/60">
      <div className="px-1 py-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Selected step
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Tap a card on the flow to rename it or adjust options.
        </p>
      </div>

      {selectedNode ? (
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-1 pb-1 pr-1">
          <div className="rounded-xl border border-border bg-muted/40 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-foreground">{selectedNode.data.title}</p>
              <span className="rounded-full border border-border bg-background px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
                {selectedNode.data.kind}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              {selectedNode.data.summary}
            </p>
          </div>

          <label className="space-y-2 text-sm">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Label
            </span>
            <Input
              value={selectedNode.data.title}
              onChange={(event) => onNodeLabelChange(selectedNode.id, event.target.value)}
              className="h-9 border-border bg-background text-foreground"
            />
          </label>

          {selectedNode.data.kind === "trigger" ? (
            <label className="space-y-2 text-sm">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                Starter type
              </span>
              <select
                value={selectedNode.data.triggerType}
                onChange={(event) =>
                  onTriggerTypeChange(selectedNode.id, event.target.value as WorkflowTriggerType)
                }
                className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none"
              >
                <option value="MANUAL">Run manually</option>
                <option value="TASK_CREATED">When a task is created</option>
              </select>
            </label>
          ) : (
            <>
              <label className="space-y-2 text-sm">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                  Step type
                </span>
                <select
                  value={selectedNode.data.actionKey}
                  onChange={(event) => onActionTypeChange(selectedNode.id, event.target.value)}
                  className="h-9 w-full rounded-xl border border-border bg-background px-3 text-sm text-foreground outline-none"
                >
                  <option value="send_chat_message">Send team chat</option>
                  <option value="send_email">Send email</option>
                  <option value="create_task">Create task</option>
                  <option value="create_entity">Create record</option>
                  <option value="create_worksheet">Create worksheet</option>
                </select>
              </label>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                    Extra settings
                  </span>
                  <Button type="button" variant="outline" size="sm" className="h-8 rounded-lg" onClick={onApplyConfig}>
                    Apply
                  </Button>
                </div>
                <textarea
                  value={configText}
                  onChange={(event) => onConfigTextChange(event.target.value)}
                  onBlur={onApplyConfig}
                  className="min-h-[220px] w-full rounded-xl border border-border bg-background px-3 py-3 text-xs text-foreground outline-none placeholder:text-muted-foreground"
                  placeholder='Optional structured settings (often filled in by your admin).'
                  spellCheck={false}
                />
                {configError ? <p className="text-xs text-destructive">{configError}</p> : null}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => onMoveNode("up")}
                >
                  <ArrowRight className="size-4 rotate-[-90deg]" />
                  Move up
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => onMoveNode("down")}
                >
                  <ArrowRight className="size-4 rotate-90" />
                  Move down
                </Button>
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full rounded-xl border-destructive/30 bg-destructive/5 text-destructive hover:bg-destructive/10"
                onClick={() => onDeleteNode(selectedNode.id)}
              >
                <Trash2 className="size-4" />
                Remove step
              </Button>
            </>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-border bg-muted/25 px-4 py-8 text-center">
          <p className="text-sm font-semibold text-foreground">Nothing selected yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Choose a step on the flow to rename it or tweak options here.
          </p>
        </div>
      )}
    </aside>
  );
}
