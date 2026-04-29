"use client";

import * as React from "react";
import {
  Activity,
  ArrowLeft,
  Calendar,
  CheckCircle2,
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
import { ACTION_DEFS, STATUS_CONFIG, TRIGGER_DEFS, TRIGGER_LABEL } from "./automation-constants";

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
          <div className="automation-container space-y-4 py-8">
            {/* Trigger */}
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Trigger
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

            {/* Conditions */}
            {workflow.triggerConfig &&
              typeof workflow.triggerConfig === "object" &&
              "conditions" in workflow.triggerConfig &&
              Array.isArray((workflow.triggerConfig as Record<string, unknown>).conditions) && (
                <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
                  <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                    Conditions
                  </p>
                  <div className="space-y-1.5">
                    {(
                      (workflow.triggerConfig as Record<string, unknown>).conditions as Array<{
                        field: string;
                        operator: string;
                        value: string;
                      }>
                    ).map((c, i) => (
                      <div
                        key={i}
                        className="flex flex-wrap items-center gap-2 rounded-lg bg-muted/40 px-3 py-2 text-sm"
                      >
                        {i > 0 && (
                          <span className="text-xs font-bold text-muted-foreground">AND</span>
                        )}
                        <span className="font-medium text-foreground">{c.field}</span>
                        <span className="text-muted-foreground">{c.operator}</span>
                        <span className="text-foreground">{c.value}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {/* Actions */}
            <div className="rounded-xl border border-border bg-card p-4 shadow-sm">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Actions ({actionNodes.length})
              </p>
              {actionNodes.length === 0 ? (
                <p className="text-sm text-muted-foreground">No actions configured</p>
              ) : (
                <div className="space-y-1.5">
                  {actionNodes.map((node, i) => {
                    const actionDef = ACTION_DEFS.find((a) => a.key === node.actionKey);
                    const ActionIcon = actionDef?.icon ?? CheckCircle2;
                    return (
                      <div
                        key={node.id}
                        className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-3 py-2"
                      >
                        <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-[10px] font-bold text-muted-foreground">
                          {i + 1}
                        </span>
                        <div
                          className={cn(
                            "flex size-7 shrink-0 items-center justify-center rounded-lg border",
                            actionDef?.color ?? "border-border bg-muted/50 text-muted-foreground",
                          )}
                        >
                          <ActionIcon className="size-3.5" />
                        </div>
                        <span className="text-sm text-foreground">{node.label}</span>
                      </div>
                    );
                  })}
                </div>
              )}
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
