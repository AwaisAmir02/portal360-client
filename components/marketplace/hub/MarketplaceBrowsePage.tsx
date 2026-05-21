"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  RefreshCw,
  Settings,
  X,
  CheckCircle2,
  AlertCircle,
  Upload,
  FileSpreadsheet,
  Store,
  Blocks,
  Puzzle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { MARKETPLACE_APPS } from "@/lib/marketplace-data";
import { useMarketplaceConnections } from "@/hooks/use-marketplace-connections";
import { friendlyXeroError } from "@/lib/xero-oauth-errors";
import { SectionRow } from "./SectionRow";
import { AppCard } from "./AppCard";
import { MarketplaceServicesTab } from "./MarketplaceServicesTab";

/* ── Hero carousel ───────────────────────────────── */
const HERO_SLIDES = [
  {
    title:    "Accountants: Meet Your 2026 Essentials",
    subtitle: "Top-rated apps for Xero, MYOB & QuickBooks to power your practice this year.",
    cta:      "Explore collection",
    gradient: "from-primary to-blue-700",
  },
  {
    title:    "Automate Your Workflows in Minutes",
    subtitle: "Connect Portal 360 to Zapier and 5,000+ apps with zero code.",
    cta:      "Get started",
    gradient: "from-violet-600 to-purple-800",
  },
  {
    title:    "More Context. Better AI.",
    subtitle: "Unlock AI-powered insights by connecting your data sources to Portal 360.",
    cta:      "Browse AI apps",
    gradient: "from-teal-600 to-emerald-800",
  },
];

function HeroCarousel() {
  const [slide, setSlide] = useState(0);
  const s = HERO_SLIDES[slide];

  return (
    <div
      className={cn(
        "relative rounded-2xl overflow-hidden bg-gradient-to-r p-8 text-white",
        s.gradient,
      )}
    >
      <div className="max-w-lg">
        <p className="text-[11px] font-bold uppercase tracking-widest mb-2 text-white/60">
          Featured collection
        </p>
        <h2 className="text-xl font-bold leading-tight mb-2">{s.title}</h2>
        <p className="text-sm text-white/75 mb-5">{s.subtitle}</p>
        <button className="inline-flex items-center gap-2 px-4 py-2 bg-white/15 hover:bg-white/25 border border-white/30 text-white text-sm font-semibold rounded-xl transition-colors">
          {s.cta} <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Prev / Next */}
      <button
        onClick={() => setSlide((i) => (i - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)}
        className="absolute left-3 top-1/2 -translate-y-1/2 w-7 h-7 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-colors"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>
      <button
        onClick={() => setSlide((i) => (i + 1) % HERO_SLIDES.length)}
        className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 bg-white/10 hover:bg-white/20 rounded-full flex items-center justify-center transition-colors"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {/* Dots */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
        {HERO_SLIDES.map((_, i) => (
          <button
            key={i}
            onClick={() => setSlide(i)}
            className={cn(
              "w-1.5 h-1.5 rounded-full transition-colors",
              i === slide ? "bg-white" : "bg-white/40",
            )}
          />
        ))}
      </div>
    </div>
  );
}

/* ── Derived static lists ─────────────────────────── */
const ACCOUNTING_AND_PM = MARKETPLACE_APPS.filter(
  (a) => a.category === "Accounting" || a.category === "Practice Management",
);
const COMMUNICATION = MARKETPLACE_APPS.filter((a) => a.category === "Communication");
const COMPLIANCE = MARKETPLACE_APPS.filter((a) => a.category === "Compliance");
const AI_APPS = MARKETPLACE_APPS.filter(
  (a) => a.tags.includes("AGENT") || a.tags.includes("BREEZE"),
);
const POPULAR = [...MARKETPLACE_APPS].sort((a, b) => b.installs - a.installs).slice(0, 8);
const FEATURED = MARKETPLACE_APPS.filter(
  (a) => a.tags.includes("BREEZE") || a.tags.includes("BETA"),
);

/* ── Main page ────────────────────────────────────── */
export function MarketplaceBrowsePage() {
  const [activeTab, setActiveTab] = useState<"apps" | "services">("apps");
  const [search, setSearch] = useState("");
  const { connectedApps, connectedIds, isLoading, refetch } = useMarketplaceConnections();
  const router = useRouter();
  const qc = useQueryClient();
  const searchParams = useSearchParams();
  const oauthReturnHandled = useRef(false);
  const [oauthBanner, setOauthBanner] = useState<{
    kind: "ok" | "err";
    message: string;
    retryPath?: string;
    hubPath?: string;
  } | null>(null);

  useEffect(() => {
    if (oauthReturnHandled.current) return;
    const cr = (searchParams.get("connect_result") ?? "").toUpperCase();
    if (!cr) return;
    oauthReturnHandled.current = true;
    void refetch();

    // Clean up PKCE/state values left in sessionStorage after any OAuth return
    if (typeof sessionStorage !== "undefined") {
      sessionStorage.removeItem("xero_code_verifier");
      sessionStorage.removeItem("xero_state");
      sessionStorage.removeItem("xpm_code_verifier");
      sessionStorage.removeItem("xpm_state");
    }

    if (["XERO", "XPM", "GMAIL", "OUTLOOK", "QUICKBOOKS", "MYOB"].includes(cr)) {
      const rs = searchParams.get("result");
      const label =
        cr === "XERO" ? "Xero"
        : cr === "XPM" ? "Xero Practice Manager"
        : cr === "QUICKBOOKS" ? "QuickBooks"
        : cr === "MYOB" ? "MYOB"
        : cr === "GMAIL" ? "Gmail"
        : "Outlook";

      if (rs === "success") {
        void qc.invalidateQueries({ queryKey: ["integrations"] });
        void qc.invalidateQueries({ queryKey: ["integrations", "quickbooks", "status"] });
        void qc.invalidateQueries({ queryKey: ["integrations", "myob", "status"] });
        void qc.invalidateQueries({ queryKey: ["integrations", "xpm", "status"] });
        void qc.invalidateQueries({ queryKey: ["integrations", "xero", "status"] });

        const needsCompany = searchParams.get("needs_company") === "true";
        const hubPath =
          cr === "XERO" ? "/marketplace/xero"
          : cr === "XPM" ? "/marketplace/xpm"
          : cr === "QUICKBOOKS" ? "/marketplace/quickbooks"
          : cr === "MYOB" ? "/marketplace/myob"
          : undefined;
        const msg =
          cr === "MYOB" && needsCompany
            ? "MYOB connected. Open the MYOB hub to select your company file, then run a full sync."
            : cr === "XPM"
              ? "Xero Practice Manager connected successfully. Open the XPM hub and run a full sync to import your data."
              : `${label} connected successfully. Open the ${label} hub and run a full sync to import your data.`;
        setOauthBanner({ kind: "ok", message: msg, hubPath });
      } else if (rs === "error") {
        const er = searchParams.get("error");
        const retryPath =
          cr === "XERO" ? "/marketplace/app/xero"
          : cr === "XPM" ? "/marketplace/app/xpm"
          : cr === "QUICKBOOKS" ? "/marketplace/app/quickbooks"
          : cr === "MYOB" ? "/marketplace/app/myob"
          : undefined;

        let displayError = "";
        if (cr === "XERO" || cr === "XPM") {
          displayError = friendlyXeroError(er);
        } else {
          const decoded = er ? decodeURIComponent(er).trim() : "";
          displayError = decoded || `An unexpected error occurred while connecting to ${label}. Please try again.`;
        }

        setOauthBanner({
          kind: "err",
          message: displayError,
          retryPath,
        });
      }
    }
    router.replace("/marketplace", { scroll: false });
  }, [searchParams, refetch, router, qc]);

  const searchResults = search.trim()
    ? MARKETPLACE_APPS.filter(
        (a) =>
          a.name.toLowerCase().includes(search.toLowerCase()) ||
          a.description.toLowerCase().includes(search.toLowerCase()) ||
          a.category.toLowerCase().includes(search.toLowerCase()),
      )
    : null;

  return (
    <div className="flex w-full flex-col">
      {/* ── Top navigation bar ───────────────────────────────────────── */}
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border/60 bg-background px-4 dark:border-white/[0.08] dark:bg-neutral-950/80">
        {/* Logo mark */}
        <div className="mr-1 flex size-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
          <Store className="size-3.5" />
        </div>

        {/* Primary Navigation tabs */}
        <nav className="flex gap-0.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab("apps")}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors",
              activeTab === "apps"
                ? "bg-indigo-500/10 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground dark:hover:bg-white/[0.05]"
            )}
          >
            <Blocks className="size-3.5 shrink-0" />
            <span>Apps</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("services")}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors",
              activeTab === "services"
                ? "bg-indigo-500/10 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                : "text-muted-foreground hover:bg-muted/50 hover:text-foreground dark:hover:bg-white/[0.05]"
            )}
          >
            <Puzzle className="size-3.5 shrink-0" />
            <span>Services</span>
          </button>
        </nav>
      </div>

      <div className="w-full space-y-8 px-4 py-6 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        {/* ── OAuth connection banner ──────────────────────── */}
        {oauthBanner && (
          <div
            className={cn(
              "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm",
              oauthBanner.kind === "ok"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100"
                : "border-destructive/35 bg-destructive/10 text-destructive",
            )}
          >
            {oauthBanner.kind === "ok" ? (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
            )}
            <div className="flex-1 min-w-0">
              <p>{oauthBanner.message}</p>
              {/* Open hub CTA for success */}
              {oauthBanner.kind === "ok" && oauthBanner.hubPath && (
                <Link
                  href={oauthBanner.hubPath}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-2 hover:no-underline"
                >
                  Open hub &amp; run sync →
                </Link>
              )}
              {/* Retry CTA for error */}
              {oauthBanner.kind === "err" && oauthBanner.retryPath && (
                <Link
                  href={oauthBanner.retryPath}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold underline underline-offset-2 hover:no-underline"
                >
                  Try connecting again →
                </Link>
              )}
            </div>
            <button
              onClick={() => setOauthBanner(null)}
              className="ml-auto shrink-0 rounded-md p-0.5 opacity-70 hover:opacity-100"
              aria-label="Dismiss"
            >
              <X className="size-4" />
            </button>
          </div>
        )}

        {activeTab === "services" ? (
          <MarketplaceServicesTab />
        ) : (
          <>
            {/* ── Header ───────────────────────────────────────── */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/50 pb-5">
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground dark:text-white">
                    Marketplace
                  </h1>
                  {!isLoading && (
                    <span className="rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                      {connectedApps.length} / {MARKETPLACE_APPS.filter((a) => a.provider || a.id === "xpm").length} connected
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">
                  Connect your tools. Data syncs automatically once connected.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-9 px-3 text-sm"
                  onClick={() => void refetch()}
                >
                  <RefreshCw className="mr-1.5 size-3.5" />
                  Refresh
                </Button>
                <Link
                  href="/marketplace/import"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/30 bg-primary/5 px-3 text-xs font-medium text-primary transition hover:bg-primary/10"
                >
                  <Upload className="size-3.5" />
                  Data Import
                </Link>
                <Link
                  href="/marketplace/connected"
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/60 dark:border-white/10 bg-background px-3 text-xs font-medium text-foreground transition hover:bg-muted"
                >
                  <Settings className="size-3.5" />
                  Manage
                </Link>
              </div>
            </div>

            {/* ── Search ───────────────────────────────────────── */}
            <div className="relative max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search integrations…"
                className="h-10 rounded-xl border-border/70 bg-background pl-10 pr-10 text-sm"
              />
              {search && (
                <button
                  onClick={() => setSearch("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>

            {/* ── Search results ───────────────────────────────── */}
            {searchResults ? (
              <section>
                <p className="text-sm text-muted-foreground mb-3">
                  {searchResults.length} result{searchResults.length !== 1 ? "s" : ""} for&nbsp;
                  <span className="font-medium text-foreground">&ldquo;{search}&rdquo;</span>
                </p>
                {searchResults.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                    {searchResults.map((app) => (
                      <AppCard key={app.id} app={app} isConnected={connectedIds.has(app.id)} />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-border/60 dark:border-white/10 px-4 py-12 text-center">
                    <p className="text-sm font-medium text-foreground">No results for &ldquo;{search}&rdquo;</p>
                    <button
                      className="mt-2 text-xs text-muted-foreground underline hover:text-foreground"
                      onClick={() => setSearch("")}
                    >
                      Clear search
                    </button>
                  </div>
                )}
              </section>
            ) : (
              <>
                <Link
                  href="/marketplace/import"
                  className="group flex flex-col gap-4 rounded-2xl border border-primary/25 bg-gradient-to-r from-primary/5 via-primary/[0.03] to-transparent p-6 transition hover:border-primary/40 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Upload className="size-6" />
                    </div>
                    <div>
                      <p className="text-base font-semibold text-foreground">Data Import</p>
                      <p className="mt-1 max-w-xl text-sm text-muted-foreground">
                        Bulk import clients, contacts, leads, tasks, and team members from CSV. AI maps your
                        columns automatically.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-2 text-sm font-medium text-primary">
                    <FileSpreadsheet className="size-4" />
                    Open import hub
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </Link>

                <HeroCarousel />

                <SectionRow
                  title="Accounting & Practice Management"
                  apps={ACCOUNTING_AND_PM}
                  connectedIds={connectedIds}
                  seeMoreHref="/marketplace"
                />

                <SectionRow
                  title="Communication"
                  apps={COMMUNICATION}
                  connectedIds={connectedIds}
                  seeMoreHref="/marketplace"
                />

                {/* {COMPLIANCE.length > 0 && (
                  <SectionRow
                    title="Compliance"
                    apps={COMPLIANCE}
                    connectedIds={connectedIds}
                    seeMoreHref="/marketplace"
                  />
                )} */}

                <SectionRow
                  title="Getting attention today"
                  apps={FEATURED}
                  connectedIds={connectedIds}
                  seeMoreHref="/marketplace"
                />

                <SectionRow
                  title="AI & Automation"
                  apps={AI_APPS}
                  connectedIds={connectedIds}
                  seeMoreHref="/marketplace"
                />

                <SectionRow
                  title="Most popular"
                  apps={POPULAR}
                  connectedIds={connectedIds}
                  seeMoreHref="/marketplace"
                />
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
