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
    <aside className="flex h-full min-h-0 w-full flex-col overflow-hidden rounded-[18px] border border-slate-200/80 bg-white/78 p-2 shadow-[0_14px_30px_rgba(15,23,42,0.05)] backdrop-blur">
      <div className="px-1 py-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
          Node inspector
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Select a node on the canvas to edit it.
        </p>
      </div>

      {selectedNode ? (
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-1 pb-1 pr-1">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-slate-900">{selectedNode.data.title}</p>
              <span className="rounded-full border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">
                {selectedNode.data.kind}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              {selectedNode.data.summary}
            </p>
          </div>

          <label className="space-y-2 text-sm">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Label
              </span>
              <Input
                value={selectedNode.data.title}
                onChange={(event) => onNodeLabelChange(selectedNode.id, event.target.value)}
                className="h-9 border-slate-200 bg-slate-50 text-slate-900"
              />
            </label>

          {selectedNode.data.kind === "trigger" ? (
            <label className="space-y-2 text-sm">
              <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                Trigger type
              </span>
                <select
                  value={selectedNode.data.triggerType}
                  onChange={(event) =>
                    onTriggerTypeChange(selectedNode.id, event.target.value as WorkflowTriggerType)
                  }
                  className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none"
                >
                <option value="MANUAL">Manual Trigger</option>
                <option value="TASK_CREATED">Task Created</option>
              </select>
            </label>
          ) : (
            <>
              <label className="space-y-2 text-sm">
                <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                  Action type
                </span>
                <select
                  value={selectedNode.data.actionKey}
                  onChange={(event) => onActionTypeChange(selectedNode.id, event.target.value)}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none"
                >
                  <option value="send_chat_message">Send team chat</option>
                  <option value="send_email">Send email</option>
                  <option value="create_task">Create task</option>
                  <option value="create_entity">Create entity</option>
                  <option value="create_worksheet">Create worksheet</option>
                </select>
              </label>

              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                    Config JSON
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                  className="h-8 rounded-lg border-slate-200 bg-white text-slate-700"
                    onClick={onApplyConfig}
                  >
                    Apply
                  </Button>
                </div>
                <textarea
                  value={configText}
                  onChange={(event) => onConfigTextChange(event.target.value)}
                  onBlur={onApplyConfig}
                  className="min-h-[220px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 font-mono text-xs text-slate-900 outline-none"
                />
                {configError ? <p className="text-xs text-red-500">{configError}</p> : null}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl border-slate-200 bg-white text-slate-700"
                  onClick={() => onMoveNode("up")}
                >
                  <ArrowRight className="size-4 rotate-[-90deg]" />
                  Move up
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-xl border-slate-200 bg-white text-slate-700"
                  onClick={() => onMoveNode("down")}
                >
                  <ArrowRight className="size-4 rotate-90" />
                  Move down
                </Button>
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full rounded-xl border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                onClick={() => onDeleteNode(selectedNode.id)}
              >
                <Trash2 className="size-4" />
                Delete node
              </Button>
            </>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
          <p className="text-sm font-semibold text-slate-900">No node selected</p>
          <p className="mt-1 text-xs text-slate-500">
            Click any node on the canvas to inspect and edit it.
          </p>
        </div>
      )}
    </aside>
  );
}
