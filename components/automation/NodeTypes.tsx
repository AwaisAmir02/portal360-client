"use client";

import * as React from "react";
import { Handle, Position, type NodeProps } from "reactflow";

import { cn } from "@/lib/utils";

import {
  NODE_ICONS,
  type FlowNodeData,
} from "@/components/automation/automation-flow-kit";
import { Sparkles } from "lucide-react";

export function AutomationNode({ data, selected }: NodeProps<FlowNodeData>) {
  const IconComp = NODE_ICONS[data.iconKey] ?? Sparkles;
  const isTrigger = data.kind === "trigger";

  return (
    <div
      className={cn(
        "relative min-w-[250px] rounded-xl border border-border bg-card px-4 py-4 shadow-sm transition-colors duration-200",
        selected
          ? "border-primary/50 shadow-md ring-1 ring-primary/15"
          : "hover:border-primary/35 hover:bg-muted/20 hover:shadow-md",
      )}
    >
      {!isTrigger ? (
        <Handle
          type="target"
          position={Position.Top}
          className="!h-3 !w-3 !border-2 !border-background !bg-primary"
        />
      ) : null}
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10 text-primary",
          )}
        >
          <IconComp className="size-4.5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-border bg-muted/50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              {isTrigger ? "Trigger" : "Action"}
            </span>
            {data.connectorLabel ? (
              <span className="rounded-full border border-border bg-muted/40 px-2.5 py-1 text-[10px] font-medium text-muted-foreground">
                {data.connectorLabel}
              </span>
            ) : null}
          </div>
          <p className="mt-3 text-sm font-semibold text-foreground">{data.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{data.summary}</p>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-3 !w-3 !border-2 !border-background !bg-primary"
      />
    </div>
  );
}

export const flowNodeTypes = {
  automation: AutomationNode,
};
