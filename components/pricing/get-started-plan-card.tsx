"use client";

import Link from "next/link";
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowUpRight,
  Check,
  ChevronDown,
  Crown,
  FlaskConical,
  Rocket,
  Sparkles,
  UsersRound,
} from "lucide-react";

import {
  formatPlanPrice,
  planCatalogFeatureLines,
  planPillarSummary,
  planPromoOfferLabel,
  planScaledResourceLines,
} from "@/lib/plan-display";
import { calculatePerUserPlanTotal } from "@/lib/plan-pricing";
import type { Plan } from "@/lib/plans";
import { cn } from "@/lib/utils";

export type GetStartedPlanCardProps = {
  plan: Plan;
  billingCycle: "monthly" | "annual";
  mostPopular?: boolean;
  selected?: boolean;
  disabled?: boolean;
  requestedUsers?: number;
  href?: string;
  ctaLabel?: string;
  onSelect?: () => void;
  onCtaClick?: () => void;
};

export function GetStartedPlanCard({
  plan,
  billingCycle,
  mostPopular = false,
  selected = false,
  disabled = false,
  requestedUsers,
  href,
  ctaLabel,
  onSelect,
  onCtaClick,
}: GetStartedPlanCardProps) {
  const [expanded, setExpanded] = useState(false);
  const { amount, period, listUnit, saleUnit } = formatPlanPrice(plan, billingCycle);
  const isDiscovery = plan.family === "discovery";
  const isAdvanced = (plan.family ?? "").toLowerCase() === "advanced";
  const priceSuffix = period || undefined;
  const hasOffer =
    listUnit !== null && saleUnit !== null && listUnit > saleUnit && !isDiscovery;
  const promoLabel = planPromoOfferLabel(plan, billingCycle);

  const effectiveUsers =
    typeof requestedUsers === "number" && requestedUsers > 0
      ? typeof plan.userLimitMax === "number"
        ? Math.min(requestedUsers, plan.userLimitMax)
        : requestedUsers
      : typeof plan.userLimitMax === "number"
        ? plan.userLimitMax
        : Math.max(1, requestedUsers ?? 1);

  const teamTotal =
    saleUnit !== null && effectiveUsers !== null
      ? calculatePerUserPlanTotal(plan, billingCycle, effectiveUsers)
      : null;

  const planFamilyLabel = (() => {
    const base = (plan.family ?? plan.name ?? "Plan").toString().trim();
    if (!base) return "PLAN";
    return base.toUpperCase();
  })();

  const icon = (() => {
    if ((plan.family ?? "").toLowerCase() === "discovery") return FlaskConical;
    if ((plan.family ?? "").toLowerCase() === "starter") return Rocket;
    if ((plan.family ?? "").toLowerCase() === "professional") return UsersRound;
    if (isAdvanced) return Crown;
    return UsersRound;
  })();

  const seatCapLabel = (() => {
    const max = plan.userLimitMax;
    if (max === null) return "Unlimited users";
    if (typeof max === "number") {
      if (max === 1) return "1 user max";
      return `Up to ${max} users`;
    }
    return "Flexible users";
  })();

  const scaledLines = planScaledResourceLines(plan, effectiveUsers);
  const catalogLines = planCatalogFeatureLines(plan);
  const pillarSummary = planPillarSummary(plan);
  const hiddenCatalogCount = Math.max(0, catalogLines.length - scaledLines.length);

  const ctaText =
    ctaLabel ??
    (isDiscovery
      ? "Try for $1"
      : typeof plan.trialDays === "number" && plan.trialDays > 0
        ? `Start ${plan.trialDays}-day free trial`
        : "Get started");

  const whatUsersLabel =
    effectiveUsers === 1 ? "WHAT 1 USER GETS" : `WHAT ${effectiveUsers} USERS GET`;

  return (
    <motion.div
      className={cn("h-full", disabled && "pointer-events-none opacity-60")}
      whileHover={!disabled ? { y: -2 } : undefined}
      transition={{ duration: 0.18 }}
    >
      <div
        className={cn(
          "relative flex h-full min-h-[680px] flex-col overflow-visible rounded-2xl border px-6 pb-5 pt-6 shadow-sm transition-all duration-200",
          selected
            ? "border-primary bg-gradient-to-b from-primary/10 via-background to-background shadow-[0_26px_70px_-48px_rgba(59,91,219,0.45)] ring-2 ring-primary/20"
            : isAdvanced
              ? "border-amber-200/80 bg-amber-50/40 dark:border-amber-500/30 dark:bg-amber-500/5"
              : mostPopular
                ? "border-primary/50 bg-card"
                : "border-border/70 bg-card hover:border-primary/35 hover:shadow-md",
          onSelect && !disabled && "cursor-pointer",
        )}
        role={onSelect ? "button" : undefined}
        tabIndex={onSelect && !disabled ? 0 : undefined}
        onClick={() => {
          if (!onSelect || disabled) return;
          onSelect();
        }}
        onKeyDown={(e) => {
          if (!onSelect || disabled) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onSelect();
          }
        }}
      >
        {mostPopular ? (
          <p className="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-primary bg-primary/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
            Most popular
          </p>
        ) : (
          <span
            aria-hidden
            className="pointer-events-none absolute left-1/2 top-0 z-10 h-6 w-28 -translate-x-1/2 -translate-y-1/2"
          />
        )}

        <div className="flex items-center gap-2">
          {(() => {
            const Icon = icon;
            return <Icon className="size-4 text-foreground" />;
          })()}
          <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground">
            {planFamilyLabel}
          </span>
        </div>

        <div className="mt-2">
          <h3 className="min-h-[1.75rem] text-lg font-semibold leading-tight text-foreground">
            {plan.name ?? "Plan"}
          </h3>
          <p className="mt-1 min-h-[4.5rem] line-clamp-3 text-sm leading-6 text-muted-foreground">
            {plan.description?.trim() || "Flexible plan for your team."}
          </p>
        </div>

        <div className="mt-4 min-h-[5.5rem]">
          <div className="flex flex-wrap items-end gap-2">
            <div className="flex items-end gap-1">
              <span className="text-4xl font-bold tracking-tight text-foreground">{amount}</span>
              {priceSuffix ? (
                <span className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {priceSuffix}
                </span>
              ) : null}
            </div>
            {hasOffer && listUnit !== null ? (
              <span className="mb-1 text-sm text-muted-foreground line-through">
                ${listUnit}/{billingCycle === "annual" ? "yr" : "mo"}
              </span>
            ) : null}
            {hasOffer ? (
              <span className="mb-1 rounded-md bg-rose-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                Offer
              </span>
            ) : null}
          </div>

          <div className="mt-2 min-h-[2.5rem] text-sm text-muted-foreground">
            <span className="whitespace-nowrap">{seatCapLabel}</span>
            {teamTotal !== null ? (
              <>
                <span className="mx-2">·</span>
                <span className="whitespace-nowrap">
                  ${teamTotal.toLocaleString()}/{billingCycle === "annual" ? "yr" : "mo"} total
                </span>
              </>
            ) : null}
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-border/60 bg-muted/30 p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            {whatUsersLabel}
          </p>
          <ul className="mt-3 space-y-2">
            {scaledLines.map((line) => (
              <li key={line} className="flex items-start gap-2.5">
                <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <Check className="size-2.5" strokeWidth={3} />
                </span>
                <span className="text-sm font-medium leading-5 text-foreground">{line}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="mt-4 rounded-xl border border-dashed border-border/60 px-4 py-3">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground">
            {pillarSummary.title}
          </p>
          <ul className="mt-2 space-y-1.5">
            {pillarSummary.items.map((item) => (
              <li key={item} className="text-sm text-foreground">
                {item}
              </li>
            ))}
            {pillarSummary.muted?.map((item) => (
              <li key={item} className="text-sm text-muted-foreground">
                {item}
              </li>
            ))}
          </ul>
        </div>

        <AnimatePresence initial={false}>
          {expanded ? (
            <motion.div
              key="expanded"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <ul className="mt-4 space-y-2 border-t border-border/60 pt-4">
                {catalogLines.map((line) => (
                  <li key={line} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-600">
                      <Check className="size-2.5" strokeWidth={3} />
                    </span>
                    <span className="text-sm leading-5 text-foreground">{line}</span>
                  </li>
                ))}
              </ul>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {hiddenCatalogCount > 0 || catalogLines.length > 0 ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setExpanded((v) => !v);
            }}
            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-primary hover:text-primary/80"
          >
            {expanded ? (
              <>
                Show less
                <ChevronDown className="size-3.5 rotate-180 transition-transform" />
              </>
            ) : (
              <>
                Show {hiddenCatalogCount > 0 ? hiddenCatalogCount : catalogLines.length} more
                <ChevronDown className="size-3.5" />
              </>
            )}
          </button>
        ) : (
          <p className="mt-3 min-h-[1rem]" aria-hidden />
        )}

        {promoLabel ? (
          <div className="mt-3 flex min-h-[1.5rem] items-center gap-1.5 text-sm text-muted-foreground">
            <Sparkles className="size-3.5 shrink-0 text-amber-500" />
            <span>{promoLabel}</span>
          </div>
        ) : (
          <div className="mt-3 min-h-[1.5rem]" aria-hidden />
        )}

        <div className="mt-auto pt-6">
          {href ? (
            <Link
              href={href}
              onClick={(e) => e.stopPropagation()}
              className={cn(
                "flex h-12 w-full items-center justify-center rounded-xl border px-4 text-sm font-semibold transition-all duration-200",
                selected
                  ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                  : mostPopular
                    ? "border-primary/50 bg-primary/10 text-primary hover:bg-primary/15"
                    : "border-border/70 bg-background text-foreground hover:border-primary/40",
              )}
            >
              <span className="whitespace-nowrap">{ctaText}</span>
              <ArrowUpRight className="ml-1.5 size-4" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onCtaClick?.();
              }}
              disabled={disabled}
              className={cn(
                "flex h-12 w-full items-center justify-center rounded-xl border px-4 text-sm font-semibold transition-all duration-200 disabled:opacity-60",
                selected
                  ? "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
                  : mostPopular
                    ? "border-primary/50 bg-primary/10 text-primary hover:bg-primary/15"
                    : "border-border/70 bg-background text-foreground hover:border-primary/40",
              )}
            >
              <span className="whitespace-nowrap">{ctaText}</span>
              <ArrowUpRight className="ml-1.5 size-4" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
