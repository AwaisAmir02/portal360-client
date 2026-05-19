import type { Plan } from "@/lib/plans";

const PLAN_FAMILIES = ["discovery", "starter", "professional", "advanced"] as const;

export function userCapacityLabel(plan: Plan | null) {
  if (!plan) return "Custom";
  if (plan.userLimitMax === null) return "Unlimited users";
  if (typeof plan.userLimitMax === "number" && typeof plan.userLimitMin === "number") {
    if (plan.userLimitMin === plan.userLimitMax) {
      return `${plan.userLimitMax} user${plan.userLimitMax === 1 ? "" : "s"}`;
    }
    return `${plan.userLimitMin}-${plan.userLimitMax} users`;
  }
  if (typeof plan.userLimitMax === "number") {
    return `Up to ${plan.userLimitMax} users`;
  }
  return "Flexible users";
}

export function userCapacityBadge(plan: Plan | null) {
  const label = userCapacityLabel(plan);
  if (label === "Unlimited users") return "Unlimited users";
  const match = label.match(/^(\d+)\s+user/);
  if (match) return `${match[1]} user${match[1] === "1" ? "" : "s"}`;
  if (label.includes("-")) return label.replace(" users", "").toUpperCase() + " USERS";
  return label.toUpperCase();
}

export function worksheetsLabel(plan: Plan | null) {
  if (!plan) return "Flexible";
  if (plan.worksheetsLimit === null) return "Unlimited";
  if (typeof plan.worksheetsLimit === "number") return `${plan.worksheetsLimit}`;
  return "Flexible";
}

export function planSupportsUsers(plan: Plan, requestedUsers: number) {
  if (plan.userLimitMax === null) return true;
  if (typeof plan.userLimitMax !== "number") return false;
  return requestedUsers <= plan.userLimitMax;
}

export function getDisplayPlans(plans: Plan[], billingCycle: "monthly" | "annual"): Plan[] {
  return PLAN_FAMILIES.map((family) => {
    if (family === "discovery") {
      return plans.find((p) => p.family === family) ?? null;
    }
    const exactCode = billingCycle === "annual" ? `${family}_yearly` : `${family}_monthly`;
    return (
      plans.find((p) => p.code === exactCode) ??
      plans.find((p) => p.family === family && p.billingInterval === billingCycle) ??
      plans.find((p) => p.family === family) ??
      null
    );
  }).filter(Boolean) as Plan[];
}

export function formatPlanPrice(plan: Plan, billingCycle: "monthly" | "annual") {
  if (billingCycle === "annual" && typeof plan.annualPrice === "number") {
    return { amount: `$${plan.annualPrice}`, period: "/yr" };
  }
  if (typeof plan.monthlyPrice === "number") {
    return { amount: `$${plan.monthlyPrice}`, period: "/mo" };
  }
  const raw = plan.price ?? "—";
  const slash = raw.indexOf("/");
  if (slash >= 0) {
    return { amount: raw.slice(0, slash), period: raw.slice(slash) };
  }
  return { amount: raw, period: "" };
}

export function pickRecommendedPlan(displayPlans: Plan[], requestedUsers: number) {
  return (
    displayPlans.find((plan) => planSupportsUsers(plan, requestedUsers)) ??
    displayPlans[displayPlans.length - 1] ??
    null
  );
}
