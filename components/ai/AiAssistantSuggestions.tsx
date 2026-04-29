"use client";

import * as React from "react";
import { ArrowRight, Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

type Props = {
  prompts: string[];
  disabled?: boolean;
  onPick: (prompt: string) => void;
  className?: string;
};

export function AiAssistantSuggestions({
  prompts,
  disabled,
  onPick,
  className,
}: Props) {
  if (!prompts.length) return null;
  return (
    <div className={cn("space-y-2", className)}>
      <p className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
        Try asking
      </p>
      <div className="flex max-h-[5.5rem] flex-wrap gap-2 overflow-y-auto pr-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {prompts.map((prompt) => (
          <button
            key={prompt}
            type="button"
            disabled={disabled}
            onClick={() => onPick(prompt)}
            className={cn(
              "group inline-flex max-w-full items-center gap-2 rounded-2xl border px-3 py-2 text-left text-[11px] font-medium leading-snug transition-all duration-200",
              "border-violet-200/70 bg-white/80 text-foreground shadow-sm",
              "hover:-translate-y-0.5 hover:border-violet-400/50 hover:bg-violet-50/90 hover:shadow-md",
              "dark:border-violet-500/25 dark:bg-violet-950/40 dark:text-violet-50 dark:hover:border-violet-400/35 dark:hover:bg-violet-950/70",
              "disabled:pointer-events-none disabled:opacity-40",
            )}
          >
            <Sparkles className="size-3 shrink-0 text-violet-500 opacity-80 group-hover:opacity-100" />
            <span className="min-w-0 flex-1 truncate sm:whitespace-normal">{prompt}</span>
            <ArrowRight className="size-3 shrink-0 text-violet-400 opacity-0 transition-opacity group-hover:opacity-100" />
          </button>
        ))}
      </div>
    </div>
  );
}
