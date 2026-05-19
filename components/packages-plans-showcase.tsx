"use client";

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { PricingCard } from "@/components/pricing/PricingCard";
import type { Plan } from "@/lib/plans";
import { apiErrorMessage, apiGet, apiPost } from "@/lib/api-client";
import {
  normalizeAddons,
  normalizePlans,
  resolvePlanIdForBillingCycle,
} from "@/lib/plans";
import { useSubscriptionQuery } from "@/hooks/use-subscription";
import { portalSessionQueryKey } from "@/hooks/use-portal-session";
import { qk } from "@/lib/query-keys";
import { AlertDialog } from "@/components/common/AppDialog";

export function PackagesPlansShowcase({
  upgradeMode = false,
  canUpgrade = true,
  /** Signed-in client portal / non-owner: browse plans only (no checkout). */
  billingBrowseOnly = false,
}: {
  /** When true, signed-in user can switch plans via billing APIs (owner only). */
  upgradeMode?: boolean;
  canUpgrade?: boolean;
  billingBrowseOnly?: boolean;
}) {
  const queryClient = useQueryClient();
  const [billingCycle, setBillingCycle] = useState<"monthly" | "annual">("monthly");
  const [busyPlanId, setBusyPlanId] = useState<string | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);

  const {
    data: plans = [],
    isLoading,
    error,
  } = useQuery({
    queryKey: ["plans", "billing"],
    queryFn: async () => {
      const payload = await apiGet<unknown>("/api/billing/plans");
      return normalizePlans(payload);
    },
  });

  const { data: subscription, isLoading: subLoading } = useSubscriptionQuery({
    enabled: upgradeMode && canUpgrade,
  });

  const { data: addonsData } = useQuery({
    queryKey: ["addons", "billing"],
    queryFn: async () => {
      const payload = await apiGet<unknown>("/api/billing/addons");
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

  const onUpgradePlan = async (planId: string) => {
    if (!canUpgrade || !upgradeMode) return;
    const resolvedPlanId = resolvePlanIdForBillingCycle(plans, planId, billingCycle);
    setBusyPlanId(resolvedPlanId);
    setPlanError(null);
    try {
      const cycle = billingCycle === "annual" ? "YEARLY" : "MONTHLY";
      await apiPost("/api/billing/select-plan", {
        planId: resolvedPlanId,
        billingCycle: cycle,
      });
      const plan = plans.find((p) => p.id === resolvedPlanId);
      const monthly = plan?.monthlyPrice ?? 0;
      const isPaid = typeof monthly === "number" && monthly > 0;
      if (isPaid && typeof window !== "undefined") {
        const origin = window.location.origin;
        const checkout = await apiPost<{ data?: { url?: string }; url?: string }>(
          "/api/billing/stripe/checkout-session",
          {
            planId: resolvedPlanId,
            billingCycle: cycle,
            successUrl: `${origin}/billing/activate?session_id={CHECKOUT_SESSION_ID}`,
            cancelUrl: `${origin}/packages?checkout=cancel`,
          },
        );
        const url = checkout?.data?.url ?? checkout?.url;
        if (url) {
          window.location.href = url;
          return;
        }
        setPlanError(
          "Plan updated but Stripe checkout could not start. Open Billing from settings to add your card.",
        );
      }
      await queryClient.invalidateQueries({ queryKey: portalSessionQueryKey });
      await queryClient.invalidateQueries({ queryKey: qk.billingSubscription });
      await queryClient.invalidateQueries({ queryKey: qk.tenantUsage });
    } catch (e) {
      setPlanError(apiErrorMessage(e) ?? "Could not update plan.");
    } finally {
      setBusyPlanId(null);
    }
  };

  const loading = isLoading || (upgradeMode && subLoading);

  return (
    <section className="mx-auto w-full max-w-6xl px-6 pb-16 pt-10 md:px-10">
      <AlertDialog
        open={planError !== null}
        onOpenChange={(v) => !v && setPlanError(null)}
        title="Could not update plan"
        description={planError ?? undefined}
      />
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-primary">
          Packages
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-foreground md:text-4xl">
          {billingBrowseOnly
            ? "Workspace plans"
            : upgradeMode
              ? "Upgrade or change your plan"
              : "Choose the plan that fits your workflow"}
        </h1>
        <p className="mt-2 text-sm text-muted-foreground md:text-base">
          {billingBrowseOnly
            ? "Your workspace subscription is managed by the account owner (the user who purchased the plan). Contact them to upgrade or change billing."
            : upgradeMode
              ? "Plans come from the database. Owners can switch plans; paid plans open Stripe Checkout when the server has a test key."
              : "Select a package and continue to setup. If you are already signed in, we will take you straight to confirmation."}
        </p>

        {upgradeMode && !canUpgrade && !billingBrowseOnly ? (
          <p className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-100">
            Only the workspace owner can change billing. Ask your admin to upgrade.
          </p>
        ) : null}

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
        {loading ? (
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
              {(error as { message?: string })?.message ?? "Unable to load plans."}
            </p>
          </div>
        ) : null}

        {!loading && !error && visiblePlans.length ? (
          <div className="mt-8 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-4">
            {visiblePlans.map((plan) => {
              const isCurrent = Boolean(subscription?.planId && subscription.planId === plan.id);
              const showUpgrade = upgradeMode && canUpgrade;

              if (billingBrowseOnly) {
                return (
                  <PricingCard
                    key={plan.id}
                    plan={plan}
                    mostPopular={plan.id === mostPopularId}
                    billingCycle={billingCycle}
                    addonCount={addonCount}
                    billingLocked
                    ctaLabel="Owner manages billing"
                  />
                );
              }

              if (showUpgrade) {
                return (
                  <PricingCard
                    key={plan.id}
                    plan={plan}
                    mostPopular={plan.id === mostPopularId}
                    billingCycle={billingCycle}
                    addonCount={addonCount}
                    ctaLabel={
                      isCurrent ? "Current plan" : busyPlanId === plan.id ? "Processing…" : "Switch to this plan"
                    }
                    ctaDisabled={isCurrent || busyPlanId === plan.id}
                    onSelect={() => void onUpgradePlan(plan.id)}
                  />
                );
              }

              return (
                <PricingCard
                  key={plan.id}
                  plan={plan}
                  mostPopular={plan.id === mostPopularId}
                  billingCycle={billingCycle}
                  addonCount={addonCount}
                  ctaHref={`/get-started?plan=${encodeURIComponent(plan.id)}`}
                  ctaLabel="Select plan"
                />
              );
            })}
          </div>
        ) : null}

        {!loading && !error && !visiblePlans.length ? (
          <div className="mt-8 rounded-2xl border border-border/60 bg-card p-6">
            <p className="text-sm text-muted-foreground">No plans are available right now.</p>
          </div>
        ) : null}
      </div>
    </section>
  );
}
