"use client";

import * as React from "react";
import { Handle, Position, type NodeProps } from "reactflow";

import { cn } from "@/lib/utils";

import {
  type FlowNodeData,
  getTemplateIcon,
} from "@/components/automation/automation-flow-kit";

export function AutomationNode({ data, selected }: NodeProps<FlowNodeData>) {
  const Icon = getTemplateIcon(data.iconKey);
  const isTrigger = data.kind === "trigger";

  return (
    <div
      className={cn(
        "relative min-w-[250px] rounded-[22px] border px-4 py-4 shadow-[0_1px_0_rgba(255,255,255,0.55)_inset]",
        "transition duration-200",
        selected
          ? "border-[#6366F1]/60 bg-white shadow-[0_16px_42px_rgba(79,70,229,0.16)]"
          : "border-slate-200 bg-white hover:border-[#A5B4FC] hover:shadow-[0_10px_30px_rgba(15,23,42,0.07)]",
      )}
    >
      {!isTrigger ? (
        <Handle
          type="target"
          position={Position.Top}
          className="!h-3 !w-3 !border-2 !border-white !bg-[#6366F1]"
        />
      ) : null}
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-2xl border",
            isTrigger
              ? "border-[#93C5FD]/70 bg-[#EFF6FF] text-[#2563EB]"
              : "border-[#C7D2FE]/70 bg-[#EEF2FF] text-[#4F46E5]",
          )}
        >
          <Icon className="size-4.5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-600">
              {isTrigger ? "Trigger" : "Action"}
            </span>
            {data.connectorLabel ? (
              <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-slate-500">
                {data.connectorLabel}
              </span>
            ) : null}
          </div>
          <p className="mt-3 text-sm font-semibold text-slate-900">{data.title}</p>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">{data.summary}</p>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-3 !w-3 !border-2 !border-white !bg-[#6366F1]"
      />
    </div>
  );
}

export const flowNodeTypes = {
  automation: AutomationNode,
};
