"use client";

import * as React from "react";
import { Sparkles } from "lucide-react";

import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onClick: () => void;
  className?: string;
  pulse?: boolean;
};

export function AiAssistantToggle({ open, onClick, className, pulse }: Props) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-expanded={open}
      aria-label={open ? "Close assistant" : "Open assistant"}
      title={open ? "Close" : "Ask Portal assistant"}
      className={cn(
        "group relative flex size-[3.75rem] items-center justify-center rounded-[1.35rem] text-white shadow-xl transition-all duration-300 ease-out",
        "bg-gradient-to-br from-[#6366F1] via-[#7C3AED] to-[#A855F7]",
        "shadow-[0_12px_40px_-8px_rgba(99,102,241,0.55),0_4px_14px_-4px_rgba(15,23,42,0.25)]",
        "dark:shadow-[0_12px_48px_-8px_rgba(99,102,241,0.45),0_4px_20px_-6px_rgba(0,0,0,0.45)]",
        "hover:-translate-y-0.5 hover:shadow-[0_20px_48px_-10px_rgba(99,102,241,0.55)] hover:brightness-[1.03]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400/90 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
        open &&
          "translate-y-0 ring-[3px] ring-white/35 ring-offset-2 ring-offset-background dark:ring-white/15",
        pulse && !open && "motion-safe:animate-pulse",
        className,
      )}
    >
      {/* Glow */}
      <span
        className="pointer-events-none absolute inset-[-2px] rounded-[1.4rem] bg-gradient-to-br from-white/25 via-transparent to-white/5 opacity-60 blur-[2px]"
        aria-hidden
      />
      <span
        className="pointer-events-none absolute inset-0 rounded-[1.35rem] bg-gradient-to-t from-black/10 to-transparent opacity-40 group-hover:opacity-55"
        aria-hidden
      />
      {/* Shine */}
      <span className="pointer-events-none absolute inset-x-3 top-1 h-[42%] rounded-t-xl bg-gradient-to-b from-white/25 to-transparent opacity-40" aria-hidden />
      <Sparkles className="relative z-[1] size-[1.35rem] drop-shadow-md motion-safe:transition-transform motion-safe:duration-300 group-hover:scale-110" strokeWidth={2.25} />
      {!open ? (
        <span className="absolute -right-0.5 -top-0.5 z-[2] flex size-4 items-center justify-center rounded-full border-2 border-background bg-emerald-500 text-[0px] shadow-sm">
          <span className="size-1.5 rounded-full bg-white/90" />
        </span>
      ) : null}
    </button>
  );
}
