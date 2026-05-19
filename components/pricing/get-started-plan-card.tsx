"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Check, Files, PlugZap, Users } from "lucide-react";

import {
  formatPlanPrice,
  userCapacityLabel,
  worksheetsLabel,
} from "@/lib/plan-display";
import type { Plan } from "@/lib/plans";
import { cn } from "@/lib/utils";

export type GetStartedPlanCardProps = {
  plan: Plan;
  billingCycle: "monthly" | "annual";
  isRecommended?: boolean;
  supportsUsers?: boolean;
  requestedUsers?: number;
  href: string;
};

export function GetStartedPlanCard({
  plan,
  billingCycle,
  isRecommended = false,
  supportsUsers = true,
  requestedUsers,
  href,
}: GetStartedPlanCardProps) {
  const { amount, period } = formatPlanPrice(plan, billingCycle);
  const integrations = plan.includedIntegrations ?? ["Xero"];
  const seatsLabel = userCapacityLabel(plan);
  const seatsCount = seatsLabel.match(/\d+/)?.[0];
  const seatsIsUnlimited = seatsLabel.toLowerCase().startsWith("unlimited");
  const seatsDisplay = seatsIsUnlimited ? "Unlimited" : (seatsCount ?? seatsLabel);
  const seatsBadge = seatsIsUnlimited
    ? "UNLIMITED"
    : seatsCount
      ? `${seatsCount} SEATS`
      : seatsLabel;
  const seatsValueClass = seatsIsUnlimited ? "text-xs sm:text-sm" : "text-sm sm:text-base";
  const isDiscovery = plan.family === "discovery";
  const isPopular = plan.mostPopular === true || plan.family === "professional";
  const statusLabel = isRecommended ? "Best fit" : null;
  const priceSuffix = period
    ? isDiscovery
      ? period
      : period.replace(/^\/?/, "/user/")
    : undefined;
  const headlineAmount =
    billingCycle === "annual" ? (typeof plan.annualPrice === "number" ? plan.annualPrice : null)
    : (typeof plan.monthlyPrice === "number" ? plan.monthlyPrice : null);
  const effectiveUsers =
    typeof requestedUsers === "number" && requestedUsers > 0
      ? typeof plan.userLimitMax === "number"
        ? Math.min(requestedUsers, plan.userLimitMax)
        : requestedUsers
      : null;
  const teamTotal =
    headlineAmount !== null && effectiveUsers !== null && !isDiscovery
      ? headlineAmount * effectiveUsers
      : null;
  const trialChipLabel =
    typeof plan.trialDays === "number" && plan.trialDays > 0
      ? `${plan.trialDays}d trial`
      : null;

  const normalizeIncludedFeatureLabel = (feature: string): string => {
    const trimmed = feature.trim();
    if (!trimmed) return "";
    const withoutStatus = trimmed
      .replace(/\s*:\s*yes\s*$/i, "")
      .replace(/\s*:\s*ok(?:ay)?\s*$/i, "")
      .replace(/\s*:\s*coming\s*soon\s*$/i, "");
    if (/^signatures?\b/i.test(withoutStatus)) return "Signatures";
    return withoutStatus.trim();
  };
  const includedFeatures = (plan.features ?? [])
    .map(normalizeIncludedFeatureLabel)
    .filter(Boolean)
    .slice(0, 5);

  return (
    <motion.div className="h-full" whileHover={{ y: -4 }} transition={{ duration: 0.18 }}>
      <Link
        href={href}
        className={cn(
          "group relative flex h-full flex-col overflow-visible rounded-[1.9rem] border p-6 text-left transition-all duration-200",
          isRecommended
            ? "border-primary/50 bg-gradient-to-b from-primary/25 via-indigo-500/10 to-background shadow-[0_32px_90px_-46px_rgba(59,130,246,0.6)] ring-1 ring-primary/25"
            : "border-border/70 bg-gradient-to-b from-card via-card to-muted/20 shadow-sm hover:border-primary/30 hover:shadow-md",
        )}
      >
        {isPopular && !isRecommended ? (
          <div className="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-primary px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-primary-foreground shadow-md">
            Most popular
          </div>
        ) : null}
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b opacity-80",
            isRecommended ? "from-primary/10 to-transparent" : "from-muted/40 to-transparent",
          )}
        />
        <div className="flex items-start justify-between gap-2">
          {statusLabel ? (
            <span className="inline-flex h-7 shrink-0 items-center rounded-full bg-foreground px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-background whitespace-nowrap">
              {statusLabel}
            </span>
          ) : null}
        </div>

        <div className="relative mt-6">
          <p className="text-xl font-bold text-foreground">{plan.name}</p>
          <p className="mt-2 min-h-14 text-sm leading-6 text-muted-foreground">{plan.description}</p>
        </div>

        <div className="mt-4 flex flex-nowrap items-center gap-1.5">
          <span
            className={cn(
              "inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] whitespace-nowrap",
              isRecommended
                ? "border-primary/25 bg-primary/10 text-primary"
                : "border-border/70 bg-background/70 text-muted-foreground",
            )}
          >
            Seats: {seatsDisplay}
          </span>
          {trialChipLabel ? (
            <span
              className={cn(
                "inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.18em] whitespace-nowrap",
                isRecommended
                  ? "border-primary/25 bg-primary/10 text-primary"
                  : "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
              )}
            >
              {trialChipLabel}
            </span>
          ) : null}
        </div>

        <div className="mt-6">
          <div className="flex items-end gap-1">
            <span className="text-4xl font-bold tracking-tight text-foreground">{amount}</span>
            {priceSuffix ? (
              <span className="mb-1 text-xs text-muted-foreground">{priceSuffix}</span>
            ) : null}
          </div>
          {teamTotal !== null && effectiveUsers !== null ? (
            <p className="mt-2 text-xs font-medium text-foreground">
              {effectiveUsers} user{effectiveUsers === 1 ? "" : "s"} ={" "}
              <span className="font-bold">${teamTotal.toLocaleString()}</span>
              {billingCycle === "annual" ? "/yr" : "/mo"} total
            </p>
          ) : null}
          <p className="mt-2 text-xs text-muted-foreground">
            {plan.trialDays
              ? `${plan.trialDays}-day trial, then monthly auto billing`
              : "Starts billing immediately"}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="min-h-[84px] rounded-xl bg-muted/50 px-4 py-4">
            <div className="grid grid-cols-[14px_1fr] gap-x-1">
              <Files className="mt-0.5 size-3.5" />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-foreground">Worksheets</p>
                <p className="mt-2 max-w-full truncate text-sm font-semibold leading-none sm:text-base">
                  {worksheetsLabel(plan)}
                </p>
              </div>
            </div>
          </div>
          <div className="min-h-[84px] rounded-xl bg-muted/50 px-4 py-4">
            <div className="grid grid-cols-[14px_1fr] gap-x-1">
              <Users className="mt-0.5 size-3.5" />
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-foreground">Seats</p>
                <p
                  className={cn(
                    "mt-2 text-left font-semibold leading-tight",
                    "whitespace-nowrap",
                    seatsValueClass,
                  )}
                >
                  {seatsDisplay}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            What&apos;s included per user
          </p>
          <div className="mt-3 space-y-2">
            {includedFeatures.map((feature) => (
              <div key={feature} className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-muted">
                  <Check className="size-3 text-foreground" strokeWidth={3} />
                </div>
                <span className="text-sm text-muted-foreground">{feature}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Added details
          </p>
          <div className="mt-3 space-y-2">
            {[
              `${plan.xeroFiles ?? "Flexible"} Xero files`,
              `${plan.myobFiles ?? "Flexible"} MYOB files`,
              `${plan.quickbooksFiles ?? "Flexible"} QuickBooks files`,
              `${plan.signatureAllowance ?? "Standard"} signatures`,
              plan.xpmAddonPriceMonthly
                ? `XPM add-on available ($${plan.xpmAddonPriceMonthly}/mo)`
                : "XPM add-on available",
              `${integrations.join(", ")} integrations`,
            ].map((item) => (
              <div key={item} className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-5 w-5 items-center justify-center rounded-full bg-muted">
                  <Check className="size-3 text-foreground" strokeWidth={3} />
                </div>
                <span className="text-sm text-muted-foreground">{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 pb-3">
          {integrations.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-muted-foreground"
            >
              <PlugZap className="size-3" />
              {item}
            </span>
          ))}
        </div>

        <div
          className={cn(
            "mt-auto flex h-12 items-center justify-center rounded-2xl px-4 pt-0 text-center text-sm font-semibold transition-all duration-200",
            supportsUsers
              ? isRecommended
                ? "bg-gradient-to-r from-primary to-indigo-500 text-primary-foreground shadow-sm shadow-primary/20"
                : "bg-primary text-primary-foreground"
              : "bg-muted text-foreground",
          )}
        >
          {supportsUsers ? "Get started" : "Still available"}
        </div>
      </Link>
    </motion.div>
  );
}
