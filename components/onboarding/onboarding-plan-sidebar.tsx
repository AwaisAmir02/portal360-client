"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { formatMoneyAud, planSaleUnitPrice } from "@/lib/onboarding-order";
import type { Plan } from "@/lib/plans";
import { cn } from "@/lib/utils";

function limitLabel(value: number | null | undefined) {
  if (value === null) return "unlimited";
  if (typeof value === "number") return String(value);
  return "—";
}

export function OnboardingPlanSidebar({
  plan,
  billingCycle,
  seats,
  onPrev,
  onNext,
  canPrev,
  canNext,
}: {
  plan: Plan | null;
  billingCycle: "monthly" | "annual";
  seats: number;
  onPrev?: () => void;
  onNext?: () => void;
  canPrev?: boolean;
  canNext?: boolean;
}) {
  const unit = planSaleUnitPrice(plan, billingCycle);
  const period = billingCycle === "annual" ? "YEAR" : "MONTH";

  return (
    <div className="rounded-[1.75rem] border border-border/70 bg-card/95 p-5 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-lg font-semibold text-foreground">{plan?.name ?? "Plan"}</p>
          <span className="mt-1 inline-flex items-center rounded-full bg-primary px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary-foreground">
            Selected
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onPrev}
            disabled={!canPrev}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border/70 text-muted-foreground transition hover:bg-muted/50 hover:text-foreground disabled:opacity-30"
            aria-label="Previous plan"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onNext}
            disabled={!canNext}
            className="flex h-9 w-9 items-center justify-center rounded-full border border-border/70 text-muted-foreground transition hover:bg-muted/50 hover:text-foreground disabled:opacity-30"
            aria-label="Next plan"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-5 border-t border-border/60 pt-5">
        <p className="text-4xl font-bold tracking-tight text-foreground">
          {unit !== null ? formatMoneyAud(unit) : "—"}
          <span className="ml-2 text-sm font-semibold uppercase tracking-[0.16em] text-muted-foreground">
            / {period}
          </span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Calculated for {seats} user{seats === 1 ? "" : "s"}
        </p>
        {unit !== null ? (
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            Actual price {formatMoneyAud(unit)}/user
          </p>
        ) : null}
      </div>

      <div className="mt-5 space-y-3 border-t border-border/60 pt-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
          Features
        </p>
        <dl className="space-y-2.5 text-sm">
          {[
            ["Maximum Users", limitLabel(plan?.userLimitMax)],
            ["Maximum Clients", limitLabel(plan?.clientsLimit)],
            ["Clients with Portal Access", limitLabel(plan?.portalSeatsLimit)],
            ["Maximum Contacts", limitLabel(plan?.contactsLimit)],
          ].map(([label, value]) => (
            <div key={label} className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-semibold text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
