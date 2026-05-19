"use client";

import { useMemo, useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

import { GetStartedPlanCard } from "@/components/pricing/get-started-plan-card";
import { apiErrorMessage, apiGet } from "@/lib/api-client";
import {
  getDisplayPlans,
  pickRecommendedPlan,
  planSupportsUsers,
} from "@/lib/plan-display";
import { marketingRoutes } from "@/lib/marketing-routes";
import type { Plan } from "@/lib/plans";
import { normalizePlans } from "@/lib/plans";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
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

  const [requestedUsers, setRequestedUsers] = useState(5);
  const sliderPercent = ((requestedUsers - 1) / (30 - 1)) * 100;

  const displayPlans = useMemo(
    () => getDisplayPlans(data ?? [], billingCycle),
    [data, billingCycle],
  );

  const recommendedPlan = useMemo(
    () => pickRecommendedPlan(displayPlans, requestedUsers),
    [displayPlans, requestedUsers],
  );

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

  if (!displayPlans.length) {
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
                onClick={() => {
                  window.location.href = marketingRoutes.getStarted;
                }}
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
          <div className="mt-7 inline-flex items-center gap-1 rounded-full border border-border bg-muted/50 p-1 shadow-sm">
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
              <span className="rounded-full bg-gradient-to-r from-emerald-500 to-teal-500 px-2 py-0.5 text-[10px] font-semibold text-white shadow-sm">
                Save 20%
              </span>
            </button>
          </div>
        </div>

        <div className="mx-auto mt-10 w-full max-w-5xl rounded-3xl border border-border/60 bg-gradient-to-b from-muted/35 via-background to-background px-6 py-4 shadow-sm sm:px-8">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-foreground">Team size</p>
              <p className="mt-1 text-sm text-muted-foreground">Move the slider to see the best plan for your users.</p>
            </div>
            <div className="inline-flex w-fit items-center justify-center rounded-full bg-primary/10 px-4 py-2 text-sm font-semibold text-primary">
              Seats: {requestedUsers}
            </div>
          </div>

          <div className="mt-3 px-1">
            <input
              id="team-size"
              type="range"
              min={1}
              max={30}
              step={1}
              value={requestedUsers}
              onChange={(e) => setRequestedUsers(Number(e.target.value))}
              style={{
                background: `linear-gradient(to right, hsl(var(--primary)) 0%, hsl(var(--primary)) ${sliderPercent}%, hsl(var(--muted)) ${sliderPercent}%, hsl(var(--muted)) 100%)`,
              }}
              className="h-3.5 w-full cursor-pointer appearance-none rounded-full border border-border/60 accent-primary shadow-inner focus-visible:outline-none"
            />
            <div className="mt-2 flex justify-between text-[10px] font-semibold text-muted-foreground">
              <span>1</span>
              <span>5</span>
              <span>15</span>
              <span>30+</span>
            </div>
          </div>
          {recommendedPlan ? (
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="inline-flex items-center gap-2 rounded-2xl bg-foreground px-4 py-2 text-sm font-semibold text-background shadow-sm">
                <CheckCircle2 className="size-4" />
                <span className="whitespace-nowrap">Recommended</span>
                <span className="mx-1 h-4 w-px bg-white/20" />
                <span className="truncate">{recommendedPlan.name}</span>
              </div>
              <Button
                variant="secondary"
                className="h-10 rounded-2xl"
                onClick={() => {
                  const el = document.getElementById("pricing-plans");
                  el?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
              >
                View plans
              </Button>
            </div>
          ) : null}
        </div>

        <div id="pricing-plans" className="mt-10 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {displayPlans.map((plan) => (
            <GetStartedPlanCard
              key={plan.id}
              plan={plan}
              billingCycle={billingCycle}
              isRecommended={recommendedPlan?.id === plan.id}
              supportsUsers={planSupportsUsers(plan, requestedUsers)}
              requestedUsers={requestedUsers}
              href={`${marketingRoutes.getStarted}?plan=${encodeURIComponent(plan.id)}`}
            />
          ))}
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
            className="shrink-0"
            onClick={() => {
              window.location.href = marketingRoutes.contact;
            }}
          >
            Talk to Sales
          </Button>
        </div>

      </div>
    </section>
  );
}
