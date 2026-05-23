"use client";

import { Info } from "lucide-react";

import { cn } from "@/lib/utils";

export function PerUserInfoBanner({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-2xl border border-blue-500/35 bg-blue-50 px-5 py-4 text-sm text-blue-950 dark:bg-blue-500/10 dark:text-blue-100",
        className,
      )}
    >
      <div className="mt-0.5 flex h-8 w-8 items-center justify-center rounded-full bg-blue-600/10 text-blue-700 dark:text-blue-200">
        <Info className="size-4" />
      </div>
      <div className="min-w-0">
        <div className="font-semibold">
          Pricing is per user, per month — and so is everything in the plan.
        </div>
        <div className="mt-1 text-blue-900/70 dark:text-blue-100/70">
          Every allowance (mailboxes, contacts, AI credits, storage) is what each user gets. Add a
          teammate, the allowance grows with them.
        </div>
      </div>
    </div>
  );
}
