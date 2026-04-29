"use client";

import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Sparkles,
  Wifi,
  WifiOff,
  Zap,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
} from "@/components/ui/card";
import {
  useCreateWorkflowMutation,
  useGenerateWorkflowDraftMutation,
  useRunWorkflowPromptMutation,
  type ActionStepResult,
  type AutomationCondition,
  type AutomationDraftSource,
  type CreateWorkflowPayload,
  type MultiActionPlan,
  type WorkflowAutomation,
} from "@/hooks/use-workflow-automation";
import { useAiAssistantStatusQuery } from "@/hooks/use-ai-assistant";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { TRIGGER_LABEL, STATUS_CONFIG } from "./automation-constants";
import { WorkflowFlowPreview } from "./workflow-visual";

const EXAMPLE_PROMPTS = [
  "When a client emails about payment or an invoice, create a high-priority task for finance and add a short CRM note.",
  "Every Friday, remind me to follow up with clients whose tax documents are still outstanding.",
  "When a worksheet is marked completed, send it for manager approval, then notify the client after approval.",
  "When a file is uploaded for a client, notify their accountant and add a timeline entry.",
  "Set a meeting with John Smith next Monday at 3pm and add a CRM note with the agenda.",
];

type Mode = "input" | "preview" | "ai-preview" | "success";

function labelForPlanSource(src: string | undefined): string | null {
  switch (src) {
    case "ai": return "AI Assistant";
    case "heuristic": return "Built-in rules";
    case "ai-heuristic-merge": return "AI Assistant + sheet hints";
    case "heuristic-over-ai": return "Built-in rules (calendar)";
    case "heuristic-chat-over-ai": return "Team chat (built-in over AI task)";
    default: return null;
  }
}

function labelForPreviewDraftSource(src: AutomationDraftSource | undefined): string | null {
  if (src === "ai") return "AI Assistant";
  if (src === "heuristic") return "Built-in rules";
  return null;
}

function StepResultsList({ steps }: { steps: ActionStepResult[] }) {
  return (
    <ul className="space-y-2">
      {steps.map((step, i) => (
        <li key={i} className="flex items-start gap-3 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-sm">
          <span
            className={cn(
              "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold",
              step.error ? "bg-destructive/15 text-destructive" : step.skipped ? "bg-amber-500/15 text-amber-700 dark:text-amber-300" : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
            )}
          >
            {step.error ? "!" : step.skipped ? "–" : "✓"}
          </span>
          <div className="min-w-0 flex-1">
            <p className="font-medium text-foreground">{step.label}</p>
            {step.error && <p className="mt-0.5 text-xs text-destructive">{step.error}</p>}
            {step.skipped && step.skipReason && <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-300">{step.skipReason}</p>}
          </div>
        </li>
      ))}
    </ul>
  );
}

type PromptAutomationBuilderProps = {
  onBack: () => void;
  onCreated: (workflow: WorkflowAutomation) => void;
  /** Passed through on “Run once” so create_task targets the current sheet when embedded. */
  defaultWorksheetName?: string;
};

type BuildIntent = "run_once" | "create_automation";

export function PromptAutomationBuilder({
  onBack,
  onCreated,
  defaultWorksheetName,
}: PromptAutomationBuilderProps) {
  const [mode, setMode] = React.useState<Mode>("input");
  const [prompt, setPrompt] = React.useState("");
  const [buildIntent, setBuildIntent] = React.useState<BuildIntent>("create_automation");
  const [reviewName, setReviewName] = React.useState("");
  const { data: aiStatus } = useAiAssistantStatusQuery();
  const [placeholderIdx, setPlaceholderIdx] = React.useState(0);

  // Traditional draft (from parse-prompt)
  const [draft, setDraft] = React.useState<CreateWorkflowPayload | null>(null);
  const [draftConditions, setDraftConditions] = React.useState<AutomationCondition[] | undefined>();
  const [previewLabel, setPreviewLabel] = React.useState<string | null>(null);

  // AI multi-action plan (from manual-run → saved_automation)
  const [aiPlan, setAiPlan] = React.useState<MultiActionPlan | null>(null);

  // Run-now result
  const [runSteps, setRunSteps] = React.useState<ActionStepResult[] | null>(null);
  const [runLabel, setRunLabel] = React.useState<string | null>(null);
  const [runMessage, setRunMessage] = React.useState<string | null>(null);

  const [savedWorkflow, setSavedWorkflow] = React.useState<WorkflowAutomation | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const pre = sessionStorage.getItem("automation-draft-prompt");
    if (pre) {
      setPrompt(pre);
      sessionStorage.removeItem("automation-draft-prompt");
    }
  }, []);

  React.useEffect(() => {
    if (prompt.trim()) return;
    const t = window.setInterval(() => {
      setPlaceholderIdx((i) => (i + 1) % EXAMPLE_PROMPTS.length);
    }, 4200);
    return () => window.clearInterval(t);
  }, [prompt]);

  React.useEffect(() => {
    if (mode === "ai-preview" && aiPlan) setReviewName(aiPlan.title);
  }, [mode, aiPlan]);

  React.useEffect(() => {
    if (mode === "preview" && draft?.name) setReviewName(draft.name);
  }, [mode, draft]);

  const generateMutation = useGenerateWorkflowDraftMutation();
  const createMutation = useCreateWorkflowMutation();
  const promptRunMutation = useRunWorkflowPromptMutation();

  const isGenerating = generateMutation.isPending;
  const isSaving = createMutation.isPending;

  function resetRun() {
    setRunSteps(null);
    setRunLabel(null);
    setRunMessage(null);
  }

  async function handleGenerate() {
    if (!prompt.trim()) return;
    setError(null);
    resetRun();
    try {
      const result = await generateMutation.mutateAsync({ prompt: prompt.trim(), saveDraft: false });
      if (result.draft) {
        setDraft(result.draft);
        setDraftConditions(result.conditions);
        setPreviewLabel(labelForPreviewDraftSource(result.draftSource));
        setMode("preview");
      } else if (result.workflow) {
        setSavedWorkflow(result.workflow);
        setMode("success");
      }
    } catch (err) {
      setError(apiErrorMessage(err) ?? "Could not build a preview. Try rephrasing your request.");
    }
  }

  async function handleRunOnce() {
    if (!prompt.trim()) return;
    setError(null);
    resetRun();
    try {
      const res = await promptRunMutation.mutateAsync({
        prompt: prompt.trim(),
        ...(defaultWorksheetName?.trim()
          ? { worksheetName: defaultWorksheetName.trim() }
          : {}),
      });

      // Backend detected trigger-based automation — preview + optional test-run steps
      if (res.requiresSaving && res.draft) {
        setDraft(res.draft ?? null);
        setDraftConditions(res.plan?.conditions);
        setPreviewLabel("AI Assistant");
        if (res.steps?.length) {
          setRunSteps(res.steps);
          setRunMessage(res.message ?? (res.testRunSimulated ? "Test run finished." : null));
        } else if (res.message) {
          setRunMessage(res.message);
        }
        setMode("preview");
        return;
      }

      // AI multi-plan (saved_automation, no draft) — use AI plan directly
      if (res.requiresSaving && res.plan) {
        setAiPlan(res.plan);
        if (res.steps?.length) {
          setRunSteps(res.steps);
          setRunMessage(res.message ?? null);
        } else if (res.message) {
          setRunMessage(res.message);
        }
        setMode("ai-preview");
        return;
      }

      // One-time action: show step results
      if (res.steps?.length) {
        setRunSteps(res.steps ?? null);
        setRunLabel(labelForPlanSource(res.planSource) ?? null);
        const anyOk = res.steps.some((s) => !s.error && !s.skipped);
        if (res.allFailed) {
          setError("Every action failed. Check the steps below (CRM client, email, or permissions).");
        } else if (!anyOk) {
          setError(
            "No actions completed. To post in Portal 360’s team chat, say what to send (e.g. “Post in chat: tax deadline reminder”). For email to an inbox, include an address. For a CRM note on a client, name the client.",
          );
        } else if (res.partialSuccess) {
          setRunMessage(
            "Some steps completed; others were skipped or failed. Review the list below — adjust names, recipients, or permissions and try again.",
          );
        }
        return;
      }

      // Legacy single-action result
      const legacy = res.result;
      if (legacy) {
        const msg = friendlyLegacySummary(legacy);
        setRunMessage(msg ?? null);
        setRunLabel(labelForPlanSource(res.planSource) ?? null);
        return;
      }

      if (res.message) {
        setRunMessage(res.message ?? null);
      }
    } catch (err) {
      setError(apiErrorMessage(err) ?? "Something went wrong. Please try again.");
    }
  }

  async function handleSave(status: "DRAFT" | "ACTIVE") {
    if (!draft && !aiPlan) return;
    setError(null);
    try {
      const triggerConfigFromConditions =
        draftConditions?.length
          ? {
              conditions: draftConditions.map((c) => ({
                type: c.type,
                label: c.label,
                config: c.config,
              })),
            }
          : undefined;
      const payload: CreateWorkflowPayload = draft
        ? {
            ...draft,
            name: reviewName.trim() || draft.name,
            sourcePrompt: prompt.trim(),
            status,
            ...(triggerConfigFromConditions
              ? { triggerConfig: triggerConfigFromConditions }
              : {}),
          }
        : buildDraftFromPlan(
            { ...aiPlan!, title: reviewName.trim() || aiPlan!.title },
            status,
            prompt.trim(),
          );
      const workflow = await createMutation.mutateAsync(payload);
      setSavedWorkflow(workflow);
      setMode("success");
    } catch (err) {
      setError(apiErrorMessage(err) ?? "Failed to save automation");
    }
  }

  if (mode === "success" && savedWorkflow) {
    const statusCfg = STATUS_CONFIG[savedWorkflow.status] ?? STATUS_CONFIG.DRAFT;
    const isActivated = savedWorkflow.status === "ACTIVE";
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="automation-container flex flex-1 flex-col items-center justify-center py-16">
          <Card className="w-full max-w-md border-border/80 shadow-md">
            <CardContent className="flex flex-col items-center gap-5 pt-8 pb-6 text-center">
              <div className="flex size-12 items-center justify-center rounded-full border border-border bg-muted/40 text-primary">
                <CheckCircle2 className="size-6" />
              </div>
              <div className="space-y-2">
                <h2 className="text-lg font-semibold tracking-tight text-foreground">Saved</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  <span className="font-medium text-foreground">{savedWorkflow.name}</span>
                  {isActivated ? (
                    <> is on and will run when its trigger fires.</>
                  ) : (
                    <>
                      {" "}is saved as{" "}
                      <span className={cn("inline-flex rounded-md border px-2 py-0.5 text-xs font-medium", statusCfg.color)}>
                        {statusCfg.label}
                      </span>.
                    </>
                  )}
                </p>
              </div>
              <div className="flex w-full flex-col gap-2 sm:flex-row sm:justify-center">
                <Button
                  variant="outline"
                  className="sm:min-w-[7rem]"
                  onClick={() => { setMode("input"); setPrompt(""); setDraft(null); setAiPlan(null); setSavedWorkflow(null); resetRun(); }}
                >
                  New request
                </Button>
                <Button className="gap-2 sm:min-w-[10rem]" onClick={() => onCreated(savedWorkflow)}>
                  Open automation <ArrowRight className="size-4" />
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // AI-plan preview (from manual-run → requiresSaving with plan but no draft)
  if (mode === "ai-preview" && aiPlan) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <header className="shrink-0 border-b border-border/80 bg-background/95 py-3 backdrop-blur-md">
          <div className="automation-container flex flex-wrap items-center gap-3 !py-0">
            <Button variant="ghost" size="sm" className="-ml-1 gap-1.5 text-muted-foreground" onClick={() => { setMode("input"); resetRun(); }}>
              <ArrowLeft className="size-4" /> Back
            </Button>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold text-foreground">Review automation</h2>
              <p className="text-xs text-muted-foreground">AI Assistant built this from your request.</p>
            </div>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="automation-container py-8">
            <div className="automation-prompt-column mx-auto w-full max-w-lg space-y-6">
              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Automation name
                </label>
                <input
                  value={reviewName}
                  onChange={(e) => setReviewName(e.target.value)}
                  className="w-full rounded-xl border border-border/80 bg-background px-4 py-2.5 text-sm font-medium text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:bg-[#0b0f14]/90"
                  placeholder="Name this automation"
                />
              </div>
              <WorkflowFlowPreview
                description={aiPlan.description}
                triggerLabel={aiPlan.trigger?.label ?? "Manual trigger"}
                conditionLabels={(aiPlan.conditions ?? []).map((c) => c.label)}
                actionLabels={aiPlan.actions.map((a) => a.label)}
              />
              {runMessage && (
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground"
                >
                  {runMessage}
                </motion.p>
              )}
              {runSteps && runSteps.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-3 rounded-xl border border-border/80 bg-muted/20 px-4 py-4"
                >
                  <p className="text-sm font-medium text-foreground">Test run results</p>
                  <StepResultsList steps={runSteps} />
                </motion.div>
              )}
              {error && <ErrorAlert message={error} />}
              <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => handleSave("DRAFT")} disabled={isSaving}>
                  {isSaving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null} Save draft
                </Button>
                <Button className="gap-2" onClick={() => handleSave("ACTIVE")} disabled={isSaving}>
                  {isSaving ? <Loader2 className="size-4 animate-spin" /> : <Zap className="size-4" />} Turn on
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Traditional draft preview (from parse-prompt)
  if (mode === "preview" && draft) {
    const actionNodes = draft.nodes.filter((n) => n.type === "action");
    const triggerNode = draft.nodes.find((n) => n.type === "trigger");
    const triggerLabel = triggerNode?.label ?? TRIGGER_LABEL[draft.triggerType] ?? draft.triggerType;

    return (
      <div className="flex h-full min-h-0 flex-col">
        <header className="shrink-0 border-b border-border/80 bg-background/95 py-3 backdrop-blur-md">
          <div className="automation-container flex flex-wrap items-center gap-3 !py-0">
            <Button variant="ghost" size="sm" className="-ml-1 gap-1.5 text-muted-foreground" onClick={() => { setPreviewLabel(null); setMode("input"); resetRun(); }}>
              <ArrowLeft className="size-4" /> Back
            </Button>
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-semibold text-foreground">Review automation</h2>
              <p className="text-xs text-muted-foreground">Confirm the flow below, then save or turn on.</p>
            </div>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <div className="automation-container py-8">
            <div className="automation-prompt-column mx-auto w-full max-w-lg space-y-6">
              <div>
                <label className="mb-1.5 block text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                  Automation name
                </label>
                <input
                  value={reviewName}
                  onChange={(e) => setReviewName(e.target.value)}
                  className="w-full rounded-xl border border-border/80 bg-background px-4 py-2.5 text-sm font-medium text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 dark:bg-[#0b0f14]/90"
                  placeholder="Name this automation"
                />
              </div>
              <WorkflowFlowPreview
                description={draft.description}
                triggerLabel={triggerLabel}
                conditionLabels={(draftConditions ?? []).map((c) => c.label)}
                actionLabels={actionNodes.map((n) => n.label)}
              />
              {previewLabel ? (
                <p className="text-center text-[11px] text-muted-foreground">
                  Preview built using <span className="font-medium text-foreground/80">{previewLabel}</span>.
                </p>
              ) : null}
              {runMessage && (
                <motion.p
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3 text-sm text-foreground"
                >
                  {runMessage}
                </motion.p>
              )}
              {runSteps && runSteps.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-3 rounded-xl border border-border/80 bg-muted/20 px-4 py-4"
                >
                  <p className="text-sm font-medium text-foreground">Test run results</p>
                  <StepResultsList steps={runSteps} />
                </motion.div>
              )}
              {error && <ErrorAlert message={error} />}
              <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
                <Button variant="outline" onClick={() => handleSave("DRAFT")} disabled={isSaving}>
                  {isSaving ? <Loader2 className="mr-2 size-4 animate-spin" /> : null} Save draft
                </Button>
                <Button className="gap-2" onClick={() => handleSave("ACTIVE")} disabled={isSaving}>
                  {isSaving ? <Loader2 className="size-4 animate-spin" /> : <Zap className="size-4" />} Turn on
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="shrink-0 border-b border-border/80 bg-background/95 py-3 backdrop-blur-md">
        <div className="automation-container flex items-center !py-0">
          <Button variant="ghost" size="sm" className="-ml-1 gap-1.5 text-muted-foreground" onClick={onBack}>
            <ArrowLeft className="size-4" /> Back
          </Button>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        <div className="automation-container py-10 md:py-14">
          <div className="mx-auto w-full max-w-3xl space-y-10 px-2">
            <motion.div
              className="text-center"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-primary/25 bg-gradient-to-r from-primary/[0.12] via-transparent to-violet-500/15 px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-foreground/90 shadow-sm backdrop-blur-sm">
                <Sparkles className="size-3.5 text-primary" aria-hidden />
                AI command center
              </div>
              <h1 className="bg-gradient-to-br from-foreground via-foreground to-muted-foreground bg-clip-text font-sans text-2xl font-semibold tracking-tight text-transparent md:text-[1.95rem] md:leading-snug">
                Describe automations for Portal 360 in your own words
              </h1>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Connect tasks, CRM, email, and chat in one place. Say what should happen and when — Portal 360 drafts a
                workflow you can refine, save, or run once.
              </p>
              <div className="mx-auto mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
                {aiStatus?.configured ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 font-medium text-emerald-800 dark:text-emerald-200">
                    <Wifi className="size-3.5" aria-hidden />
                    AI Assistant connected
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-3 py-1 font-medium text-amber-900 dark:text-amber-100">
                    <WifiOff className="size-3.5" aria-hidden />
                    AI unavailable — built-in rules only
                  </span>
                )}
              </div>
            </motion.div>

            {/* Mode toggle */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mx-auto flex max-w-md rounded-full border border-border/70 bg-muted/30 p-1 dark:border-white/[0.08] dark:bg-black/30"
              role="tablist"
              aria-label="Automation mode"
            >
              <button
                type="button"
                role="tab"
                aria-selected={buildIntent === "run_once"}
                onClick={() => setBuildIntent("run_once")}
                className={cn(
                  "flex-1 rounded-full px-4 py-2 text-sm font-medium transition-all",
                  buildIntent === "run_once"
                    ? "bg-background text-foreground shadow-md dark:bg-[#141c28]"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Run once
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={buildIntent === "create_automation"}
                onClick={() => setBuildIntent("create_automation")}
                className={cn(
                  "flex-1 rounded-full px-4 py-2 text-sm font-medium transition-all",
                  buildIntent === "create_automation"
                    ? "bg-background text-foreground shadow-md dark:bg-[#141c28]"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                Create automation
              </button>
            </motion.div>

            {/* Hero prompt */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.06 }}
              className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-500/45 via-violet-500/35 to-emerald-500/30 p-[1px] shadow-[0_24px_80px_-24px_rgba(59,130,246,0.35)]"
            >
              <Card className="relative rounded-[15px] border-0 bg-card shadow-none dark:bg-[#0b0f14]/98">
                <CardContent className="relative p-0">
                  <label htmlFor="automation-prompt" className="sr-only">What to automate</label>
                  <textarea
                    id="automation-prompt"
                    rows={5}
                    className={cn(
                      "min-h-[11rem] w-full resize-y border-0 bg-transparent px-5 py-5 text-[15px] leading-relaxed text-foreground",
                      "outline-none focus-visible:ring-0",
                    )}
                    placeholder=""
                    value={prompt}
                    onChange={(e) => { setPrompt(e.target.value); resetRun(); }}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" || !(e.metaKey || e.ctrlKey)) return;
                      e.preventDefault();
                      if (buildIntent === "create_automation") void handleGenerate();
                      else void handleRunOnce();
                    }}
                  />
                  {!prompt.trim() && (
                    <div className="pointer-events-none absolute left-5 top-5 max-w-[calc(100%-2.5rem)] text-[15px] leading-relaxed text-muted-foreground/75">
                      <AnimatePresence mode="wait">
                        <motion.span
                          key={placeholderIdx}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -6 }}
                          transition={{ duration: 0.25 }}
                          className="block"
                        >
                          {EXAMPLE_PROMPTS[placeholderIdx]}
                        </motion.span>
                      </AnimatePresence>
                    </div>
                  )}
                </CardContent>
                <CardFooter className="flex flex-col gap-3 border-t border-border bg-muted/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.06] dark:bg-black/20">
                  <p className="text-[11px] text-muted-foreground">
                    <kbd className="rounded border border-border px-1 py-0.5 font-mono text-[10px]">⌘</kbd>
                    {" + "}
                    <kbd className="rounded border border-border px-1 py-0.5 font-mono text-[10px]">Enter</kbd>
                    {" · Primary action"}
                  </p>
                  <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:justify-end">
                    {buildIntent === "create_automation" ? (
                      <>
                        <Button
                          variant="outline"
                          className="gap-2 dark:border-white/10"
                          disabled={!prompt.trim() || promptRunMutation.isPending}
                          onClick={() => void handleRunOnce()}
                        >
                          {promptRunMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Zap className="size-4 text-amber-500" />}
                          Run now
                        </Button>
                        <Button
                          className="gap-2 bg-gradient-to-r from-blue-600 via-violet-600 to-emerald-600 text-white shadow-lg hover:opacity-[0.97]"
                          disabled={!prompt.trim() || isGenerating}
                          onClick={() => void handleGenerate()}
                        >
                          {isGenerating ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                          {isGenerating ? "Generating…" : "Generate automation"}
                        </Button>
                      </>
                    ) : (
                      <>
                        <Button
                          variant="outline"
                          className="gap-2 dark:border-white/10"
                          disabled={!prompt.trim() || isGenerating}
                          onClick={() => void handleGenerate()}
                        >
                          {isGenerating ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
                          Generate draft
                        </Button>
                        <Button
                          className="gap-2 bg-gradient-to-r from-amber-500 to-orange-600 text-white shadow-lg hover:opacity-[0.97]"
                          disabled={!prompt.trim() || promptRunMutation.isPending}
                          onClick={() => void handleRunOnce()}
                        >
                          {promptRunMutation.isPending ? <Loader2 className="size-4 animate-spin" /> : <Zap className="size-4" />}
                          Run now
                        </Button>
                      </>
                    )}
                  </div>
                </CardFooter>
              </Card>
            </motion.div>

            {error ? <ErrorAlert message={error} /> : null}

            {runSteps && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded-xl border border-border/80 bg-muted/15 px-4 py-4 dark:bg-white/[0.03]"
              >
                <p className="text-sm font-medium text-foreground">Steps completed</p>
                <StepResultsList steps={runSteps} />
                {runLabel ? (
                  <p className="mt-2 border-t border-border/60 pt-2 text-xs text-muted-foreground">
                    Source: <span className="font-medium text-foreground">{runLabel}</span>
                  </p>
                ) : null}
              </motion.div>
            )}

            {runMessage && !runSteps ? (
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-950 dark:text-emerald-100">
                <p>{runMessage}</p>
                {runLabel ? (
                  <p className="mt-2 border-t border-emerald-500/20 pt-2 text-xs opacity-90">
                    Source: <span className="font-medium">{runLabel}</span>
                  </p>
                ) : null}
              </div>
            ) : null}

            <section className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-border to-transparent" />
                <span className="shrink-0 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Try an example</span>
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-border to-transparent" />
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {EXAMPLE_PROMPTS.map((example, i) => (
                  <motion.button
                    key={example}
                    type="button"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.04 }}
                    whileHover={{ y: -3, transition: { duration: 0.2 } }}
                    onClick={() => { setPrompt(example); resetRun(); }}
                    className={cn(
                      "flex flex-col rounded-xl border border-border/70 bg-gradient-to-br from-card to-muted/30 p-4 text-left shadow-sm",
                      "hover:border-primary/35 hover:shadow-md dark:border-white/[0.06] dark:from-[#121826]/90 dark:to-[#0b0f14]/95",
                    )}
                  >
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-primary">Example</span>
                    <span className="mt-2 line-clamp-3 text-sm leading-snug text-foreground">{example}</span>
                  </motion.button>
                ))}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}

function ErrorAlert({ message }: { message: string }) {
  return (
    <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
      {message}
    </div>
  );
}

function buildDraftFromPlan(plan: MultiActionPlan, status: "DRAFT" | "ACTIVE", sourcePrompt?: string): CreateWorkflowPayload {
  const triggerTypeMap: Record<string, string> = {
    EMAIL_RECEIVED: "EMAIL_RECEIVED",
    TASK_CREATED: "TASK_CREATED",
    TASK_OVERDUE: "TASK_OVERDUE",
    TASK_STATUS_CHANGED: "TASK_STATUS_CHANGED",
    CLIENT_ADDED: "CLIENT_ADDED",
    CLIENT_STATUS_CHANGED: "CLIENT_STATUS_CHANGED",
    SCHEDULED: "SCHEDULED",
    NOTE_ADDED: "NOTE_ADDED",
    CRM_ACTIVITY: "CRM_ACTIVITY",
    MESSAGE_RECEIVED: "MESSAGE_RECEIVED",
    FOLLOWUP_CREATED: "FOLLOWUP_CREATED",
    REMINDER_TRIGGERED: "REMINDER_TRIGGERED",
    MANUAL: "MANUAL",
  };
  const triggerType = (plan.trigger?.type && triggerTypeMap[plan.trigger.type.toUpperCase()])
    ? plan.trigger.type.toUpperCase() as import("@/hooks/use-workflow-automation").WorkflowTriggerType
    : "MANUAL" as import("@/hooks/use-workflow-automation").WorkflowTriggerType;

  const nodes: import("@/hooks/use-workflow-automation").WorkflowNode[] = [
    { id: "trigger-1", type: "trigger", label: plan.trigger?.label ?? "Manual Trigger", order: 0 },
    ...plan.actions.map((a, i) => ({
      id: `action-${i + 1}`,
      type: "action" as const,
      label: a.label,
      actionKey: a.type,
      config: a.config,
      order: i + 1,
    })),
  ];

  const edges = nodes.slice(1).map((n, i) => ({
    id: `edge-${i + 1}`,
    source: i === 0 ? "trigger-1" : (nodes[i]?.id ?? "trigger-1"),
    target: n.id,
  }));

  const triggerConfig =
    plan.conditions?.length
      ? {
          conditions: plan.conditions.map((c) => ({
            type: c.type,
            label: c.label,
            config: c.config,
          })),
        }
      : undefined;

  return {
    name: plan.title,
    description: plan.description,
    status,
    triggerType,
    nodes,
    edges,
    ...(sourcePrompt ? { sourcePrompt } : {}),
    ...(triggerConfig ? { triggerConfig } : {}),
  };
}

function friendlyLegacySummary(result: unknown): string {
  const r = result as Record<string, unknown>;
  if (r?.kind === "task_batch") {
    const count = typeof r.count === "number" ? r.count : 0;
    const ws = typeof (r.items as Array<{ worksheetName?: string }>)?.[0]?.worksheetName === "string"
      ? (r.items as Array<{ worksheetName?: string }>)[0]?.worksheetName
      : null;
    return ws ? `${count} tasks were added to "${ws}".` : `${count} tasks were created.`;
  }
  if (r?.kind === "task") {
    const ws = typeof r.worksheetName === "string" ? r.worksheetName : null;
    const crm = r.crmTimelineNote as Record<string, unknown> | undefined;
    let msg = ws ? `One task was added to "${ws}".` : "Your task was created.";
    if (crm?.skipped === true) msg += ` ${typeof crm.reason === "string" ? crm.reason : "CRM note was not added."}`;
    else if (crm?.created === true && typeof crm.entityName === "string") msg += ` A CRM note was added for "${crm.entityName}".`;
    return msg;
  }
  if (r?.kind === "meeting") {
    const title = typeof r.meetingTitle === "string" ? r.meetingTitle : "Meeting";
    const when = typeof r.dateTime === "string" ? new Date(r.dateTime).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : null;
    return when ? `"${title}" is on your calendar for ${when}.` : `"${title}" was scheduled.`;
  }
  if (r?.kind === "entity") return "Client record was created or matched.";
  if (r?.kind === "worksheet") return "Worksheet was created or matched.";
  if (r?.kind === "chat_message" || r?.kind === "email") return "Message or email step completed.";
  return "Done.";
}
