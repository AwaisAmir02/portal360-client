"use client";

import * as React from "react";
import {
  Activity,
  ArrowLeft,
  Calendar,
  Clock,
  Loader2,
  Pause,
  Play,
  Sparkles,
  Trash2,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  useArchiveWorkflowMutation,
  useRunSavedWorkflowMutation,
  useToggleWorkflowMutation,
  useWorkflowQuery,
} from "@/hooks/use-workflow-automation";
import { cn } from "@/lib/utils";
import { AutomationLogsPanel } from "./AutomationLogsPanel";
import { STATUS_CONFIG, TRIGGER_DEFS, TRIGGER_LABEL } from "./automation-constants";
import { WorkflowFlowPreview } from "./workflow-visual";

function conditionLabelsFromTriggerConfig(
  triggerConfig: Record<string, unknown> | null | undefined,
): string[] {
  const raw = triggerConfig?.conditions;
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const row = item as Record<string, unknown>;
      const label = typeof row.label === "string" ? row.label.trim() : "";
      if (label) return label;
      const type = typeof row.type === "string" ? row.type : "";
      const cfg = row.config as Record<string, unknown> | undefined;
      if (type === "email_contains_keywords" && Array.isArray(cfg?.keywords)) {
        return `Email contains: ${(cfg.keywords as string[]).join(", ")}`;
      }
      if (type && cfg && Object.keys(cfg).length) {
        return `${type.replace(/_/g, " ")} · ${JSON.stringify(cfg)}`;
      }
      return type ? type.replace(/_/g, " ") : null;
    })
    .filter(Boolean) as string[];
}

type Tab = "overview" | "logs";

const TAB_LABEL: Record<Tab, string> = {
  overview: "Overview",
  logs: "Run history",
};

type AutomationDetailProps = {
  workflowId: string;
  onBack: () => void;
  onArchived: () => void;
};

export function AutomationDetail({ workflowId, onBack, onArchived }: AutomationDetailProps) {
  const [tab, setTab] = React.useState<Tab>("overview");
  const { data: workflow, isLoading } = useWorkflowQuery(workflowId);
  const toggleMutation = useToggleWorkflowMutation();
  const archiveMutation = useArchiveWorkflowMutation();
  const runMutation = useRunSavedWorkflowMutation();

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        <Loader2 className="mr-2 size-5 animate-spin" />
        Loading…
      </div>
    );
  }

  if (!workflow) {
    return (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        Automation not found
      </div>
    );
  }

  const cfg = STATUS_CONFIG[workflow.status] ?? STATUS_CONFIG.DRAFT;
  const isActive = workflow.status === "ACTIVE";
  const triggerDef = TRIGGER_DEFS.find((t) => t.type === workflow.triggerType);
  const TriggerIcon = triggerDef?.icon ?? Zap;
  const actionNodes = (workflow.nodes ?? []).filter((n) => n.type === "action");

  return (
    <div className="flex h-full min-h-0 flex-col">
      {/* Header */}
      <div className="border-b border-border bg-muted/10 py-4">
        <div className="automation-container flex flex-wrap items-start gap-4 !py-0">
        <button
          type="button"
          onClick={onBack}
          className="mt-0.5 flex items-center gap-1.5 rounded-lg p-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-lg font-bold text-foreground">{workflow.name}</h2>
            <span className={cn("shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide", cfg.color)}>
              <span className={cn("mr-1 inline-block size-1.5 rounded-full align-middle", cfg.dot)} />
              {cfg.label}
            </span>
          </div>
          {workflow.description && (
            <p className="mt-0.5 text-sm text-muted-foreground">{workflow.description}</p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Calendar className="size-3" />
              Created {new Date(workflow.createdAt).toLocaleDateString()}
            </span>
            {workflow.lastRunAt && (
              <span className="flex items-center gap-1">
                <Clock className="size-3" />
                Last run {new Date(workflow.lastRunAt).toLocaleDateString()}
              </span>
            )}
            {workflow.runs && (
              <span className="flex items-center gap-1">
                <Activity className="size-3" />
                {workflow.runs.length} total runs
              </span>
            )}
            {workflow.sourcePrompt && (
              <span className="flex items-center gap-1">
                <Sparkles className="size-3 text-primary" />
                Created with assistant
              </span>
            )}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-xl"
            disabled={runMutation.isPending}
            onClick={() => runMutation.mutate({ workflowId })}
          >
            {runMutation.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Play className="size-3.5" />
            )}
            Run Now
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-xl"
            disabled={toggleMutation.isPending}
            onClick={() => toggleMutation.mutate(workflowId)}
          >
            {toggleMutation.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : isActive ? (
              <Pause className="size-3.5" />
            ) : (
              <Play className="size-3.5" />
            )}
            {isActive ? "Pause" : "Activate"}
          </Button>
          <button
            type="button"
            className="flex size-8 items-center justify-center rounded-lg border border-border text-muted-foreground hover:border-destructive/30 hover:text-destructive"
            onClick={() => {
              if (confirm(`Archive "${workflow.name}"?`)) {
                archiveMutation.mutate(workflowId, { onSuccess: onArchived });
              }
            }}
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border px-4 md:px-6">
        {(["overview", "logs"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              "border-b-2 px-4 py-2.5 text-sm font-medium transition-colors",
              tab === t
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {TAB_LABEL[t]}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === "overview" && (
          <div className="automation-container space-y-6 py-8">
            <div className="rounded-2xl border border-border/80 bg-card/80 p-5 shadow-sm dark:border-white/[0.08]">
              <p className="mb-4 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Flow
              </p>
              <WorkflowFlowPreview
                title={workflow.name}
                description={workflow.description ?? undefined}
                triggerLabel={TRIGGER_LABEL[workflow.triggerType] ?? workflow.triggerType}
                conditionLabels={conditionLabelsFromTriggerConfig(
                  workflow.triggerConfig as Record<string, unknown> | null | undefined,
                )}
                actionLabels={actionNodes.map((n) => n.label)}
              />
            </div>

            {/* Trigger details — compact */}
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Trigger details
              </p>
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "flex size-9 items-center justify-center rounded-xl border",
                    triggerDef?.color ?? "border-border bg-muted/50 text-muted-foreground",
                  )}
                >
                  <TriggerIcon className="size-4" />
                </div>
                <div>
                  <p className="font-semibold text-foreground">
                    {TRIGGER_LABEL[workflow.triggerType] ?? workflow.triggerType}
                  </p>
                  {triggerDef && (
                    <p className="text-xs text-muted-foreground">{triggerDef.description}</p>
                  )}
                </div>
              </div>
            </div>


            {/* Source prompt */}
            {workflow.sourcePrompt && (
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4 dark:bg-primary/10">
                <div className="mb-2 flex items-center gap-1.5">
                  <Sparkles className="size-3.5 text-primary" />
                  <p className="text-xs font-semibold text-foreground">Original brief</p>
                </div>
                <p className="text-sm text-muted-foreground">{workflow.sourcePrompt}</p>
              </div>
            )}
          </div>
        )}

        {tab === "logs" && (
          <AutomationLogsPanel workflowId={workflowId} workflowName={workflow.name} />
        )}
      </div>
    </div>
  );
}
