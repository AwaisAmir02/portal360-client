import type { Plan } from "@/lib/plans";
import { planListUnitPrice, planSaleUnitPrice } from "@/lib/onboarding-order";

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
  const saleUnit = planSaleUnitPrice(plan, billingCycle);
  const listUnit = planListUnitPrice(plan, billingCycle);
  const period = billingCycle === "annual" ? "/user/yr" : "/user/mo";

  if (saleUnit !== null && Number.isFinite(saleUnit)) {
    return {
      amount: `$${saleUnit}`,
      period,
      listUnit: listUnit !== null && listUnit > saleUnit ? listUnit : null,
      saleUnit,
    };
  }

  if (billingCycle === "annual" && typeof plan.annualPrice === "number") {
    return { amount: `$${plan.annualPrice}`, period, listUnit: null, saleUnit: plan.annualPrice };
  }
  if (typeof plan.monthlyPrice === "number") {
    return { amount: `$${plan.monthlyPrice}`, period, listUnit: null, saleUnit: plan.monthlyPrice };
  }
  const raw = plan.price ?? "—";
  const slash = raw.indexOf("/");
  if (slash >= 0) {
    return { amount: raw.slice(0, slash), period: raw.slice(slash), listUnit: null, saleUnit: null };
  }
  return { amount: raw, period: "", listUnit: null, saleUnit: null };
}

function formatResourceLimit(value: number | null | undefined): string {
  if (value === null) return "∞";
  if (typeof value === "number") return value.toLocaleString();
  return "—";
}

/** Top resource rows shown on marketing / get-started plan cards. */
export function planResourceFeatureLines(plan: Plan): string[] {
  const users =
    plan.userLimitMax === null
      ? "∞"
      : formatResourceLimit(plan.userLimitMax ?? plan.userLimitMin);
  const clients =
    plan.clientsLimit === null ? "∞" : formatResourceLimit(plan.clientsLimit);
  const portal = formatResourceLimit(plan.portalSeatsLimit);
  const contacts =
    plan.contactsLimit === null ? "∞" : formatResourceLimit(plan.contactsLimit);
  const mailboxes =
    plan.mailboxesLimit === null ? "∞" : formatResourceLimit(plan.mailboxesLimit);

  return [
    `${users} Maximum Users`,
    `${clients} Maximum Clients`,
    `${portal} Clients with Portal Access`,
    `${contacts} Maximum Contacts`,
    `${mailboxes} Mailboxes - M365/Gworkspace`,
  ];
}

function scaleLimit(
  value: number | null | undefined,
  users: number,
): string {
  if (value === null) return "Unlimited";
  if (typeof value !== "number" || value <= 0) return "None";
  return (value * users).toLocaleString();
}

/** Per-user scaled allowances for plan cards (matches marketing pricing). */
export function planScaledResourceLines(plan: Plan, users: number): string[] {
  const seats = Math.max(1, users);
  const clients =
    plan.clientsLimit === null
      ? "Unlimited clients"
      : `${formatResourceLimit(plan.clientsLimit)} clients`;
  const contacts = scaleLimit(plan.contactsLimit, seats);
  const portal = scaleLimit(plan.portalSeatsLimit, seats);
  const mailboxes = scaleLimit(plan.mailboxesLimit, seats);
  const storage = scaleLimit(plan.storageGbLimit, seats);
  const ai =
    plan.aiCreditsLimit === null
      ? "Unlimited AI credits"
      : typeof plan.aiCreditsLimit !== "number" || plan.aiCreditsLimit <= 0
        ? "No AI credits"
        : `${scaleLimit(plan.aiCreditsLimit, seats)} AI credits`;

  return [
    clients,
    `${contacts} contacts`,
    `${portal} portal seats`,
    `${storage} GB storage`,
    ai,
  ];
}

function formatCatalogFeatureLine(row: {
  displayName: string;
  value: string;
}): string | null {
  const value = row.value.trim();
  if (!value || /^no$/i.test(value) || value === "0") return null;
  if (/^yes$/i.test(value)) return row.displayName;
  if (/coming soon/i.test(value)) return `${row.displayName} — Coming Soon`;
  if (/^all$/i.test(value)) return `${row.displayName} — All`;
  if (/xero only/i.test(value)) return `${row.displayName} — Xero Only`;
  return `${value} ${row.displayName}`;
}

/** Full catalog rows for expanded “show more”. */
export function planCatalogFeatureLines(plan: Plan): string[] {
  const rows = plan.catalogFeatures ?? [];
  return rows
    .map((row) => formatCatalogFeatureLine(row))
    .filter((line): line is string => Boolean(line));
}

export function planPillarSummary(plan: Plan): {
  title: string;
  items: string[];
  muted?: string[];
} {
  const family = (plan.family ?? "").toLowerCase();
  const integrations = (plan.includedIntegrations ?? []).join(", ") || "Integrations";
  if (family === "discovery") {
    return {
      title: "Pillars included",
      items: ["Productivity", "CRM", "File Centre", `${integrations} Marketplace`],
      muted: ["No AI", "No Comms Centre"],
    };
  }
  if (family === "starter") {
    return {
      title: "All 6 pillars unlocked",
      items: ["Full Comms Centre", "AI Automation", "Marketplace integrations"],
    };
  }
  if (family === "professional") {
    return {
      title: "All 6 pillars + extras",
      items: ["Consolidated reporting", "More mailboxes per user", "3× AI throughput"],
    };
  }
  return {
    title: "All 6 pillars, no ceilings",
    items: ["Unlimited mailboxes, workspaces, worksheets", "6× AI throughput"],
  };
}

export function planPromoOfferLabel(
  plan: Plan,
  billingCycle: "monthly" | "annual",
): string | null {
  const sale = planSaleUnitPrice(plan, billingCycle);
  if (sale === null || !plan.discountPeriod || plan.discountPeriod === "forever") return null;
  const months =
    plan.discountPeriod === "6_months"
      ? 6
      : plan.discountPeriod === "3_months"
        ? 3
        : null;
  if (!months) return null;
  const unit = billingCycle === "annual" ? "yr" : "mo";
  return `$${sale}/${unit} for ${months} months`;
}

export function pickRecommendedPlan(displayPlans: Plan[], requestedUsers: number) {
  return (
    displayPlans.find((plan) => planSupportsUsers(plan, requestedUsers)) ??
    displayPlans[displayPlans.length - 1] ??
    null
  );
}
