"use client";

import * as React from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Clock,
  Loader2,
  RefreshCw,
  XCircle,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useWorkflowRunsQuery, type WorkflowRun } from "@/hooks/use-workflow-automation";
import { cn } from "@/lib/utils";
import { RUN_STATUS_CONFIG, TRIGGER_LABEL } from "./automation-constants";

function friendlyRecord(obj: Record<string, unknown>): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  for (const [key, raw] of Object.entries(obj)) {
    if (raw === undefined || raw === null) continue;
    const label =
      key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    const value =
      typeof raw === "object"
        ? JSON.stringify(raw as object)
        : String(raw);
    rows.push({ label, value });
  }
  return rows;
}

function RunRow({ run }: { run: WorkflowRun }) {
  const [expanded, setExpanded] = React.useState(false);
  const cfg = RUN_STATUS_CONFIG[run.status] ?? RUN_STATUS_CONFIG.PENDING;
  const triggerLabel = TRIGGER_LABEL[run.triggerType] ?? run.triggerType;
  const duration =
    run.finishedAt && run.startedAt
      ? Math.round(
          (new Date(run.finishedAt).getTime() - new Date(run.startedAt).getTime()) / 1000,
        )
      : null;

  const StatusIcon =
    run.status === "SUCCEEDED"
      ? CheckCircle2
      : run.status === "FAILED"
      ? XCircle
      : run.status === "RUNNING"
      ? Loader2
      : Clock;

  const hasDetails = run.errorMessage || run.input || run.output;

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-center gap-3 px-4 py-3">
        <StatusIcon
          className={cn(
            "size-4 shrink-0",
            run.status === "SUCCEEDED"
              ? "text-emerald-500"
              : run.status === "FAILED"
              ? "text-red-500"
              : run.status === "RUNNING"
              ? "text-blue-500 animate-spin"
              : "text-muted-foreground",
          )}
        />

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span
              className={cn(
                "rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                cfg.color,
              )}
            >
              {cfg.label}
            </span>
            <span className="text-xs text-muted-foreground">{triggerLabel}</span>
            {run.sourcePrompt && (
              <span className="truncate max-w-[200px] text-xs text-muted-foreground italic">
                <span aria-hidden className="not-italic">
                  &ldquo;
                </span>
                {run.sourcePrompt.slice(0, 60)}
                {run.sourcePrompt.length > 60 ? "\u2026" : ""}
                <span aria-hidden className="not-italic">
                  &rdquo;
                </span>
              </span>
            )}
          </div>
          <div className="mt-0.5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="flex items-center gap-1">
              <Clock className="size-3" />
              {new Date(run.startedAt).toLocaleString()}
            </span>
            {duration !== null && (
              <span>{duration}s</span>
            )}
            {run.startedBy && (
              <span>
                by {run.startedBy.fullName ?? run.startedBy.email}
              </span>
            )}
          </div>
        </div>

        {hasDetails && (
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="flex size-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
          >
            <ChevronDown
              className={cn("size-4 transition-transform", expanded ? "rotate-180" : "")}
            />
          </button>
        )}
      </div>

      {expanded && hasDetails && (
        <div className="space-y-3 border-t border-border bg-muted/25 p-4">
          {run.errorMessage && (
            <div className="rounded-xl border border-destructive/25 bg-destructive/5 p-3">
              <div className="mb-1 flex items-center gap-1.5">
                <AlertCircle className="size-3.5 text-destructive" />
                <p className="text-xs font-semibold text-destructive">Something went wrong</p>
              </div>
              <p className="break-words text-xs text-destructive/90">{run.errorMessage}</p>
            </div>
          )}
          {run.input && Object.keys(run.input).length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Context
              </p>
              <dl className="space-y-1.5 rounded-lg border border-border bg-background/80 p-3 text-xs">
                {friendlyRecord(run.input as Record<string, unknown>).map(({ label, value }, i) => (
                  <div key={`in-${i}`} className="grid gap-0.5 sm:grid-cols-[minmax(0,140px)_1fr] sm:gap-2">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="break-words text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
          {run.output && Object.keys(run.output).length > 0 && (
            <div>
              <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                Outcome
              </p>
              <dl className="space-y-1.5 rounded-lg border border-border bg-background/80 p-3 text-xs">
                {friendlyRecord(run.output as Record<string, unknown>).map(({ label, value }, i) => (
                  <div key={`out-${i}`} className="grid gap-0.5 sm:grid-cols-[minmax(0,140px)_1fr] sm:gap-2">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="break-words text-foreground">{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

type AutomationLogsPanelProps = {
  workflowId: string;
  workflowName?: string;
};

export function AutomationLogsPanel({ workflowId, workflowName }: AutomationLogsPanelProps) {
  const { data: runs = [], isLoading, refetch } = useWorkflowRunsQuery(workflowId, 50);

  const succeeded = runs.filter((r) => r.status === "SUCCEEDED").length;
  const failed = runs.filter((r) => r.status === "FAILED").length;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <div className="automation-container flex flex-col gap-6 py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-bold text-foreground">
            {workflowName ? `${workflowName} — ` : ""}Run history
          </h3>
          <p className="text-xs text-muted-foreground">
            {runs.length} runs recorded
            {runs.length > 0 && (
              <> · {succeeded} succeeded · {failed} failed</>
            )}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5 rounded-xl"
          onClick={() => void refetch()}
          disabled={isLoading}
        >
          <RefreshCw className={cn("size-3.5", isLoading ? "animate-spin" : "")} />
          Refresh
        </Button>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-10 text-muted-foreground">
          <Activity className="mr-2 size-5 animate-spin" />
          Loading run history…
        </div>
      )}

      {!isLoading && runs.length === 0 && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 py-14 text-center">
          <Activity className="mb-3 size-8 text-muted-foreground/50" />
          <p className="font-medium text-foreground">No runs yet</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Activity will show here after this automation runs
          </p>
        </div>
      )}

      <div className="space-y-2">
        {runs.map((run) => (
          <RunRow key={run.id} run={run} />
        ))}
      </div>
      </div>
    </div>
  );
}
