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
import { cn } from "@/lib/utils";
import { DotGrid, PlusMark, FloatDot, CircleRing, DashedLine, CornerBracket } from "@/components/ui/decorative-elements";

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
      {/* Subtle background orb */}
      <div className="pointer-events-none absolute left-1/2 top-0 h-64 w-[600px] -translate-x-1/2 rounded-full bg-primary/5 blur-3xl" />
      {/* Decorative elements */}
      <DotGrid cols={6} rows={4} gap={22} color="#8B5CF6" opacity={0.07} className="right-4 top-8 hidden xl:block" />
      <DotGrid cols={4} rows={5} gap={22} color="#3A67EC" opacity={0.07} className="left-4 bottom-8 hidden xl:block" />
      <PlusMark size={18} color="#FBAF1A" opacity={0.22} className="left-[5%] top-[20%] hidden lg:block" />
      <PlusMark size={14} color="#8B5CF6" opacity={0.2} className="right-[5%] bottom-[25%] hidden lg:block" />
      <FloatDot size={10} color="#3A67EC" opacity={0.3} className="right-[8%] top-[15%] hidden lg:block" />
      <FloatDot size={8} color="#FBAF1A" opacity={0.35} className="left-[8%] bottom-[20%] hidden lg:block" />
      <CircleRing size={100} color="#8B5CF6" opacity={0.07} className="-left-8 top-1/3 hidden xl:block" />
      <CircleRing size={70} color="#3A67EC" opacity={0.07} className="-right-6 bottom-1/4 hidden xl:block" />
      <CornerBracket size={28} color="#8B5CF6" opacity={0.15} className="left-6 top-6 hidden lg:block" />
      <CornerBracket size={28} color="#3A67EC" opacity={0.15} flip className="right-6 bottom-6 hidden lg:block" />
      <DashedLine width={90} color="#8B5CF6" opacity={0.1} className="left-[3%] top-[55%] hidden xl:block" />

      <div className="relative mx-auto w-full max-w-6xl px-6 md:px-10">

        {/* ── Centred header ── */}
        <div className="mb-12 text-center">
          <div className="mx-auto mb-4 inline-flex items-center gap-2 rounded-full border border-border bg-muted/60 px-4 py-1.5 text-xs font-semibold uppercase tracking-widest text-primary">
            <CheckCircle2 className="size-3.5" />
            Pricing plans
          </div>
          <h2 className="text-3xl font-semibold tracking-tight text-foreground md:text-5xl">
            Choose a plan that scales with{" "}
            <span className="text-primary">your practice</span>
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base text-muted-foreground">
            Clear pricing, real features, and room to grow. Upgrade anytime as your practice expands.
          </p>

          {/* Billing toggle */}
          <div className="mt-7 inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 p-1">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={cn(
                "rounded-full px-5 py-2 text-sm font-medium transition-all duration-200",
                billingCycle === "monthly"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("annual")}
              className={cn(
                "flex items-center gap-2 rounded-full px-5 py-2 text-sm font-medium transition-all duration-200",
                billingCycle === "annual"
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              Yearly
              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                Save 20%
              </span>
            </button>
          </div>
        </div>

        {/* ── Pricing cards — wrapped in one big outer card ── */}
        <div className="rounded-3xl border border-border bg-card p-4 shadow-lg md:p-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4 lg:items-end">
            {visiblePlans.map((plan) => {
              const isPopular = plan.id === mostPopularId;
              return (
                <motion.div
                  key={plan.id}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-60px" }}
                  transition={{ duration: 0.35, ease: "easeOut" }}
                  animate={isPopular ? { y: -16 } : { y: 0 }}
                  className={cn("h-full", isPopular ? "z-10" : "z-0")}
                  style={undefined}
                >
                  <PricingCard
                    plan={plan}
                    mostPopular={isPopular}
                    billingCycle={billingCycle}
                    addonCount={addonCount}
                    ctaHref={`/get-started?plan=${encodeURIComponent(plan.id)}`}
                    ctaLabel={isPopular ? "Start with Most Popular" : "Choose plan"}
                  />
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* ── Bottom help strip ── */}
        <div className="mt-10 flex flex-col items-center justify-between gap-4 rounded-2xl border border-border bg-muted/40 px-6 py-5 sm:flex-row">
          <div>
            <p className="text-sm font-semibold text-foreground">Need help choosing?</p>
            <p className="mt-0.5 text-sm text-muted-foreground">
              Talk to our team — we'll find the right plan for your practice.
            </p>
          </div>
          <Button
            variant="secondary"
            onClick={() => (window.location.href = "/contact")}
            className="shrink-0"
          >
            Talk to Sales
          </Button>
        </div>

      </div>
    </section>
  );
}
