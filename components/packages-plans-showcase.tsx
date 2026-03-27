"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PricingCard } from "@/components/pricing/PricingCard";
import type { Plan } from "@/lib/plans";
import { apiGet } from "@/lib/api-client";
import { normalizeAddons, normalizePlans } from "@/lib/plans";

export function PackagesPlansShowcase() {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const {
    data: plans = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["plans", "billing"],
    queryFn: async () => {
      const payload = await apiGet<any>("/api/billing/plans");
      return normalizePlans(payload);
    },
  });

  const { data: addonsData } = useQuery({
    queryKey: ["addons", "billing"],
    queryFn: async () => {
      const payload = await apiGet<any>("/api/billing/addons");
      return normalizeAddons(payload) ?? [];
    },
  });
  const addonCount = addonsData?.length ?? 0;

  const visiblePlans = useMemo(() => plans.slice(0, 4), [plans]);
  const mostPopularId = useMemo(() => {
    if (!visiblePlans.length) return null;
    const best = visiblePlans.reduce<Plan | null>((acc, p) => {
      const pDiscount = p.discountPercentage ?? 0;
      const accDiscount = acc?.discountPercentage ?? 0;
      return pDiscount > accDiscount ? p : acc;
    }, null);
    return best?.id ?? visiblePlans[0]?.id ?? null;
  }, [visiblePlans]);

  return (
    <section className="mx-auto w-full max-w-6xl px-6 pb-16 pt-10 md:px-10">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">
          Packages
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
          Choose the plan that fits your workflow
        </h1>
        <p className="mt-2 text-sm text-muted-foreground md:text-base">
          Select a package and continue to setup. If you are already signed in,
          we will take you straight to confirmation.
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

      <div className="mt-10">
        {isLoading ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {new Array(3).fill(0).map((_, i) => (
              <div
                // eslint-disable-next-line react/no-array-index-key
                key={i}
                className="h-[320px] rounded-2xl border border-border/60 bg-card"
              />
            ))}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
            <p className="text-sm text-destructive">
              {(error as any)?.message ?? "Unable to load plans."}
            </p>
          </div>
        ) : null}

        {!isLoading && !error && visiblePlans.length ? (
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {visiblePlans.map((plan) => (
              <PricingCard
                key={plan.id}
                plan={plan}
                mostPopular={plan.id === mostPopularId}
                billingCycle={billingCycle}
                addonCount={addonCount}
                ctaHref={`/get-started?plan=${encodeURIComponent(plan.id)}`}
                ctaLabel="Select plan"
              />
            ))}
          </div>
        ) : null}

        {!isLoading && !error && !visiblePlans.length ? (
          <div className="mt-8 rounded-2xl border border-border/60 bg-card p-6">
            <p className="text-sm text-muted-foreground">No plans are available right now.</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}

