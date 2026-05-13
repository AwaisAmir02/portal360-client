"use client";

import { motion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export type CrmStatItem = {
  label: string;
  value: string | number;
  icon: LucideIcon;
  /** Icon wrapper tint — indigo-first theme */
  tint?: "indigo" | "emerald" | "amber" | "violet" | "slate";
};

const tintMap: Record<NonNullable<CrmStatItem["tint"]>, string> = {
  indigo:
    "bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300 group-hover:bg-indigo-600 group-hover:text-white",
  emerald:
    "bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300 group-hover:bg-emerald-600 group-hover:text-white",
  amber:
    "bg-amber-500/10 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200 group-hover:bg-amber-600 group-hover:text-white",
  violet:
    "bg-violet-500/10 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300 group-hover:bg-violet-600 group-hover:text-white",
  slate:
    "bg-slate-500/10 text-slate-700 dark:bg-slate-400/15 dark:text-slate-300 group-hover:bg-slate-600 group-hover:text-white",
};

/**
 * V2-inspired metric strip: rounded cards, motion, soft shadow — matches Portal360_Frontend_V2 ClientsTab StatCard feel with indigo theme.
 */
export function CrmStatGrid({ items, className }: { items: CrmStatItem[]; className?: string }) {
  if (items.length === 0) return null;
  return (
    <div className={cn("grid gap-3 sm:grid-cols-2 xl:grid-cols-4", className)}>
      {items.map((item, i) => {
        const Icon = item.icon;
        const tint = item.tint ?? "indigo";
        return (
          <motion.div
            key={`${item.label}-${i}`}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "group relative overflow-hidden rounded-3xl border border-border/60 bg-card p-5 shadow-sm transition-all duration-300",
              "hover:border-indigo-500/25 hover:shadow-lg hover:shadow-indigo-500/10 dark:border-white/10 dark:bg-slate-900/50",
            )}
          >
            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{item.label}</p>
                <p className="text-2xl font-black tabular-nums tracking-tight text-foreground transition-transform duration-300 group-hover:scale-[1.02]">
                  {item.value}
                </p>
              </div>
              <div
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-2xl shadow-inner transition-colors duration-300",
                  tintMap[tint],
                )}
              >
                <Icon className="size-5" />
              </div>
            </div>
            <div className="pointer-events-none absolute -bottom-6 -right-6 size-24 rounded-full bg-indigo-500/[0.06] blur-2xl transition-colors group-hover:bg-indigo-500/10 dark:bg-indigo-400/10" />
          </motion.div>
        );
      })}
    </div>
  );
}
