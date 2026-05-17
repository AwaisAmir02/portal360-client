"use client";

import * as React from "react";
import {
  Activity,
  AlertCircle,
  Bot,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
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
    <div className="rounded-md border border-border bg-background p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
          {label}
        </p>
        <Icon className="size-4 text-blue-600 dark:text-blue-300" />
      </div>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground">
        {value}
      </p>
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
    <div className="group grid grid-cols-[minmax(0,1fr)_auto] gap-3 rounded-md border border-border bg-background p-3 transition-colors hover:border-blue-400/60">
      <button type="button" className="min-w-0 text-left" onClick={onOpen}>
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
            <Workflow className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold text-foreground group-hover:text-blue-700 dark:group-hover:text-blue-300">
              {workflow.name}
            </span>
            {workflow.description ? (
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {workflow.description}
              </span>
            ) : null}
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 pl-12 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <Zap className="size-3 text-blue-600" />
            {triggerLabel}
          </span>
          <span className="flex items-center gap-1">
            <Activity className="size-3" />
            {workflow.runs?.length ?? 0} runs
          </span>
          {lastRun ? (
            <span className="flex items-center gap-1">
              <Clock className="size-3" />
              {new Date(lastRun.startedAt).toLocaleDateString()}
            </span>
          ) : null}
          {workflow.sourcePrompt ? (
            <span className="flex items-center gap-1">
              <Sparkles className="size-3 text-blue-600" />
              AI
            </span>
          ) : null}
        </div>
      </button>

      <div className="flex items-start gap-2">
        <span
          className={cn(
            "mt-1 shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
            cfg.color,
          )}
        >
          <span className={cn("mr-1 inline-block size-1.5 rounded-full align-middle", cfg.dot)} />
          {cfg.label}
        </span>
        <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            type="button"
            title={isActive ? "Pause" : "Turn on"}
            onClick={onToggle}
            className="flex size-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:border-blue-400 hover:text-blue-700"
          >
            {isActive ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          </button>
          <button
            type="button"
            title="Open"
            onClick={onOpen}
            className="flex size-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:border-blue-400 hover:text-blue-700"
          >
            <ChevronRight className="size-3.5" />
          </button>
          <button
            type="button"
            title="Archive"
            onClick={onArchive}
            className="flex size-8 items-center justify-center rounded-md border border-border bg-card text-muted-foreground hover:border-destructive/40 hover:text-destructive"
          >
            <Trash2 className="size-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

const STATUS_FILTERS: { label: string; value: WorkflowAutomationStatus | "ALL" }[] = [
  { label: "All", value: "ALL" },
  { label: "On", value: "ACTIVE" },
  { label: "Paused", value: "PAUSED" },
  { label: "Draft", value: "DRAFT" },
  { label: "Attention", value: "FAILED" },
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
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        w.name.toLowerCase().includes(q) ||
        w.description?.toLowerCase().includes(q);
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
    <div className="flex h-full min-h-0 flex-col overflow-y-auto bg-[#f6f7fb] dark:bg-[#0b0f14]">
      <div className="automation-container flex flex-col gap-4 py-5">
        <header className="flex flex-col gap-3 border-b border-border pb-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-blue-700 dark:text-blue-300">
              AI Automation
            </p>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight text-foreground">
              Flows
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Build and monitor client, CRM, task, email, chat, worksheet, and meeting automation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {aiStatus !== undefined ? (
              <span
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-md border px-3 text-xs font-medium",
                  aiStatus.configured
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-500/25 dark:bg-emerald-500/10 dark:text-emerald-200"
                    : "border-border bg-card text-muted-foreground",
                )}
              >
                {aiStatus.configured ? <CheckCircle2 className="size-3.5" /> : <AlertCircle className="size-3.5" />}
                {aiStatus.configured ? "AI connected" : "AI unavailable"}
              </span>
            ) : null}
            <Button variant="outline" size="sm" className="h-9 gap-1.5 rounded-md" onClick={() => onNavigate("connection-test")}>
              <Wifi className="size-3.5" />
              Service
            </Button>
            <Button variant="outline" size="sm" className="h-9 gap-1.5 rounded-md" onClick={() => onNavigate("prompt")}>
              <Sparkles className="size-3.5 text-blue-600" />
              Ask AI
            </Button>
            <Button size="sm" className="h-9 gap-1.5 rounded-md bg-blue-600 text-white hover:bg-blue-700" onClick={() => onNavigate("manual")}>
              <Plus className="size-3.5" />
              New flow
            </Button>
          </div>
        </header>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[280px_minmax(0,1fr)_340px]">
          <aside className="space-y-4">
            <section className="rounded-lg border border-border bg-card p-3 shadow-sm">
              <p className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Create
              </p>
              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={() => onNavigate("prompt")}
                  className="group flex w-full items-center gap-3 rounded-md border border-border bg-background p-3 text-left transition-colors hover:border-blue-400/60"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                    <Bot className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground">Describe with AI</span>
                    <span className="block text-xs text-muted-foreground">Prompt to action or flow</span>
                  </span>
                  <ChevronRight className="ml-auto size-4 text-muted-foreground" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("manual")}
                  className="group flex w-full items-center gap-3 rounded-md border border-border bg-background p-3 text-left transition-colors hover:border-blue-400/60"
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300">
                    <Workflow className="size-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground">Build from nodes</span>
                    <span className="block text-xs text-muted-foreground">Trigger, filters, actions</span>
                  </span>
                  <ChevronRight className="ml-auto size-4 text-muted-foreground" />
                </button>
              </div>
            </section>

            <section className="rounded-lg border border-border bg-card p-3 shadow-sm">
              <p className="px-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Health
              </p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <StatCard label="Total" value={stats?.total ?? workflows.length} icon={Workflow} />
                <StatCard label="Running" value={stats?.active ?? workflows.filter((w) => w.status === "ACTIVE").length} icon={CheckCircle2} />
                <StatCard label="Paused" value={stats?.paused ?? workflows.filter((w) => w.status === "PAUSED").length} icon={Pause} />
                <StatCard label="Drafts" value={stats?.draft ?? workflows.filter((w) => w.status === "DRAFT").length} icon={FileText} />
              </div>
              <div className="mt-2 rounded-md border border-border bg-background p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Runs 7 days</span>
                  <span className="font-semibold text-foreground">{runs7d}</span>
                </div>
                {successRate != null ? (
                  <div className="mt-1 flex items-center justify-between text-xs text-muted-foreground">
                    <span>Success rate</span>
                    <span>{successRate}%</span>
                  </div>
                ) : null}
              </div>
            </section>
          </aside>

          <main className="min-w-0 rounded-lg border border-border bg-card shadow-sm">
            <div className="border-b border-border p-3">
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-foreground">My flows</h2>
                  <p className="text-xs text-muted-foreground">
                    Click a flow to open details, runs, and controls.
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                  <div className="relative sm:w-[320px]">
                    <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      placeholder="Search flows..."
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      className="h-9 rounded-md border-border bg-background pl-9"
                    />
                  </div>
                  <div className="flex items-center gap-1 rounded-md border border-border bg-muted/30 p-1">
                    {STATUS_FILTERS.map((f) => (
                      <button
                        key={f.value}
                        type="button"
                        onClick={() => setStatusFilter(f.value)}
                        className={cn(
                          "rounded px-2.5 py-1.5 text-xs font-medium transition-colors",
                          statusFilter === f.value
                            ? "bg-blue-600 text-white shadow-sm"
                            : "text-muted-foreground hover:bg-background",
                        )}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2 p-3">
              {isLoading ? (
                <div className="flex items-center justify-center rounded-md border border-dashed border-border py-14 text-muted-foreground">
                  <Loader2 className="mr-2 size-5 animate-spin" />
                  Loading automations...
                </div>
              ) : null}

              {!isLoading && filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-md border border-dashed border-border bg-muted/20 py-14 text-center">
                  <Workflow className="mb-3 size-10 text-muted-foreground/50" />
                  <p className="font-medium text-foreground">No flows found</p>
                  <p className="mt-1 max-w-md text-sm text-muted-foreground">
                    Create a new flow with AI or the node builder.
                  </p>
                </div>
              ) : null}

              {filtered.map((workflow) => (
                <WorkflowCard
                  key={workflow.id}
                  workflow={workflow}
                  onOpen={() => onNavigate("detail", workflow.id)}
                  onToggle={() => toggleMutation.mutate(workflow.id)}
                  onArchive={() => {
                    if (confirm(`Archive "${workflow.name}"?`)) {
                      archiveMutation.mutate(workflow.id);
                    }
                  }}
                />
              ))}
            </div>
          </main>

          <aside className="rounded-lg border border-border bg-card shadow-sm">
            <div className="border-b border-border p-3">
              <h2 className="text-base font-semibold text-foreground">Templates</h2>
              <p className="text-xs text-muted-foreground">Start from common accountant workflows.</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {TEMPLATE_CATS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setTemplateCat(c)}
                    className={cn(
                      "rounded-md border px-2 py-1 text-[11px] font-medium transition-colors",
                      templateCat === c
                        ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300"
                        : "border-border bg-background text-muted-foreground hover:bg-muted",
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            </div>
            <div className="max-h-[calc(100vh-285px)] space-y-2 overflow-y-auto p-3">
              {filteredTemplates.map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => applyTemplate(t)}
                    className="group flex w-full items-start gap-3 rounded-md border border-border bg-background p-3 text-left transition-colors hover:border-blue-400/60"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300">
                      <Icon className="size-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-foreground group-hover:text-blue-700 dark:group-hover:text-blue-300">
                          {t.title}
                        </span>
                        <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                          {t.category}
                        </span>
                      </span>
                      <span className="mt-1 line-clamp-2 block text-xs text-muted-foreground">
                        {t.description}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
