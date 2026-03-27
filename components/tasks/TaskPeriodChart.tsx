"use client";

import * as React from "react";
import { OperationalAreaChart } from "@/components/dashboard/DashboardCharts";
import type { DashboardPeriod } from "@/lib/dashboard-chart-data";
import { cn } from "@/lib/utils";
import { Activity } from "lucide-react";

const OPTIONS: DashboardPeriod[] = ["Daily", "Weekly", "Monthly", "All"];

export function SegmentedTaskPeriodChart({
  period,
  onPeriodChange,
}: {
  period: DashboardPeriod;
  onPeriodChange: (p: DashboardPeriod) => void;
}) {
  return (
    <div className="rounded-2xl border border-border/60 bg-white/95 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/95">
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="flex size-9 items-center justify-center rounded-xl bg-[#6366F1]/10 text-[#6366F1]">
            <Activity className="size-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground dark:text-white">Throughput trend</p>
            <p className="text-xs text-muted-foreground">Same series model as dashboard — pick cadence</p>
          </div>
        </div>
        <div className="inline-flex flex-wrap rounded-xl border border-border/80 bg-muted/40 p-1 dark:border-white/10 dark:bg-white/5">
          {OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onPeriodChange(opt)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/35",
                period === opt
                  ? "bg-background text-foreground shadow-sm ring-1 ring-black/[0.04] dark:bg-neutral-800 dark:text-white dark:ring-white/10"
                  : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
              )}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-border/50 bg-[#FAFBFC] p-2 dark:border-white/10 dark:bg-white/[0.03]">
        <OperationalAreaChart period={period} />
      </div>
    </div>
  );
}
