"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, Loader2 } from "lucide-react";

import { apiErrorMessage, apiGet } from "@/lib/api-client";
import type { Plan } from "@/lib/plans";
import { normalizeAddons, normalizePlans } from "@/lib/plans";
import { PricingCard } from "@/components/pricing/PricingCard";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import type { Addon } from "@/lib/plans";

export function PricingSection() {
  const [billingCycle, setBillingCycle] =
    useState<"monthly" | "annual">("monthly");

  const { data, isLoading, error } = useQuery<Plan[], unknown>({
    queryKey: ["plans", "billing"],
    queryFn: async () => {
      const payload = await apiGet<unknown>("/api/billing/plans");
      return normalizePlans(payload);
    },
  });

  const { data: addonsData } = useQuery<Addon[], unknown>({
    queryKey: ["addons", "billing"],
    queryFn: async () => {
      const payload = await apiGet<unknown>("/api/billing/addons");
      return normalizeAddons(payload) ?? [];
    },
  });
  const addonCount = addonsData?.length ?? 0;

  const visiblePlans = useMemo(() => (data ?? []).slice(0, 4), [data]);

  const mostPopularId = useMemo(() => {
    if (!visiblePlans.length) return null;
    const best = visiblePlans.reduce<Plan | null>((acc, p) => {
      const pDiscount = p.discountPercentage ?? 0;
      const accDiscount = acc?.discountPercentage ?? 0;
      return pDiscount > accDiscount ? p : acc;
    }, null);
    return best?.id ?? visiblePlans[0]?.id ?? null;
  }, [visiblePlans]);

  if (isLoading) {
    return (
      <section className="mx-auto w-full max-w-6xl px-6 py-16 md:px-10">
        <div className="flex items-center justify-center gap-3">
          <Loader2 className="size-5 animate-spin text-primary" />
          <p className="text-sm text-muted-foreground">Loading plans…</p>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="mx-auto w-full max-w-6xl px-6 py-16 md:px-10">
        <div className="rounded-2xl border border-border/60 bg-card p-6">
          <p className="text-sm font-semibold text-destructive">
            {apiErrorMessage(error) || "Unable to load plans."}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">Please refresh and try again.</p>
        </div>
      </section>
    );
  }

  if (!visiblePlans.length) {
    return (
      <section
        id="pricing"
        className="relative z-10 scroll-mt-28 border-t border-border/60 bg-background py-16 md:py-24"
      >
        <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
          <div className="grid gap-6 md:grid-cols-[1fr_360px] md:items-start">
            <div>
              <Badge variant="outline" className="gap-2">
                <CheckCircle2 className="size-3.5" />
                Pricing plans
              </Badge>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight text-foreground md:text-5xl">
                No plans available
              </h2>
              <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground md:text-base">
                Plans could not be loaded from <code className="px-1">/api/billing/plans</code>.
                Please try again later.
              </p>
            </div>

            <div className="rounded-2xl border border-border/60 bg-card p-6">
              <p className="text-sm font-semibold text-foreground">Get started</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Complete setup and continue during confirmation.
              </p>
              <Button
                className="mt-5 w-full"
                variant="secondary"
                onClick={() => (window.location.href = "/packages")}
              >
                Start onboarding
              </Button>
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section id="pricing" className="relative z-10 scroll-mt-28 border-t border-border/60 bg-background py-16 md:py-24">
      <div className="mx-auto w-full max-w-6xl px-6 md:px-10">
        <div className="grid gap-6 md:grid-cols-[1fr_360px] md:items-start">
          <div>
            <Badge variant="outline" className="gap-2">
              <CheckCircle2 className="size-3.5" />
              Pricing plans
            </Badge>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-foreground md:text-5xl">
              Choose a plan that scales with your practice
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-7 text-muted-foreground md:text-base">
              Clear pricing, real features, and room to grow. Upgrade anytime as your practice expands.
            </p>

            <div className="mt-6 flex items-center gap-3 rounded-full border border-border/60 bg-card/40 p-1 backdrop-blur">
              <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                className={[
                  "rounded-full px-4 py-2 text-sm transition",
                  billingCycle === "monthly"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("annual")}
                className={[
                  "rounded-full px-4 py-2 text-sm transition",
                  billingCycle === "annual"
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                ].join(" ")}
              >
                Yearly
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-border/60 bg-card p-6">
            <p className="text-sm font-semibold text-foreground">Need help choosing?</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Select a plan to continue. You can review and upgrade during confirmation.
            </p>
            <Button
              className="mt-5 w-full"
              variant="secondary"
              onClick={() => (window.location.href = "/packages")}
            >
              Start onboarding
            </Button>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-5 md:grid-cols-3 lg:grid-cols-4">
          {visiblePlans.map((plan) => (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.35, ease: "easeOut" }}
            >
              <PricingCard
                plan={plan}
                mostPopular={plan.id === mostPopularId}
                billingCycle={billingCycle}
                addonCount={addonCount}
                ctaHref={`/get-started?plan=${encodeURIComponent(plan.id)}`}
                ctaLabel={plan.id === mostPopularId ? "Start with Most Popular" : "Choose plan"}
              />
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
