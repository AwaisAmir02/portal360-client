"use client";

import { Loader2, Lock, Receipt } from "lucide-react";

import { calculateOnboardingOrderSummary, formatMoneyAud } from "@/lib/onboarding-order";
import type { Plan } from "@/lib/plans";
import { cn } from "@/lib/utils";

type OnboardingOrderSummaryProps = {
  plan: Plan | null;
  billingCycle: "monthly" | "annual";
  seats: number;
  termsAccepted?: boolean;
  onTermsChange?: (value: boolean) => void;
  showTerms?: boolean;
  submitLabel?: string;
  onSubmit?: () => void;
  submitting?: boolean;
  disabled?: boolean;
  paymentDateLabel?: string;
  className?: string;
};

export function OnboardingOrderSummary({
  plan,
  billingCycle,
  seats,
  termsAccepted = false,
  onTermsChange,
  showTerms = false,
  submitLabel = "Agree & submit",
  onSubmit,
  submitting = false,
  disabled = false,
  paymentDateLabel,
  className,
}: OnboardingOrderSummaryProps) {
  const order = calculateOnboardingOrderSummary(plan, billingCycle, seats);

  if (!order) {
    return (
      <div className={cn("rounded-[1.75rem] border border-border/70 bg-card/95 p-5", className)}>
        <p className="text-sm text-muted-foreground">Select a plan to see pricing.</p>
      </div>
    );
  }

  return (
    <div className={cn("overflow-hidden rounded-[1.75rem] border border-border/70 bg-card/95 shadow-sm", className)}>
      <div className="border-b border-border/60 px-5 py-4">
        <div className="flex items-center gap-2">
          <Receipt className="h-4 w-4 text-primary" />
          <p className="text-sm font-semibold text-foreground">Order Summary</p>
        </div>
      </div>

      <div className="space-y-4 px-5 py-4">
        {plan?.trialDays ? (
          <div className="inline-flex items-center rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-300">
            Worry free {plan.trialDays} day free trial
          </div>
        ) : null}

        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold uppercase tracking-[0.12em] text-muted-foreground">Users</span>
            <span className="font-semibold text-foreground">
              {order.seats} USERS @ {formatMoneyAud(order.listUnitPrice)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              Plan equivalent
            </span>
            <span className="font-semibold text-foreground">
              {formatMoneyAud(order.planSubtotal)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold uppercase tracking-[0.12em] text-muted-foreground">
              GST {order.gstPercent}%
            </span>
            <span className="font-semibold text-foreground">{formatMoneyAud(order.gstAmount)}</span>
          </div>
          {order.savingTotal > 0 ? (
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Saving
              </span>
              <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                {formatMoneyAud(order.savingTotal)}
              </span>
            </div>
          ) : null}
        </div>

        {paymentDateLabel ? <p className="text-xs text-muted-foreground">{paymentDateLabel}</p> : null}

        {showTerms && onTermsChange ? (
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-border/60 bg-muted/30 px-3 py-3 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => onTermsChange(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-primary"
            />
            <span>I agree to the Terms &amp; Conditions</span>
          </label>
        ) : null}
      </div>

      <div className="bg-gradient-to-br from-primary to-primary/85 px-5 py-5 text-primary-foreground">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary-foreground/70">
            Total
          </p>
          <p className="mt-1 text-3xl font-bold tracking-tight">
            {formatMoneyAud(order.total)}
            <span className="ml-2 text-sm font-semibold uppercase tracking-[0.14em] text-primary-foreground/75">
              / {order.periodLabel}
            </span>
          </p>
        </div>
        <p className="mt-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-foreground/55">
          Currency: {order.currency} • Secure checkout
        </p>

        {onSubmit ? (
          <button
            type="button"
            onClick={onSubmit}
            disabled={disabled || submitting || (showTerms && !termsAccepted)}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-primary-foreground/15 px-4 py-3.5 text-sm font-bold uppercase tracking-[0.12em] text-primary-foreground transition hover:bg-primary-foreground/20 disabled:opacity-40"
          >
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {submitting ? "Processing…" : submitLabel}
          </button>
        ) : null}

        {plan?.trialDays ? (
          <p className="mt-3 text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-primary-foreground/50">
            {plan.trialDays} day trial — cancel anytime
          </p>
        ) : null}
      </div>
    </div>
  );
}
