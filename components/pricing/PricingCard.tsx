"use client";

import type { Plan } from "@/lib/plans";
import { motion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FeatureItem } from "@/components/pricing/FeatureItem";

/** `billingLocked`: client portal / non-owner — plan info only, no purchase or switch. */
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
  /** When true, primary CTA is disabled (e.g. current subscription plan). */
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
        return `$${plan.annualPrice}/yr`;
      }
    }

    if (typeof plan.monthlyPrice === "number" && Number.isFinite(plan.monthlyPrice)) {
      return `$${plan.monthlyPrice}/mo`;
    }

    return plan.price ?? "Custom pricing";
  })();

  const gradientClasses = [
    "from-primary/25 via-transparent to-transparent",
    "from-indigo-500/25 via-transparent to-transparent",
    "from-emerald-500/25 via-transparent to-transparent",
    "from-sky-500/25 via-transparent to-transparent",
    "from-fuchsia-500/25 via-transparent to-transparent",
    "from-orange-500/25 via-transparent to-transparent",
  ];
  const gradientIndex = Math.abs(
    Array.from(plan.id).reduce((acc, ch) => acc + ch.charCodeAt(0), 0),
  ) % gradientClasses.length;
  const gradient = gradientClasses[gradientIndex];

  const borderClasses = mostPopular
    ? "border-primary/50 ring-1 ring-primary/20"
    : selected
      ? "border-primary/70 ring-1 ring-primary/20"
      : "border-border/60";

  return (
    <motion.div whileHover={{ scale: 1.02 }} transition={{ duration: 0.2, ease: "easeOut" }}>
      <Card className={`relative h-full overflow-hidden rounded-2xl bg-card ${borderClasses}`}>
        <motion.div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-gradient-to-br ${gradient} opacity-0`}
          whileHover={{ opacity: 1 }}
          transition={{ duration: 0.25 }}
        />
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute -left-24 -top-24 h-60 w-60 rounded-full bg-primary/10 blur-3xl opacity-0"
          whileHover={{ opacity: 1, scale: 1.05 }}
          transition={{ duration: 0.25 }}
        />
        <CardContent className="flex h-full flex-col p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-foreground">{plan.name ?? "Plan"}</p>
              {plan.description ? (
                <p className="mt-1 text-sm text-muted-foreground">{plan.description}</p>
              ) : null}
            </div>
            {mostPopular ? (
              <Badge className="gap-2" variant="secondary">
                <Sparkles className="size-3.5" />
                Most Popular
              </Badge>
            ) : null}
          </div>

          <div className="mt-6">
            <p className="text-4xl font-semibold tracking-tight text-foreground">
              {displayPrice}
            </p>
            {hasAddons ? (
              <p className="mt-2 text-sm text-muted-foreground">Add-ons available</p>
            ) : null}
          </div>

          <ul className="mt-6 flex-1 grid gap-3 content-start">
            {features.slice(0, 5).map((f) => (
              <FeatureItem key={f} icon={Check} children={f} />
            ))}
          </ul>

          {!features.length ? (
            <p className="mt-5 text-sm text-muted-foreground">Feature details are coming soon.</p>
          ) : null}

          <div className="mt-auto pt-6">
            {billingLocked ? (
              <Button className="w-full" variant="secondary" size="lg" disabled>
                {ctaLabel}
              </Button>
            ) : ctaHref ? (
              <Button
                className="w-full"
                variant={mostPopular ? "default" : "secondary"}
                size="lg"
                disabled={ctaDisabled}
                onClick={() => (ctaDisabled ? undefined : (window.location.href = ctaHref))}
              >
                {ctaLabel}
              </Button>
            ) : (
              <Button
                onClick={() => onSelect?.(plan.id)}
                className="w-full"
                variant={mostPopular ? "default" : selected ? "default" : "secondary"}
                size="lg"
                disabled={ctaDisabled}
              >
                {selected ? "Selected" : ctaLabel}
              </Button>
            )}
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}

