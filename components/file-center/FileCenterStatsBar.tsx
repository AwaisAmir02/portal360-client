"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/lib/format-bytes";
import type { WorkspaceUsage } from "@/hooks/use-user-personal-workspace";
import { HardDrive, Layers } from "lucide-react";

export function FileCenterStatsBar({ usage }: { usage?: WorkspaceUsage }) {
  if (!usage) {
    return (
      <div className="border-b border-neutral-100 bg-neutral-50/50 px-5 py-3 dark:border-white/5 dark:bg-neutral-900/40">
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <HardDrive className="size-4 shrink-0 text-neutral-400" />
          <span>Workspace storage will show here after your session loads the plan.</span>
        </div>
      </div>
    );
  }

  const { usedBytes, limitBytes, planName, planCode, limitLabel, percentUsed, subscriptionStatus } =
    usage;
  const hasCap = limitBytes != null && limitBytes > 0;
  const pct =
    percentUsed ?? (hasCap ? Math.min(100, Math.round((usedBytes / limitBytes!) * 100)) : null);
  const remaining =
    hasCap && typeof limitBytes === "number" ? Math.max(0, limitBytes - usedBytes) : null;
  const storageFull = hasCap && remaining === 0;

  const statusPositive =
    subscriptionStatus === "ACTIVE" || subscriptionStatus === "TRIALING";

  return (
    <div className="border-b border-neutral-100 bg-gradient-to-r from-indigo-50/80 via-white to-violet-50/40 px-5 py-4 dark:border-white/5 dark:from-indigo-950/30 dark:via-neutral-950 dark:to-violet-950/20">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between lg:gap-8">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white shadow-sm dark:bg-neutral-900">
            <HardDrive className="size-5 text-indigo-600" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500">Storage usage</p>
            <p className="mt-1 text-base font-semibold tabular-nums text-neutral-900 dark:text-white">
              <span className="text-indigo-600 dark:text-indigo-400">{formatBytes(usedBytes)}</span>
              {hasCap ? (
                <>
                  <span className="font-normal text-neutral-400"> / </span>
                  <span>{formatBytes(limitBytes!)}</span>
                </>
              ) : (
                <span className="ml-1 text-sm font-normal text-neutral-500">used · no fixed cap on plan</span>
              )}
            </p>
            {hasCap && remaining != null ? (
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                <span className="font-medium text-neutral-800 dark:text-neutral-200">{formatBytes(remaining)}</span>{" "}
                remaining
              </p>
            ) : null}
            {limitLabel ? (
              <p className="mt-1.5 text-[11px] leading-snug text-neutral-500">
                Plan storage note:{" "}
                <span className="font-medium text-neutral-700 dark:text-neutral-300">{limitLabel}</span>
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-3 lg:max-w-md lg:items-end">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-full border border-neutral-200/80 bg-white/90 px-3 py-1 text-xs text-neutral-700 dark:border-white/10 dark:bg-neutral-900/90 dark:text-neutral-200">
              <Layers className="size-3.5 shrink-0 text-indigo-500" />
              <span className="truncate font-medium">{planName ?? "Plan"}</span>
              {planCode ? <span className="shrink-0 text-neutral-400">· {planCode}</span> : null}
            </span>
            {subscriptionStatus ? (
              <span
                className={cn(
                  "shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                  statusPositive
                    ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-400"
                    : "bg-amber-500/15 text-amber-900 dark:text-amber-100",
                )}
              >
                {subscriptionStatus.replace(/_/g, " ")}
              </span>
            ) : null}
          </div>

          {hasCap && pct != null ? (
            <div className="w-full lg:w-80">
              <div className="mb-1 flex items-center justify-between text-[10px] font-medium uppercase tracking-wide text-neutral-500">
                <span>Quota</span>
                <span className="tabular-nums text-neutral-700 dark:text-neutral-300">{pct}% used</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-neutral-200/90 dark:bg-white/10">
                <div
                  className={cn(
                    "h-full rounded-full transition-all duration-500",
                    pct >= 95 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-indigo-500",
                  )}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          ) : !hasCap ? (
            <p className="text-right text-[11px] text-neutral-500 lg:text-right">
              Usage is tracked; your plan does not set a storage ceiling in this view.
            </p>
          ) : null}

          {storageFull ? (
            <div className="w-full rounded-2xl border border-red-500/20 bg-red-500/8 px-3 py-2.5 text-left dark:border-red-400/20 dark:bg-red-500/10 lg:w-80">
              <p className="text-xs font-semibold text-red-700 dark:text-red-300">Storage is full</p>
              <p className="mt-1 text-[11px] leading-relaxed text-neutral-600 dark:text-neutral-400">
                New uploads may fail until you free space or upgrade the plan.
              </p>
              <Link
                href="/packages"
                className="mt-2 inline-flex h-8 items-center justify-center rounded-lg bg-[#6366F1] px-3 text-[11px] font-semibold text-white hover:bg-[#5558E3]"
              >
                Upgrade plan
              </Link>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
