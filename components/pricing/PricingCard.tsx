"use client";

import type { Plan } from "@/lib/plans";
import { motion } from "framer-motion";
import { Check, Sparkles, Zap } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

export function PricingCard({
  plan,
  mostPopular,
  selected,
  onSelect,
  ctaLabel = "Select plan",
  ctaHref,
  ctaDisabled,
  billingCycle = "monthly",
  addonCount,
  billingLocked,
}: {
  plan: Plan;
  mostPopular?: boolean;
  selected?: boolean;
  onSelect?: (planId: string) => void;
  ctaLabel?: string;
  ctaHref?: string;
  ctaDisabled?: boolean;
  billingCycle?: "monthly" | "annual";
  addonCount?: number;
  billingLocked?: boolean;
}) {
  const features = plan.features ?? [];
  const addons = plan.addons ?? [];
  const hasAddons = typeof addonCount === "number" ? addonCount > 0 : addons.length > 0;

  const displayPrice = (() => {
    if (billingCycle === "annual") {
      if (typeof plan.annualPrice === "number" && Number.isFinite(plan.annualPrice)) {
        return { amount: `$${plan.annualPrice}`, period: "/yr" };
      }
    }
    if (typeof plan.monthlyPrice === "number" && Number.isFinite(plan.monthlyPrice)) {
      return { amount: `$${plan.monthlyPrice}`, period: "/mo" };
    }
    return { amount: plan.price ?? "Custom", period: "" };
  })();

  const handleCta = () => {
    if (ctaDisabled) return;
    if (ctaHref) window.location.href = ctaHref;
    else onSelect?.(plan.id);
  };

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="h-full"
    >
      <div
        className={cn(
          "relative flex h-full flex-col overflow-hidden rounded-2xl border transition-shadow duration-300",
          mostPopular
            ? "border-primary bg-primary/5 shadow-xl shadow-primary/15 ring-1 ring-primary/30 dark:bg-primary/10"
            : "border-border bg-card shadow-sm hover:shadow-md",
        )}
      >
        {/* Most popular glow */}
        {mostPopular && (
          <>
            <div className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-primary/20 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-indigo-500/15 blur-3xl" />
          </>
        )}

        {/* Most Popular badge — top banner */}
        {mostPopular && (
          <div className="relative flex items-center justify-center gap-1.5 bg-primary py-2 text-xs font-semibold text-primary-foreground">
            <Sparkles className="size-3.5" />
            Most Popular
          </div>
        )}

        <div className="relative flex flex-1 flex-col p-6">
          {/* Plan name + description */}
          <div className="mb-5">
            <div className="flex items-center gap-2">
              {mostPopular && (
                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary">
                  <Zap className="size-3.5 text-primary-foreground" />
                </div>
              )}
              <p className={cn(
                "text-base font-semibold",
                mostPopular ? "text-primary" : "text-foreground",
              )}>
                {plan.name ?? "Plan"}
              </p>
            </div>
            {plan.description && (
              <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
            )}
          </div>

          {/* Price */}
          <div className="mb-6 border-b border-border pb-6">
            <div className="flex items-end gap-1">
              <span className={cn(
                "text-5xl font-bold tracking-tight",
                mostPopular ? "text-primary" : "text-foreground",
              )}>
                {displayPrice.amount}
              </span>
              {displayPrice.period && (
                <span className="mb-1.5 text-base text-muted-foreground">
                  {displayPrice.period}
                </span>
              )}
            </div>
            {hasAddons && (
              <p className="mt-1.5 text-xs text-muted-foreground">Add-ons available</p>
            )}
          </div>

          {/* Features */}
          <ul className="flex flex-1 flex-col gap-3">
            {features.slice(0, 6).map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <div className={cn(
                  "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full",
                  mostPopular ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                )}>
                  <Check className="size-2.5" strokeWidth={3} />
                </div>
                <span className="text-sm text-foreground">{f}</span>
              </li>
            ))}
            {!features.length && (
              <li className="text-sm text-muted-foreground">Feature details coming soon.</li>
            )}
          </ul>

          {/* CTA */}
          <div className="mt-8">
            {billingLocked ? (
              <Button className="w-full" variant="secondary" size="lg" disabled>
                {ctaLabel}
              </Button>
            ) : (
              <Button
                className={cn(
                  "w-full",
                  mostPopular && "shadow-lg shadow-primary/25",
                )}
                variant={mostPopular ? "default" : "secondary"}
                size="lg"
                disabled={ctaDisabled}
                onClick={handleCta}
              >
                {selected ? "Selected" : ctaLabel}
              </Button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
