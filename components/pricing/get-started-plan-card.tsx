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
  href: string;
};

export function GetStartedPlanCard({
  plan,
  billingCycle,
  isRecommended = false,
  supportsUsers = true,
  href,
}: GetStartedPlanCardProps) {
  const { amount, period } = formatPlanPrice(plan, billingCycle);
  const integrations = plan.includedIntegrations ?? ["Xero"];

  return (
    <motion.div whileHover={{ y: -4 }} transition={{ duration: 0.18 }}>
      <Link
        href={href}
        className={cn(
          "group relative flex h-full flex-col overflow-hidden rounded-[1.9rem] border p-6 text-left transition-all duration-200",
          isRecommended
            ? "border-primary/40 bg-primary/5 shadow-[0_28px_80px_-42px_rgba(59,130,246,0.35)]"
            : "border-border/70 bg-card/95 shadow-sm hover:border-primary/30 hover:shadow-md",
        )}
      >
        <div
          className={cn(
            "pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b opacity-80",
            isRecommended ? "from-primary/10 to-transparent" : "from-muted/40 to-transparent",
          )}
        />
        <div className="flex items-start justify-between gap-3">
          <span
            className={cn(
              "relative inline-flex items-center rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.24em]",
              isRecommended ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
            )}
          >
            {userCapacityLabel(plan)}
          </span>
          {isRecommended ? (
            <span className="rounded-full bg-foreground px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-background">
              Best fit
            </span>
          ) : null}
        </div>

        <div className="relative mt-6">
          <p className="text-xl font-bold text-foreground">{plan.name}</p>
          <p className="mt-2 min-h-12 text-sm leading-6 text-muted-foreground">{plan.description}</p>
        </div>

        <div className="mt-6">
          <div className="flex items-end gap-1">
            <span className="text-4xl font-bold tracking-tight text-foreground">{amount}</span>
            {period ? (
              <span className="mb-1 text-xs text-muted-foreground">{period}</span>
            ) : null}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            {plan.trialDays
              ? `${plan.trialDays}-day trial, then monthly auto billing`
              : "Starts billing immediately"}
          </p>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-muted/50 px-3 py-3">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em]">
              <Files className="size-3.5" />
              Worksheets
            </div>
            <p className="mt-2 text-lg font-semibold">{worksheetsLabel(plan)}</p>
          </div>
          <div className="rounded-xl bg-muted/50 px-3 py-3">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.2em]">
              <Users className="size-3.5" />
              Seats
            </div>
            <p className="mt-2 text-lg font-semibold">{userCapacityLabel(plan)}</p>
          </div>
        </div>

        <div className="mt-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            Included features
          </p>
          <div className="mt-3 space-y-2">
            {(plan.features ?? []).slice(0, 5).map((feature) => (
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

        <div className="mt-4 flex flex-wrap gap-2">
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
            "mt-7 rounded-2xl px-4 py-3.5 text-center text-sm font-semibold transition-all duration-200",
            supportsUsers ? "bg-primary text-primary-foreground" : "bg-muted text-foreground",
          )}
        >
          {supportsUsers ? "Get started" : "Still available"}
        </div>
      </Link>
    </motion.div>
  );
}
