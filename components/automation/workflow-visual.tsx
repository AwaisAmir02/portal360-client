"use client";

import * as React from "react";
import { motion } from "framer-motion";
import { ArrowDown, GitBranch } from "lucide-react";

import { cn } from "@/lib/utils";

/** Premium WHEN / IF / THEN semantic colors (subtle, not loud). */
export const WORKFLOW_COLORS = {
  when: {
    ring: "ring-blue-500/25 dark:ring-blue-400/20",
    border: "border-blue-500/20 dark:border-blue-400/15",
    bg: "from-blue-500/[0.07] via-card to-card dark:from-blue-500/10",
    bar: "bg-gradient-to-b from-blue-500 to-blue-600 shadow-[0_0_12px_rgba(59,130,246,0.35)]",
    badge: "bg-blue-500/12 text-blue-700 dark:text-blue-300 border-blue-500/20",
    label: "text-blue-700/90 dark:text-blue-300/90",
  },
  if: {
    ring: "ring-violet-500/25 dark:ring-violet-400/20",
    border: "border-violet-500/20 dark:border-violet-400/15",
    bg: "from-violet-500/[0.07] via-card to-card dark:from-violet-500/10",
    bar: "bg-gradient-to-b from-violet-500 to-violet-600 shadow-[0_0_12px_rgba(139,92,246,0.35)]",
    badge: "bg-violet-500/12 text-violet-800 dark:text-violet-200 border-violet-500/20",
    label: "text-violet-800/90 dark:text-violet-200/90",
  },
  then: {
    ring: "ring-emerald-500/25 dark:ring-emerald-400/20",
    border: "border-emerald-500/20 dark:border-emerald-400/15",
    bg: "from-emerald-500/[0.07] via-card to-card dark:from-emerald-500/10",
    bar: "bg-gradient-to-b from-emerald-500 to-emerald-600 shadow-[0_0_12px_rgba(16,185,129,0.35)]",
    badge: "bg-emerald-500/12 text-emerald-800 dark:text-emerald-200 border-emerald-500/20",
    label: "text-emerald-800/90 dark:text-emerald-200/90",
  },
} as const;

export type WorkflowPhase = keyof typeof WORKFLOW_COLORS;

export const CANVAS_MAX_W = "max-w-[420px]";

export function WorkflowPhaseLabel({
  phase,
  className,
}: {
  phase: WorkflowPhase;
  className?: string;
}) {
  const text =
    phase === "when" ? "When" : phase === "if" ? "If" : "Then";
  const expl =
    phase === "when"
      ? "this happens"
      : phase === "if"
        ? "this is true"
        : "do this";
  const c = WORKFLOW_COLORS[phase];
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <span
        className={cn(
          "rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.18em]",
          c.badge,
          c.label,
        )}
      >
        {text}
      </span>
      <span className="text-[11px] text-muted-foreground">{expl}</span>
    </div>
  );
}

export function WorkflowCanvasNode({
  phase,
  icon: Icon,
  title,
  description,
  badge,
  selected,
  onClick,
  onEdit,
  onDelete,
  deleteDisabled,
  children,
}: {
  phase: WorkflowPhase;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  badge?: string;
  selected?: boolean;
  onClick?: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  deleteDisabled?: boolean;
  children?: React.ReactNode;
}) {
  const c = WORKFLOW_COLORS[phase];
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2 }}
      transition={{ type: "spring", stiffness: 420, damping: 28 }}
      className={cn(
        CANVAS_MAX_W,
        "w-full overflow-hidden rounded-xl border bg-gradient-to-br shadow-lg transition-shadow",
        c.border,
        c.bg,
        selected
          ? cn("ring-2", c.ring, "shadow-[0_12px_40px_-12px_rgba(0,0,0,0.35)] dark:shadow-[0_12px_40px_-12px_rgba(0,0,0,0.45)]")
          : "hover:shadow-xl hover:ring-1 hover:ring-border/80 dark:hover:ring-white/10",
      )}
    >
      <button
        type="button"
        onClick={onClick}
        disabled={!onClick}
        className={cn(
          "flex w-full min-w-0 text-left",
          !onClick && "cursor-default",
        )}
      >
        <div className={cn("w-1 shrink-0", c.bar)} aria-hidden />
        <div className="min-w-0 flex-1 px-3 py-3">
          <WorkflowPhaseLabel phase={phase} className="mb-2" />
          <div className="flex gap-2.5">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/50 dark:border-white/10 dark:bg-black/25">
              <Icon className="size-4 text-foreground/90" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="text-sm font-semibold leading-snug text-foreground">{title}</p>
                {badge ? (
                  <span className="shrink-0 rounded-full border border-border/60 bg-muted/50 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
                    {badge}
                  </span>
                ) : null}
              </div>
              {description ? (
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                  {description}
                </p>
              ) : null}
            </div>
          </div>
          {children}
        </div>
      </button>
      {(onEdit || onDelete) && (
        <div className="flex justify-end gap-1 border-t border-border/40 bg-muted/20 px-2 py-1.5 dark:bg-black/20">
          {onEdit ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit();
              }}
              className="rounded-md px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary/10"
            >
              Edit
            </button>
          ) : null}
          {onDelete ? (
            <button
              type="button"
              disabled={deleteDisabled}
              onClick={(e) => {
                e.stopPropagation();
                onDelete();
              }}
              className="rounded-md px-2 py-1 text-[11px] font-medium text-destructive/90 hover:bg-destructive/10 disabled:pointer-events-none disabled:opacity-40"
            >
              Remove
            </button>
          ) : null}
        </div>
      )}
    </motion.div>
  );
}

export function WorkflowEdge({
  animated,
  className,
}: {
  /** Pulse animation on the connector line */
  animated?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex h-8 w-full flex-col items-center justify-center",
        className,
      )}
      aria-hidden
    >
      <motion.div
        className="relative flex h-full w-px flex-col items-center"
        initial={false}
      >
        <span
          className={cn(
            "h-full w-px rounded-full bg-gradient-to-b from-transparent via-border to-border dark:via-white/15",
            animated && "animate-pulse",
          )}
        />
        <motion.span
          className="absolute top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-md backdrop-blur-sm dark:border-white/10 dark:bg-[#0b0f14]/95"
          animate={animated ? { scale: [1, 1.05, 1] } : undefined}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        >
          <ArrowDown className="size-3.5 opacity-80" />
        </motion.span>
      </motion.div>
    </div>
  );
}

/** Empty canvas hint — accountant-friendly copy */
/** Read-only compact flow for AI / draft previews (prompt builder). */
export function WorkflowFlowPreview({
  title,
  description,
  triggerLabel,
  conditionLabels,
  actionLabels,
  className,
}: {
  title?: string | null;
  description?: string | null;
  triggerLabel: string;
  conditionLabels: string[];
  actionLabels: string[];
  className?: string;
}) {
  const heading = title?.trim() ?? "";
  return (
    <div className={cn("space-y-1", className)}>
      {(heading || description) && (
        <div className="mb-4 space-y-1">
          {heading ? <p className="text-sm font-semibold text-foreground">{heading}</p> : null}
          {description ? (
            <p className="text-xs leading-relaxed text-muted-foreground">{description}</p>
          ) : null}
        </div>
      )}
      <div className={cn("mx-auto flex flex-col items-center gap-0")}>
        <div className={cn(CANVAS_MAX_W, "mb-1")}>
          <WorkflowPhaseLabel phase="when" />
        </div>
        <div
          className={cn(
            CANVAS_MAX_W,
            "rounded-xl border border-blue-500/25 bg-gradient-to-br from-blue-500/[0.08] to-card px-3 py-3 shadow-md dark:from-blue-500/12",
          )}
        >
          <p className="text-[10px] font-semibold uppercase tracking-wide text-blue-600 dark:text-blue-300">
            When
          </p>
          <p className="mt-1 text-sm font-medium leading-snug text-foreground">{triggerLabel}</p>
        </div>

        <WorkflowEdge />

        <div className={cn(CANVAS_MAX_W, "mb-1 mt-2")}>
          <WorkflowPhaseLabel phase="if" />
        </div>
        {conditionLabels.length === 0 ? (
          <p
            className={cn(
              CANVAS_MAX_W,
              "rounded-lg border border-dashed border-violet-500/25 bg-violet-500/[0.04] px-3 py-2 text-center text-[11px] text-muted-foreground",
            )}
          >
            No filters — runs whenever the trigger fires.
          </p>
        ) : (
          conditionLabels.map((label, i) => (
            <React.Fragment key={`${label}-${i}`}>
              <div
                className={cn(
                  CANVAS_MAX_W,
                  "rounded-xl border border-violet-500/25 bg-gradient-to-br from-violet-500/[0.08] to-card px-3 py-3 shadow-md dark:from-violet-500/12",
                )}
              >
                <p className="text-[10px] font-semibold uppercase tracking-wide text-violet-700 dark:text-violet-200">
                  If
                </p>
                <p className="mt-1 text-sm leading-snug text-foreground">{label}</p>
              </div>
              {i < conditionLabels.length - 1 ? <WorkflowEdge /> : null}
            </React.Fragment>
          ))
        )}

        <WorkflowEdge />

        <div className={cn(CANVAS_MAX_W, "mb-1 mt-2")}>
          <WorkflowPhaseLabel phase="then" />
        </div>
        {actionLabels.map((label, i) => (
          <React.Fragment key={`${label}-${i}`}>
            <div
              className={cn(
                CANVAS_MAX_W,
                "rounded-xl border border-emerald-500/25 bg-gradient-to-br from-emerald-500/[0.08] to-card px-3 py-3 shadow-md dark:from-emerald-500/12",
              )}
            >
              <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:text-emerald-200">
                Then · Step {i + 1}
              </p>
              <p className="mt-1 text-sm leading-snug text-foreground">{label}</p>
            </div>
            {i < actionLabels.length - 1 ? <WorkflowEdge /> : null}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}

export function WorkflowEmptyIllustration({
  phase,
}: {
  phase: WorkflowPhase;
}) {
  const Icon = phase === "if" ? GitBranch : ArrowDown;
  return (
    <div
      className={cn(
        CANVAS_MAX_W,
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-border/70 bg-muted/15 px-4 py-8 text-center dark:bg-white/[0.02]",
      )}
    >
      <div className="mb-2 flex size-11 items-center justify-center rounded-full border border-border/60 bg-muted/30">
        <Icon className="size-5 text-muted-foreground" />
      </div>
      <p className="text-xs font-medium text-foreground">
        {phase === "when" && "Start by choosing what kicks off this automation."}
        {phase === "if" && "Optional: only run when these checks pass."}
        {phase === "then" && "Add what should happen — tasks, notes, emails, etc."}
      </p>
      <p className="mt-1 max-w-[280px] text-[11px] leading-relaxed text-muted-foreground">
        {phase === "when" && "Example: a new email arrives, or a task status changes."}
        {phase === "if" && "Example: email contains “invoice”, or task is high priority."}
        {phase === "then" && "Steps run in order from top to bottom."}
      </p>
    </div>
  );
}
