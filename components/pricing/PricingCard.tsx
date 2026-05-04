"use client";

import type { Plan } from "@/lib/plans";
import { motion } from "framer-motion";
import { Check, Sparkles, Zap } from "lucide-react";
import { cn } from "@/lib/utils";

/* Brand tokens */
const PURPLE       = "#8B5CF6";
const AMBER_ORANGE = "#FBAF1A";
const COOL_DARK    = "#1F2937";
const ROYAL_BLUE   = "#3A67EC";

export function PricingCard({
  plan,
  mostPopular,
  selected,
  onSelect,
  ctaLabel = "Select plan",
  ctaHref,
  ctaDisabled,
  billingCycle = "monthly",
  addonCount,
  billingLocked,
}: {
  plan: Plan;
  mostPopular?: boolean;
  selected?: boolean;
  onSelect?: (planId: string) => void;
  ctaLabel?: string;
  ctaHref?: string;
  ctaDisabled?: boolean;
  billingCycle?: "monthly" | "annual";
  addonCount?: number;
  billingLocked?: boolean;
}) {
  const features = plan.features ?? [];
  const addons   = plan.addons   ?? [];
  const hasAddons = typeof addonCount === "number" ? addonCount > 0 : addons.length > 0;

  const displayPrice = (() => {
    if (billingCycle === "annual") {
      if (typeof plan.annualPrice === "number" && Number.isFinite(plan.annualPrice))
        return { amount: `${plan.annualPrice}`, period: "/yr" };
    }
    if (typeof plan.monthlyPrice === "number" && Number.isFinite(plan.monthlyPrice))
      return { amount: `${plan.monthlyPrice}`, period: "/mo" };
    return { amount: plan.price ?? "Custom", period: "" };
  })();

  const handleCta = () => {
    if (ctaDisabled) return;
    if (ctaHref) window.location.href = ctaHref;
    else onSelect?.(plan.id);
  };

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.22, ease: "easeOut" }}
      className="h-full"
    >
      <div
        className={cn(
          "relative flex h-full flex-col overflow-hidden rounded-2xl border transition-shadow duration-300",
          mostPopular
            /* Royal Blue card body + Amber Orange border/ring */
            ? "shadow-2xl"
            : "border-border bg-card shadow-sm hover:shadow-md",
        )}
        style={mostPopular ? {
          background: `linear-gradient(145deg, ${PURPLE} 0%, #a78bfa 50%, #ffffff 100%)`,
          borderColor: PURPLE,
          boxShadow: `0 20px 60px ${PURPLE}40`,
          outline: `2px solid ${PURPLE}60`,
          outlineOffset: "0px",
        } : undefined}
      >
        {/* Glow orbs on highlighted card */}
        {mostPopular && (
          <>
            <div className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full blur-3xl"
              style={{ backgroundColor: `${PURPLE}30` }} />
            <div className="pointer-events-none absolute -bottom-16 -right-16 h-48 w-48 rounded-full blur-3xl"
              style={{ backgroundColor: "rgba(167,139,250,0.2)" }} />
          </>
        )}

        {/* ── Most Popular banner — Amber Orange ── */}
        {mostPopular && (
          <div
            className="relative flex items-center justify-center gap-1.5 py-2 text-xs font-semibold"
            style={{ background: `linear-gradient(90deg, ${PURPLE}, #a78bfa)`, color: "#ffffff" }}
          >
            <Sparkles className="size-3.5" />
            Most Popular
          </div>
        )}

        <div className="relative flex flex-1 flex-col p-6">

          {/* Plan name + description */}
          <div className="mb-5">
            <div className="flex items-center gap-2">
              {mostPopular && (
                <div
                  className="flex h-6 w-6 items-center justify-center rounded-md"
                  style={{ backgroundColor: PURPLE }}
                >
                  <Zap className="size-3.5 text-white" />
                </div>
              )}
              <p className={cn(
                "text-base font-semibold",
                mostPopular ? "text-white" : "text-foreground",
              )}>
                {plan.name ?? "Plan"}
              </p>
            </div>
            {plan.description && (
              <p className={cn(
                "mt-1 text-sm",
                mostPopular ? "text-white/70" : "text-muted-foreground",
              )}>
                {plan.description}
              </p>
            )}
          </div>

          {/* Price */}
          <div
            className="mb-6 border-b pb-6"
            style={mostPopular ? { borderColor: "rgba(255,255,255,0.2)" } : undefined}
          >
            <div className="flex items-end gap-1">
              <span className={cn(
                "text-5xl font-bold tracking-tight",
                mostPopular ? "text-white" : "text-foreground",
              )}>
                {displayPrice.amount}
              </span>
              {displayPrice.period && (
                <span className={cn(
                  "mb-1.5 text-base",
                  mostPopular ? "text-white/60" : "text-muted-foreground",
                )}>
                  {displayPrice.period}
                </span>
              )}
            </div>
            {hasAddons && (
              <p className={cn(
                "mt-1.5 text-xs",
                mostPopular ? "text-white/50" : "text-muted-foreground",
              )}>
                Add-ons available
              </p>
            )}
          </div>

          {/* Features */}
          <ul className="flex flex-1 flex-col gap-3">
            {features.slice(0, 6).map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <div
                  className={
                    mostPopular
                      ? "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full"
                      : "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground"
                  }
                  style={mostPopular
                    ? { backgroundColor: PURPLE, color: "#ffffff" }
                    : undefined}
                >
                  <Check className="size-2.5" strokeWidth={3} />
                </div>
                <span className={cn(
                  "text-sm",
                  mostPopular ? "text-white" : "text-foreground",
                )}>
                  {f}
                </span>
              </li>
            ))}
            {!features.length && (
              <li className={cn(
                "text-sm",
                mostPopular ? "text-white/50" : "text-muted-foreground",
              )}>
                Feature details coming soon.
              </li>
            )}
          </ul>

          {/* CTA */}
          <div className="mt-8">
            {billingLocked ? (
              <button
                disabled
                className="w-full cursor-not-allowed rounded-xl px-4 py-3 text-sm font-semibold opacity-50"
                style={mostPopular
                  ? { background: `linear-gradient(135deg, ${PURPLE} 0%, ${ROYAL_BLUE} 100%)`, color: "#ffffff" }
                  : { backgroundColor: "var(--muted)", color: "var(--foreground)" }}
              >
                {ctaLabel}
              </button>
            ) : mostPopular ? (
              /* Highlighted card CTA — purple gradient */
              <button
                disabled={ctaDisabled}
                onClick={handleCta}
                className="w-full rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg transition-all duration-200 disabled:opacity-50"
                style={{ background: `linear-gradient(135deg, ${PURPLE} 0%, ${ROYAL_BLUE} 100%)`, boxShadow: `0 4px 20px ${PURPLE}50` }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.opacity = "0.9";
                  (e.currentTarget as HTMLButtonElement).style.transform = "scale(1.02)";
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLButtonElement).style.opacity = "1";
                  (e.currentTarget as HTMLButtonElement).style.transform = "scale(1)";
                }}
              >
                {selected ? "Selected" : ctaLabel}
              </button>
            ) : (
              /* Regular card CTA — Royal Blue text, fills Royal Blue on hover */
              <button
                disabled={ctaDisabled}
                onClick={handleCta}
                className="group w-full rounded-xl border px-4 py-3 text-sm font-semibold transition-all duration-200 disabled:opacity-50"
                style={{
                  borderColor: ROYAL_BLUE,
                  color: ROYAL_BLUE,
                  backgroundColor: "transparent",
                }}
                onMouseEnter={(e) => {
                  const btn = e.currentTarget as HTMLButtonElement;
                  btn.style.backgroundColor = ROYAL_BLUE;
                  btn.style.color = "#ffffff";
                  btn.style.boxShadow = `0 4px 16px ${ROYAL_BLUE}40`;
                }}
                onMouseLeave={(e) => {
                  const btn = e.currentTarget as HTMLButtonElement;
                  btn.style.backgroundColor = "transparent";
                  btn.style.color = ROYAL_BLUE;
                  btn.style.boxShadow = "none";
                }}
              >
                {selected ? "Selected" : ctaLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
