"use client";

/**
 * Floating chat widget (Intercom-style), not a side drawer — kept filename for import stability.
 */

import * as React from "react";
import { Minus, ShieldCheck, Sparkles, X } from "lucide-react";

import { cn } from "@/lib/utils";
import type { AiAssistantPageContext } from "@/hooks/use-ai-assistant";
import { AiAssistantChat } from "./AiAssistantChat";

type Props = {
  open: boolean;
  minimized: boolean;
  onClose: () => void;
  onMinimize: () => void;
  context: AiAssistantPageContext;
};

export function AiAssistantDrawer({
  open,
  minimized,
  onClose,
  onMinimize,
  context,
}: Props) {
  const inputId = React.useId();

  if (!open) return null;

  const workspaceLabel = context.pageTitle?.trim() || "Workspace";

  return (
    <div
      className={cn(
        "pointer-events-auto mb-1 flex max-h-[calc(100vh-7rem)] w-[min(100vw-1.25rem,23rem)] flex-col overflow-hidden rounded-[1.35rem] border border-border/50 bg-background/90 shadow-[0_32px_96px_-24px_rgba(15,23,42,0.38)] backdrop-blur-2xl dark:border-white/[0.09] dark:bg-zinc-950/92 dark:shadow-[0_28px_90px_-28px_rgba(0,0,0,0.65)] sm:w-[26rem]",
        "motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-[0.97] motion-safe:slide-in-from-bottom-3 motion-safe:duration-300 motion-safe:ease-out",
        minimized ? "max-h-[3.25rem]" : "max-h-[min(88vh,40rem)] min-h-[19rem]",
      )}
      role="dialog"
      aria-modal="false"
      aria-label="Portal assistant"
    >
      <header
        className={cn(
          "relative shrink-0 overflow-hidden border-b border-border/40 px-3.5 py-3 dark:border-white/[0.07]",
          "bg-gradient-to-br from-violet-500/[0.14] via-fuchsia-500/[0.06] to-transparent",
          "dark:from-violet-500/20 dark:via-fuchsia-500/10 dark:to-transparent",
        )}
      >
        <div
          className="pointer-events-none absolute -right-10 -top-14 size-36 rounded-full bg-violet-400/15 blur-3xl dark:bg-violet-500/20"
          aria-hidden
        />
        <div className="relative flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 gap-3">
            <div className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shadow-lg shadow-violet-500/25 ring-2 ring-white/15 dark:ring-white/10">
              <Sparkles className="size-5" strokeWidth={2} />
            </div>
            <div className="min-w-0 pt-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <p className="truncate text-[15px] font-semibold tracking-tight text-foreground">
                  Portal assistant
                </p>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/[0.08] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 dark:border-emerald-400/30 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <span className="relative flex size-1.5">
                    <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-40" />
                    <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
                  </span>
                  Live
                </span>
              </div>
              <p className="mt-1 flex items-start gap-1.5 text-[11px] leading-snug text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-violet-500/80" aria-hidden />
                <span>
                  <span className="font-medium text-foreground/90">{workspaceLabel}</span>
                  <span className="text-muted-foreground"> · answers use only your workspace data</span>
                </span>
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-0.5 pt-0.5">
            <button
              type="button"
              className="rounded-xl p-2 text-muted-foreground transition-colors hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.06]"
              onClick={onMinimize}
              aria-label={minimized ? "Expand" : "Minimize"}
            >
              <Minus className="size-4" />
            </button>
            <button
              type="button"
              className="rounded-xl p-2 text-muted-foreground transition-colors hover:bg-black/[0.04] hover:text-foreground dark:hover:bg-white/[0.06]"
              onClick={onClose}
              aria-label="Close"
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
      </header>

      {!minimized ? (
        <AiAssistantChat
          context={context}
          className="min-h-0 bg-gradient-to-b from-muted/15 to-transparent px-3 pb-3 pt-1 dark:from-white/[0.02]"
          inputId={inputId}
        />
      ) : (
        <button
          type="button"
          className="flex w-full items-center gap-2 px-4 py-2.5 text-left text-xs text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground"
          onClick={onMinimize}
        >
          <Sparkles className="size-3.5 shrink-0 text-violet-500" />
          Tap to expand chat
        </button>
      )}
    </div>
  );
}
