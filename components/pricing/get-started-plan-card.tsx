"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  Crown,
  FlaskConical,
  Rocket,
  UsersRound,
} from "lucide-react";

import { formatPlanPrice } from "@/lib/plan-display";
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
  const { amount, period } = formatPlanPrice(plan, billingCycle);
  const isDiscovery = plan.family === "discovery";
  const priceSuffix = period ? period.replace(/^\/?/, "/user/") : undefined;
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
    headlineAmount !== null && effectiveUsers !== null
      ? headlineAmount * effectiveUsers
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

  const planFamilyLabel = (() => {
    const base = (plan.family ?? plan.name ?? "Plan").toString().trim();
    if (!base) return "PLAN";
    return base.toUpperCase();
  })();

  const icon = (() => {
    if ((plan.family ?? "").toLowerCase() === "discovery") return FlaskConical;
    if ((plan.family ?? "").toLowerCase() === "starter") return Rocket;
    if ((plan.family ?? "").toLowerCase() === "professional") return UsersRound;
    if ((plan.family ?? "").toLowerCase() === "advanced") return Crown;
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

  const allowTotalsHeader = (() => {
    const n = typeof effectiveUsers === "number" && effectiveUsers > 0 ? effectiveUsers : 1;
    if (n === 1) return "WHAT 1 USER GETS";
    return `WHAT ${n} USERS GET`;
  })();

  const parseCount = (raw: string) => {
    const s = raw.trim();
    if (!s) return null;
    if (/unlimited/i.test(s)) return { kind: "unlimited" as const };
    if (/^(no|none|0)\b/i.test(s)) return { kind: "none" as const };
    const cleaned = s.replace(/,/g, "").replace(/\/\s*user\b/gi, "").replace(/\bper\s+user\b/gi, "");
    const m = cleaned.match(/(\d+(?:\.\d+)?)\s*(k|m|gb|tb)?\b/i);
    if (!m) return null;
    const base = Number(m[1]);
    if (!Number.isFinite(base)) return null;
    const suffix = (m[2] ?? "").toLowerCase();
    if (suffix === "k") return { kind: "number" as const, value: Math.round(base * 1000), unit: "" };
    if (suffix === "m") return { kind: "number" as const, value: Math.round(base * 1_000_000), unit: "" };
    if (suffix === "gb") return { kind: "number" as const, value: base, unit: "GB" };
    if (suffix === "tb") return { kind: "number" as const, value: base, unit: "TB" };
    return { kind: "number" as const, value: base, unit: "" };
  };

  const formatCount = (value: number, unit?: string) => {
    const u = unit?.trim() ? ` ${unit}` : "";
    if (Number.isInteger(value)) return `${value.toLocaleString()}${u}`;
    return `${value}${u}`;
  };

  const getFeatureValue = (keys: RegExp[]) => {
    const list = plan.features ?? [];
    const hit =
      list.find((f) => keys.some((k) => k.test(f))) ??
      list.find((f) => keys.some((k) => k.test(normalizeIncludedFeatureLabel(f))));
    if (!hit) return null;
    const text = normalizeIncludedFeatureLabel(hit);
    const colon = text.indexOf(":");
    if (colon >= 0) return text.slice(colon + 1).trim();
    return text;
  };

  const scaleNumber = (parsed: ReturnType<typeof parseCount>, factor: number) => {
    if (!parsed) return null;
    if (parsed.kind === "unlimited" || parsed.kind === "none") return parsed;
    return { ...parsed, value: parsed.value * factor };
  };

  const usersForTotals = typeof effectiveUsers === "number" && effectiveUsers > 0 ? effectiveUsers : 1;

  const clientsTotal = (() => {
    const perUser = plan.clientsLimit;
    if (perUser === null) return "Unlimited clients";
    if (typeof perUser === "number") {
      if (perUser <= 0) return "No clients";
      return `${formatCount(perUser * usersForTotals)} clients`;
    }
    const raw = getFeatureValue([/\bclients?\b/i]);
    if (!raw) return null;
    const parsed = parseCount(raw);
    if (!parsed) return null;
    if (parsed.kind === "none") return "No clients";
    if (parsed.kind === "unlimited") return "Unlimited clients";
    const total = scaleNumber(parsed, usersForTotals);
    if (!total || total.kind !== "number") return null;
    return `${formatCount(total.value)} clients`;
  })();

  const contactsTotal = (() => {
    const perUser = plan.contactsLimit;
    if (perUser === null) return "Unlimited contacts";
    if (typeof perUser === "number") {
      if (perUser <= 0) return "No contacts";
      return `${formatCount(perUser * usersForTotals)} contacts`;
    }
    const raw = getFeatureValue([/\bcontacts?\b/i]);
    if (!raw) return null;
    const parsed = parseCount(raw);
    if (!parsed) return null;
    if (parsed.kind === "none") return "No contacts";
    if (parsed.kind === "unlimited") return "Unlimited contacts";
    const total = scaleNumber(parsed, usersForTotals);
    if (!total || total.kind !== "number") return null;
    return `${formatCount(total.value)} contacts`;
  })();

  const mailboxesTotal = (() => {
    const perUser = plan.mailboxesLimit;
    if (perUser === null) return "Unlimited mailboxes";
    if (typeof perUser === "number") {
      if (perUser <= 0) return "No mailboxes";
      const n = perUser * usersForTotals;
      return `${formatCount(n)} mailbox${n === 1 ? "" : "es"}`;
    }
    const raw = getFeatureValue([/\bmailboxes?\b/i, /\bmailbox\b/i]);
    if (!raw) return null;
    const parsed = parseCount(raw);
    if (!parsed) return null;
    if (parsed.kind === "none") return "No mailboxes";
    if (parsed.kind === "unlimited") return "Unlimited mailboxes";
    const total = scaleNumber(parsed, usersForTotals);
    if (!total || total.kind !== "number") return null;
    const n = total.value;
    return `${formatCount(n)} mailbox${n === 1 ? "" : "es"}`;
  })();

  const storageTotal = (() => {
    const perUser = plan.storageGbLimit;
    if (perUser === null) return "Unlimited storage";
    if (typeof perUser === "number") {
      if (perUser <= 0) return "No storage";
      return `${formatCount(perUser * usersForTotals, "GB")} storage`;
    }
    const raw = getFeatureValue([/\bstorage\b/i]);
    if (!raw) return null;
    const parsed = parseCount(raw);
    if (!parsed) return null;
    if (parsed.kind === "none") return "No storage";
    if (parsed.kind === "unlimited") return "Unlimited storage";
    const total = scaleNumber(parsed, usersForTotals);
    if (!total || total.kind !== "number") return null;
    return `${formatCount(total.value, total.unit)} storage`;
  })();

  const aiCreditsTotal = (() => {
    const perUser = plan.aiCreditsLimit;
    if (perUser === null) return "Unlimited AI credits";
    if (typeof perUser === "number") {
      if (perUser <= 0) return "No AI credits";
      return `${formatCount(perUser * usersForTotals)} AI credits`;
    }
    const raw = getFeatureValue([/\bai\b/i, /\bcredits?\b/i]);
    if (!raw) return null;
    const parsed = parseCount(raw);
    if (!parsed) return null;
    if (parsed.kind === "none") return "No AI credits";
    if (parsed.kind === "unlimited") return "Unlimited AI credits";
    const total = scaleNumber(parsed, usersForTotals);
    if (!total || total.kind !== "number") return null;
    return `${formatCount(total.value)} AI credits`;
  })();

  const portalSeats = (() => {
    const perUser = plan.portalSeatsLimit;
    if (perUser === null) return "Unlimited portal seats";
    if (typeof perUser === "number") {
      if (perUser <= 0) return "No portal seats";
      const n = perUser * usersForTotals;
      return `${formatCount(n)} portal seat${n === 1 ? "" : "s"}`;
    }
    const raw = getFeatureValue([/\bportal\s+seats?\b/i, /\bseats?\b/i]);
    if (!raw) return null;
    const parsed = parseCount(raw);
    if (!parsed) return null;
    if (parsed.kind === "none") return "No portal seats";
    if (parsed.kind === "unlimited") return "Unlimited portal seats";
    if (parsed.kind !== "number") return null;
    const n = parsed.value;
    return `${formatCount(n)} portal seat${n === 1 ? "" : "s"}`;
  })();

  const allowanceLines = [
    clientsTotal,
    contactsTotal,
    mailboxesTotal,
    portalSeats,
    storageTotal,
    aiCreditsTotal,
  ].filter((v): v is string => Boolean(v));

  const fallbackAllowanceLines =
    allowanceLines.length > 0
      ? allowanceLines
      : (plan.features ?? [])
          .map(normalizeIncludedFeatureLabel)
          .filter(Boolean)
          .slice(0, 5);

  const ctaText =
    ctaLabel ??
    (isDiscovery
      ? "Try for $1"
      : typeof plan.trialDays === "number" && plan.trialDays > 0
        ? `Start ${plan.trialDays}-day free trial`
        : "Get started");

  const hasDiscount =
    typeof plan.discountPercentage === "number" && Number.isFinite(plan.discountPercentage) && plan.discountPercentage > 0;
  const oldPrice =
    hasDiscount && headlineAmount !== null
      ? Math.round(headlineAmount / (1 - plan.discountPercentage! / 100))
      : null;

  return (
    <motion.div
      className={cn("h-full", disabled && "pointer-events-none opacity-60")}
      whileHover={!disabled ? { y: -4 } : undefined}
      transition={{ duration: 0.18 }}
    >
      <div
        className={cn(
          "relative flex h-full flex-col overflow-visible rounded-2xl border px-6 pb-5 pt-6 shadow-sm transition-all duration-200",
          selected
            ? "border-blue-600 bg-gradient-to-b from-blue-500/10 via-background to-background shadow-[0_26px_70px_-48px_rgba(37,99,235,0.55)] ring-2 ring-blue-500/25"
            : mostPopular
              ? "border-blue-500/60 bg-card"
              : "border-border/70 hover:border-blue-500/40 hover:shadow-md",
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
          <div className="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full border border-blue-500 bg-blue-50 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-blue-700">
            Most popular
          </div>
        ) : null}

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
          <h3 className="text-lg font-semibold text-foreground">{plan.name ?? "Plan"}</h3>
          <p className="mt-1 min-h-10 text-sm text-muted-foreground">
            {plan.description ?? " "}
          </p>
        </div>

        <div className="mt-4">
          <div className="flex items-end gap-2">
            <div className="flex items-end gap-1">
              <span className="text-4xl font-bold tracking-tight text-foreground">{amount}</span>
              {priceSuffix ? (
                <span className="mb-1 text-xs text-muted-foreground">{priceSuffix}</span>
              ) : null}
            </div>
            {oldPrice !== null ? (
              <span className="mb-1 text-sm text-muted-foreground line-through">${oldPrice}</span>
            ) : null}
          </div>

          <div className="mt-2 text-sm text-muted-foreground">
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

        <div className="mt-5 rounded-xl bg-muted/50 px-4 py-4">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {allowTotalsHeader}
          </p>
          <div className="mt-3 space-y-1.5">
            {fallbackAllowanceLines.slice(0, 5).map((line) => (
              <div key={line} className="text-sm font-semibold text-foreground">
                {line}
              </div>
            ))}
          </div>
        </div>

        <div className="mt-5">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {isDiscovery
              ? "PILLARS INCLUDED"
              : (plan.family ?? "").toLowerCase() === "advanced"
                ? "ALL 6 PILLARS, NO CEILINGS"
                : (plan.family ?? "").toLowerCase() === "professional"
                  ? "ALL 6 PILLARS + EXTRAS"
                  : "ALL 6 PILLARS UNLOCKED"}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {isDiscovery
              ? "Start simple, upgrade anytime."
              : (plan.family ?? "").toLowerCase() === "advanced"
                ? "Unlimited limits for larger practices."
                : (plan.family ?? "").toLowerCase() === "professional"
                  ? "More allowances, more throughput."
                  : "Everything you need to get moving fast."}
          </p>
        </div>

        <div className="mt-auto pt-6">
          {href ? (
            <Link
              href={href}
              onClick={(e) => e.stopPropagation()}
              className={cn(
                "flex h-12 w-full items-center justify-center rounded-xl border px-4 text-sm font-semibold transition-all duration-200",
                selected
                  ? "border-blue-600 bg-blue-600 text-white hover:bg-blue-600/90"
                  : mostPopular
                    ? "border-blue-500/50 bg-blue-50 text-blue-700 hover:bg-blue-50/70 dark:bg-blue-500/10 dark:text-blue-200"
                    : "border-border/70 bg-background text-foreground hover:border-blue-500/40",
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
                  ? "border-blue-600 bg-blue-600 text-white hover:bg-blue-600/90"
                  : mostPopular
                    ? "border-blue-500/50 bg-blue-50 text-blue-700 hover:bg-blue-50/70 dark:bg-blue-500/10 dark:text-blue-200"
                    : "border-border/70 bg-background text-foreground hover:border-blue-500/40",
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
