"use client";

import * as React from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  LayoutGrid,
  Loader2,
  Pause,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wifi,
  Workflow,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAiAssistantStatusQuery } from "@/hooks/use-ai-assistant";
import {
  useArchiveWorkflowMutation,
  useToggleWorkflowMutation,
  useWorkflowAutomationsQuery,
  useWorkflowStatsQuery,
  type WorkflowAutomation,
  type WorkflowAutomationStatus,
} from "@/hooks/use-workflow-automation";
import { cn } from "@/lib/utils";
import { STATUS_CONFIG, TRIGGER_LABEL } from "./automation-constants";
import { AUTOMATION_TEMPLATES, type AutomationTemplate } from "./automation-templates";

type View =
  | "dashboard"
  | "prompt"
  | "manual"
  | "detail"
  | "logs"
  | "connection-test";

type AutomationDashboardProps = {
  onNavigate: (view: View, workflowId?: string) => void;
};

function StatCard({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value: number;
  icon: React.ElementType;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-4 shadow-sm dark:bg-muted/10">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/50 text-primary">
        <Icon className="size-5" />
      </div>
      <div>
        <p className="text-2xl font-bold tracking-tight text-foreground">{value}</p>
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}

function WorkflowCard({
  workflow,
  onOpen,
  onToggle,
  onArchive,
}: {
  workflow: WorkflowAutomation;
  onOpen: () => void;
  onToggle: () => void;
  onArchive: () => void;
}) {
  const cfg = STATUS_CONFIG[workflow.status] ?? STATUS_CONFIG.DRAFT;
  const triggerLabel = TRIGGER_LABEL[workflow.triggerType] ?? workflow.triggerType;
  const lastRun = workflow.runs?.[0];
  const isActive = workflow.status === "ACTIVE";

  return (
    <div className="group relative flex items-start gap-4 rounded-xl border border-border bg-card p-4 shadow-sm transition-colors hover:border-primary/25">
      <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/40">
        <Workflow className="size-5 text-muted-foreground" />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <button type="button" className="min-w-0 text-left" onClick={onOpen}>
            <p className="truncate font-semibold text-foreground hover:text-primary">
              {workflow.name}
            </p>
            {workflow.description ? (
              <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{workflow.description}</p>
            ) : null}
          </button>

          <span
            className={cn(
              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
              cfg.color,
            )}
          >
            <span className={cn("mr-1 inline-block size-1.5 rounded-full align-middle", cfg.dot)} />
            {cfg.label}
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Zap className="size-3 text-primary" />
            {triggerLabel}
          </span>
          {workflow.runs && (
            <span className="flex items-center gap-1">
              <Activity className="size-3" />
              {workflow.runs.length} run{workflow.runs.length !== 1 ? "s" : ""}
            </span>
          )}
          {lastRun && (
            <span className="flex items-center gap-1">
              <Clock className="size-3" />
              Last: {new Date(lastRun.startedAt).toLocaleDateString()}
            </span>
          )}
          {workflow.sourcePrompt ? (
            <span className="flex items-center gap-1">
              <Sparkles className="size-3 text-primary" />
              From assistant
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
        <button
          type="button"
          title={isActive ? "Pause" : "Turn on"}
          onClick={onToggle}
          className="flex size-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          {isActive ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
        </button>
        <button
          type="button"
          title="Open"
          onClick={onOpen}
          className="flex size-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary"
        >
          <ChevronRight className="size-3.5" />
        </button>
        <button
          type="button"
          title="Archive"
          onClick={onArchive}
          className="flex size-8 items-center justify-center rounded-lg border border-border bg-background text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive"
        >
          <Trash2 className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

const STATUS_FILTERS: { label: string; value: WorkflowAutomationStatus | "ALL" }[] = [
  { label: "All", value: "ALL" },
  { label: "On", value: "ACTIVE" },
  { label: "Paused", value: "PAUSED" },
  { label: "Draft", value: "DRAFT" },
  { label: "Needs attention", value: "FAILED" },
];

const TEMPLATE_CATS: Array<AutomationTemplate["category"] | "All"> = [
  "All",
  "Emails",
  "Tasks",
  "Clients",
  "Worksheets",
  "Reminders",
  "Files",
  "Approvals",
];

export function AutomationDashboard({ onNavigate }: AutomationDashboardProps) {
  const { data: workflows = [], isLoading } = useWorkflowAutomationsQuery();
  const { data: stats } = useWorkflowStatsQuery();
  const { data: aiStatus } = useAiAssistantStatusQuery();
  const toggleMutation = useToggleWorkflowMutation();
  const archiveMutation = useArchiveWorkflowMutation();

  const [search, setSearch] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<WorkflowAutomationStatus | "ALL">("ALL");
  const [templateCat, setTemplateCat] = React.useState<(typeof TEMPLATE_CATS)[number]>("All");

  const filtered = React.useMemo(() => {
    return workflows.filter((w) => {
      const matchesSearch =
        !search ||
        w.name.toLowerCase().includes(search.toLowerCase()) ||
        w.description?.toLowerCase().includes(search.toLowerCase());
      const matchesStatus = statusFilter === "ALL" || w.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [workflows, search, statusFilter]);

  const filteredTemplates = React.useMemo(() => {
    if (templateCat === "All") return AUTOMATION_TEMPLATES;
    return AUTOMATION_TEMPLATES.filter((t) => t.category === templateCat);
  }, [templateCat]);

  function applyTemplate(t: AutomationTemplate) {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("automation-draft-prompt", t.prompt);
    }
    onNavigate("prompt");
  }

  const runs7d = stats?.runsLast7Days ?? 0;
  const totalRunsApprox = workflows.reduce((acc, w) => acc + (w.runs?.length ?? 0), 0);
  const successRate =
    totalRunsApprox > 0
      ? Math.round(
          (workflows.reduce(
            (a, w) => a + (w.runs?.filter((r) => r.status === "SUCCEEDED").length ?? 0),
            0,
          ) /
            totalRunsApprox) *
            100,
        )
      : null;

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto">
      <div className="automation-container flex flex-col gap-8 py-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">Automation</h1>
          <p className="max-w-xl text-sm text-muted-foreground">
            Connect clients, tasks, email, and worksheets — set it once, and Portal360 keeps the follow‑ups on track.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* AI connection status — friendly label only, no technical details */}
          {aiStatus !== undefined && (
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium",
                aiStatus.configured
                  ? "border-emerald-200/80 bg-emerald-500/10 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/15 dark:text-emerald-200"
                  : "border-border bg-muted/50 text-muted-foreground",
              )}
            >
              {aiStatus.configured ? (
                <CheckCircle2 className="size-3 shrink-0" />
              ) : (
                <AlertCircle className="size-3 shrink-0" />
              )}
              {aiStatus.configured ? "AI Assistant connected" : "AI Assistant unavailable"}
            </span>
          )}
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-xl"
            onClick={() => onNavigate("connection-test")}
          >
            <Wifi className="size-3.5" />
            Service status
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 rounded-lg"
            onClick={() => onNavigate("prompt")}
          >
            <Sparkles className="size-3.5 text-primary" />
            Assistant
          </Button>
          <Button size="sm" className="gap-1.5 rounded-lg" onClick={() => onNavigate("manual")}>
            <Plus className="size-3.5" />
            Build step by step
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6 lg:gap-4">
        <StatCard label="Total flows" value={stats?.total ?? workflows.length} icon={Workflow} />
        <StatCard label="Running" value={stats?.active ?? workflows.filter((w) => w.status === "ACTIVE").length} icon={CheckCircle2} />
        <StatCard label="Paused" value={stats?.paused ?? workflows.filter((w) => w.status === "PAUSED").length} icon={Pause} />
        <StatCard label="Drafts" value={stats?.draft ?? workflows.filter((w) => w.status === "DRAFT").length} icon={FileText} />
        <StatCard label="Needs attention" value={stats?.failed ?? workflows.filter((w) => w.status === "FAILED").length} icon={AlertCircle} />
        <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/20 p-4 shadow-sm dark:bg-muted/10">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-muted/50 text-primary">
            <Activity className="size-5" />
          </div>
          <div>
            <p className="text-2xl font-bold tracking-tight text-foreground">{runs7d}</p>
            <p className="text-xs font-medium text-muted-foreground">Runs (7 days)</p>
            {successRate != null ? (
              <p className="text-[10px] text-muted-foreground">~{successRate}% successful</p>
            ) : null}
          </div>
        </div>
      </div>

      <section className="space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <LayoutGrid className="size-4 text-muted-foreground" />
              Popular starting points
            </h2>
            <p className="text-xs text-muted-foreground">Tap one to open the assistant with a ready‑to‑edit brief</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TEMPLATE_CATS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setTemplateCat(c)}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors",
                  templateCat === c
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-muted/30 text-muted-foreground hover:bg-muted",
                )}
              >
                {c}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {filteredTemplates.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => applyTemplate(t)}
                className="group flex flex-col gap-2 rounded-xl border border-border bg-card p-4 text-left shadow-sm transition-colors hover:border-primary/30"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex size-9 items-center justify-center rounded-xl border border-border bg-muted/40 text-primary">
                    <Icon className="size-4" />
                  </div>
                  <span className="rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                    {t.category}
                  </span>
                </div>
                <div>
                  <p className="font-medium text-foreground group-hover:text-primary">{t.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{t.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative max-w-md flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Search by name or description…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="rounded-xl border-border bg-background pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-border bg-muted/30 p-1">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              onClick={() => setStatusFilter(f.value)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                statusFilter === f.value
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-muted",
              )}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {isLoading && (
          <div className="flex items-center justify-center rounded-xl border border-dashed border-border py-16 text-muted-foreground">
            <Loader2 className="mr-2 size-5 animate-spin" />
            Loading automations…
          </div>
        )}

        {!isLoading && filtered.length === 0 && (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 py-16 text-center">
            <Workflow className="mb-3 size-10 text-muted-foreground/50" />
            <p className="font-medium text-foreground">Nothing here yet</p>
            <p className="mt-1 max-w-md text-sm text-muted-foreground">
              {search || statusFilter !== "ALL"
                ? "Try different words or filters"
                : "Start from a template above, describe what you want in plain language, or build a flow step by step."}
            </p>
            {!search && statusFilter === "ALL" && (
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <Button variant="outline" size="sm" className="rounded-xl gap-1.5" onClick={() => onNavigate("prompt")}>
                  <Sparkles className="size-3.5 text-primary" />
                  Use assistant
                </Button>
                <Button size="sm" className="rounded-xl gap-1.5" onClick={() => onNavigate("manual")}>
                  <Plus className="size-3.5" />
                  Build step by step
                </Button>
              </div>
            )}
          </div>
        )}

        {filtered.map((workflow) => (
          <WorkflowCard
            key={workflow.id}
            workflow={workflow}
            onOpen={() => onNavigate("detail", workflow.id)}
            onToggle={() => toggleMutation.mutate(workflow.id)}
            onArchive={() => {
              if (confirm(`Archive “${workflow.name}”? You can restore from support if needed.`)) {
                archiveMutation.mutate(workflow.id);
              }
            }}
          />
        ))}
      </div>
      </div>
    </div>
  );
}

