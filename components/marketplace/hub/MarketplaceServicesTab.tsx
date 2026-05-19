"use client";

import { useState } from "react";
import { Check, Info, ArrowRight, Sparkles, Building2, User } from "lucide-react";
import { cn } from "@/lib/utils";

export interface MarketplaceService {
  id: string;
  name: string;
  provider: string;
  logo: { bg: string; initials: string };
  accent: string;
  category: "B2B" | "B2C";
  description: string;
  features: string[];
  pricing: string;
  comingSoon?: boolean;
}

// Initial services catalog - structured to easily append more items later
export const MARKETPLACE_SERVICES: MarketplaceService[] = [
  {
    id: "xero-service",
    name: "Xero Bookkeeping & Advisory",
    provider: "Portal360 Premium Partner",
    logo: { bg: "#0078C1", initials: "XS" },
    accent: "from-sky-500/15 to-blue-600/5 dark:from-sky-500/10 dark:to-blue-900/10",
    category: "B2B",
    description: "End-to-end ledger audit, STP payroll setup, custom accounts payable workflows, and quarterly BAS/GST compliance reporting.",
    features: [
      "Quarterly BAS & GST preparation & lodging",
      "STP payroll auditing & configuration",
      "Two-way ledger sync and compliance reconciliation",
    ],
    pricing: "From $120 / month",
  },
  {
    id: "personal-tax-service",
    name: "Individual Wealth & Tax Filing",
    provider: "Portal360 Premium Partner",
    logo: { bg: "#059669", initials: "IW" },
    accent: "from-emerald-500/15 to-green-600/5 dark:from-emerald-500/10 dark:to-green-900/10",
    category: "B2C",
    description: "Comprehensive personal tax returns, wealth advisory, family trust compliance, and investment income reporting.",
    features: [
      "Individual tax returns and deduction audit",
      "Capital gains tax (CGT) assessment",
      "Year-round personal wealth guidance",
    ],
    pricing: "Coming Soon",
    comingSoon: true,
  },
];

export function MarketplaceServicesTab() {
  const [filter, setFilter] = useState<"ALL" | "B2B" | "B2C">("ALL");

  const filteredServices = MARKETPLACE_SERVICES.filter(
    (s) => filter === "ALL" || s.category === filter
  );

  return (
    <div className="space-y-6">
      {/* Category Filter Section */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border/40 pb-4">
        <div className="flex items-center gap-1.5 rounded-xl bg-muted/30 p-1 border border-border/40">
          <button
            type="button"
            onClick={() => setFilter("ALL")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
              filter === "ALL"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            All Services
          </button>
          <button
            type="button"
            onClick={() => setFilter("B2B")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
              filter === "B2B"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Building2 className="size-3.5" />
            B2B Services
          </button>
          <button
            type="button"
            onClick={() => setFilter("B2C")}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors",
              filter === "B2C"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground"
            )}
          >
            <User className="size-3.5" />
            B2C Services
          </button>
        </div>

        <p className="text-xs text-muted-foreground">
          Showing {filteredServices.length} service{filteredServices.length !== 1 ? "s" : ""}
        </p>
      </div>

      {/* Services Grid */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filteredServices.map((svc) => (
          <div
            key={svc.id}
            className={cn(
              "group relative flex flex-col rounded-2xl border border-border/60 bg-gradient-to-br p-6 transition-all hover:border-border/80 hover:shadow-md dark:border-white/10 dark:hover:border-white/20",
              svc.accent
            )}
          >
            {/* Top Row: Logo & Category Badge */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="flex size-11 shrink-0 items-center justify-center rounded-xl text-white font-extrabold text-sm shadow-sm"
                  style={{ backgroundColor: svc.logo.bg }}
                >
                  {svc.logo.initials}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-foreground truncate">{svc.name}</h3>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">{svc.provider}</p>
                </div>
              </div>
              <span
                className={cn(
                  "rounded-full px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-wider",
                  svc.category === "B2B"
                    ? "bg-indigo-500/10 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-400"
                    : "bg-teal-500/10 text-teal-700 dark:bg-teal-500/20 dark:text-teal-400"
                )}
              >
                {svc.category}
              </span>
            </div>

            {/* Description */}
            <p className="mt-4 text-xs leading-relaxed text-muted-foreground flex-1">
              {svc.description}
            </p>

            {/* Features list */}
            <ul className="mt-4 space-y-2 border-t border-border/40 pt-4 dark:border-white/[0.05]">
              {svc.features.map((feat, idx) => (
                <li key={idx} className="flex items-start gap-2 text-[11px] text-muted-foreground">
                  <Check className="size-3.5 shrink-0 text-indigo-600 dark:text-indigo-400 mt-0.5" />
                  <span className="leading-tight">{feat}</span>
                </li>
              ))}
            </ul>

            {/* Bottom Panel: Pricing and Action */}
            <div className="mt-6 flex items-center justify-between border-t border-border/40 pt-4 dark:border-white/[0.05]">
              <div>
                <p className="text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Pricing</p>
                <p className="text-xs font-bold text-foreground mt-0.5">{svc.pricing}</p>
              </div>

              {svc.comingSoon ? (
                <span className="inline-flex items-center gap-1 rounded-lg bg-muted px-2.5 py-1.5 text-xs font-semibold text-muted-foreground">
                  <Sparkles className="size-3" /> Coming Soon
                </span>
              ) : (
                <button
                  type="button"
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700"
                >
                  Request Quote <ArrowRight className="size-3" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
