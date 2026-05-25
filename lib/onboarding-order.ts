import type { Plan } from "@/lib/plans";
import { perUserPlanUnitPrice } from "@/lib/plan-pricing";

export const TEAM_SIZE_MARKS = [1, 5, 10, 15, 20, 25] as const;
export const DEFAULT_GST_PERCENT = 10;

export function snapTeamSize(value: number): number {
  const clamped = Math.max(1, Math.min(25, Math.round(value)));
  let nearest: number = TEAM_SIZE_MARKS[0]!;
  let best = Math.abs(clamped - nearest);
  for (const mark of TEAM_SIZE_MARKS) {
    const d = Math.abs(clamped - mark);
    if (d < best) {
      best = d;
      nearest = mark;
    }
  }
  return nearest;
}

/** Discrete team-size marks allowed for a plan cap (null/unlimited → 25). */
export function teamSizeMarks(maxUsers?: number | null): readonly number[] {
  const cap =
    maxUsers === null || maxUsers === undefined
      ? 25
      : Math.min(25, Math.max(1, maxUsers));
  return TEAM_SIZE_MARKS.filter((mark) => mark <= cap);
}

/** Step up/down across discrete team-size marks (not raw ±1). */
export function stepTeamSize(
  current: number,
  direction: -1 | 1,
  maxUsers?: number | null,
): number {
  const marks = teamSizeMarks(maxUsers);
  if (!marks.length) return snapTeamSize(current);

  const snapped = snapTeamSize(current);
  let idx = marks.indexOf(snapped);
  if (idx < 0) {
    idx = marks.findIndex((mark) => mark >= snapped);
    if (idx < 0) idx = marks.length - 1;
  }

  const nextIdx = Math.max(0, Math.min(marks.length - 1, idx + direction));
  return marks[nextIdx] ?? snapped;
}

/** List / strikethrough per-user price (admin: launchPrice). */
export function planListUnitPrice(
  plan: Plan | null | undefined,
  billingCycle: "monthly" | "annual",
): number | null {
  if (!plan) return null;
  if (billingCycle === "annual") {
    const launch = plan.launchPriceAnnual;
    const base = plan.annualPrice;
    if (typeof launch === "number" && launch > 0) return launch;
    if (typeof base === "number") return base;
    return null;
  }
  const launch = plan.launchPriceMonthly;
  const base = plan.monthlyPrice;
  if (typeof launch === "number" && launch > 0) return launch;
  if (typeof base === "number") return base;
  return null;
}

/** Actual per-user sale price (admin: monthlyPrice or promoUnitPrice). */
export function planSaleUnitPrice(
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
  return perUserPlanUnitPrice(plan, billingCycle);
}

export type OnboardingOrderSummary = {
  seats: number;
  listUnitPrice: number;
  saleUnitPrice: number;
  listSubtotal: number;
  planSubtotal: number;
  savingTotal: number;
  gstPercent: number;
  gstAmount: number;
  total: number;
  currency: string;
  periodLabel: string;
};

export function calculateOnboardingOrderSummary(
  plan: Plan | null | undefined,
  billingCycle: "monthly" | "annual",
  seats: number,
): OnboardingOrderSummary | null {
  const saleUnit = planSaleUnitPrice(plan, billingCycle);
  if (saleUnit === null || !Number.isFinite(saleUnit)) return null;

  const listUnitRaw = planListUnitPrice(plan, billingCycle);
  const listUnit = Math.max(listUnitRaw ?? saleUnit, saleUnit);
  const seatCount = Math.max(1, Math.floor(seats));
  const listSubtotal = listUnit * seatCount;
  const planSubtotal = saleUnit * seatCount;
  const savingTotal = Math.max(0, listSubtotal - planSubtotal);
  const gstPercent =
    typeof plan?.gstPercent === "number" && plan.gstPercent >= 0
      ? plan.gstPercent
      : DEFAULT_GST_PERCENT;
  const gstAmount = Math.round(planSubtotal * (gstPercent / 100) * 100) / 100;
  const total = Math.round((planSubtotal + gstAmount) * 100) / 100;

  return {
    seats: seatCount,
    listUnitPrice: listUnit,
    saleUnitPrice: saleUnit,
    listSubtotal,
    planSubtotal,
    savingTotal,
    gstPercent,
    gstAmount,
    total,
    currency: plan?.currency ?? "AUD",
    periodLabel: billingCycle === "annual" ? "YEAR" : "MONTH",
  };
}

export function formatMoneyAud(amount: number): string {
  return `$${amount.toLocaleString(undefined, {
    minimumFractionDigits: amount % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}
