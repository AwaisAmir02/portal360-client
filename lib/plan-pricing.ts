import type { Plan } from "@/lib/plans";

/** Per-user unit price for the selected billing cycle (AUD dollars). */
export function perUserPlanUnitPrice(
  plan: Plan | null | undefined,
  billingCycle: "monthly" | "annual",
): number | null {
  if (!plan) return null;
  if (
    billingCycle === "annual" &&
    typeof plan.promoUnitPriceAnnual === "number" &&
    plan.promoUnitPriceAnnual > 0
  ) {
    return plan.promoUnitPriceAnnual;
  }
  if (
    billingCycle === "monthly" &&
    typeof plan.promoUnitPriceMonthly === "number" &&
    plan.promoUnitPriceMonthly > 0
  ) {
    return plan.promoUnitPriceMonthly;
  }
  if (billingCycle === "annual" && typeof plan.annualPrice === "number") {
    return plan.annualPrice;
  }
  if (typeof plan.monthlyPrice === "number") return plan.monthlyPrice;
  return null;
}

/** Total = unit price × licensed seats (e.g. $20 × 5 users = $100/mo). */
export function calculatePerUserPlanTotal(
  plan: Plan | null | undefined,
  billingCycle: "monthly" | "annual",
  userCount: number,
): number | null {
  const unit = perUserPlanUnitPrice(plan, billingCycle);
  const seats = Math.max(1, Math.floor(userCount));
  if (unit === null || !Number.isFinite(unit)) return null;
  return unit * seats;
}

export function formatPerUserPlanTotal(
  plan: Plan | null | undefined,
  billingCycle: "monthly" | "annual",
  userCount: number,
): string | null {
  const total = calculatePerUserPlanTotal(plan, billingCycle, userCount);
  if (total === null) return null;
  const period = billingCycle === "annual" ? "/yr" : "/mo";
  return `$${total.toLocaleString()}${period} total`;
}
