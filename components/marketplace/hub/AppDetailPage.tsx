"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Star,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ExternalLink,
  Shield,
  Users,
  LayoutDashboard,
  AlertTriangle,
  RefreshCw,
  Unplug,
} from "lucide-react";
import {
  type MarketplaceApp,
  getApp,
  MARKETPLACE_APPS,
  HUB_ROUTES,
} from "@/lib/marketplace-data";
import { useMarketplaceConnections } from "@/hooks/use-marketplace-connections";
import {
  useDisconnectIntegrationMutation,
  type IntegrationProviderKey,
} from "@/hooks/use-integrations-catalog";
import { useVerifimeDisconnectMutation } from "@/hooks/use-verifime";
import { useXpmDisconnectMutation } from "@/hooks/use-xpm";
import { VerifimeOnboardingModal } from "@/components/verifime/VerifimeOnboardingModal";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AppCard } from "./AppCard";
import { AppTagBadge } from "./AppTagBadge";

/* ── Star rating ─────────────────────────────────── */
function StarRating({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn(
            "w-3.5 h-3.5",
            i <= Math.round(rating)
              ? "fill-amber-400 text-amber-400"
              : "fill-none text-border",
          )}
        />
      ))}
    </div>
  );
}

/* ── Screenshot carousel (decorative placeholders) ── */
const SLIDE_BG = ["#EAF0FB", "#FFF3EE", "#F0FDF4", "#FFF9F5"] as const;

function ScreenshotCarousel({ app }: { app: MarketplaceApp }) {
  const [idx, setIdx] = useState(0);
  const count = 3;

  return (
    <div className="relative rounded-xl overflow-hidden border border-border/60 dark:border-white/10">
      <div
        className="h-48 flex items-center justify-center text-muted-foreground text-sm font-medium"
        style={{ backgroundColor: SLIDE_BG[idx % SLIDE_BG.length] }}
      >
        <div className="text-center">
          <div
            className="w-10 h-10 rounded-lg mx-auto mb-2 flex items-center justify-center text-white text-sm font-bold"
            style={{ backgroundColor: app.logo.bg }}
          >
            {app.logo.initials}
          </div>
          <span className="text-xs text-muted-foreground">
            Screenshot {idx + 1} of {count}
          </span>
        </div>
      </div>

      <button
        onClick={() => setIdx((i) => (i - 1 + count) % count)}
        className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 bg-card/90 hover:bg-card rounded-full flex items-center justify-center shadow border border-border/60 dark:border-white/10 transition-colors"
      >
        <ChevronLeft className="w-4 h-4 text-muted-foreground" />
      </button>
      <button
        onClick={() => setIdx((i) => (i + 1) % count)}
        className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 bg-card/90 hover:bg-card rounded-full flex items-center justify-center shadow border border-border/60 dark:border-white/10 transition-colors"
      >
        <ChevronRight className="w-4 h-4 text-muted-foreground" />
      </button>

      <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
        {Array.from({ length: count }).map((_, i) => (
          <button
            key={i}
            onClick={() => setIdx(i)}
            className={cn(
              "w-1.5 h-1.5 rounded-full transition-colors",
              i === idx ? "bg-foreground" : "bg-foreground/30",
            )}
          />
        ))}
      </div>
    </div>
  );
}

/* ── Synced data table ───────────────────────────── */
function SyncedDataTable({ app }: { app: MarketplaceApp }) {
  if (!app.syncedData?.length) return null;

  return (
    <div>
      <h3 className="text-sm font-semibold text-foreground mb-2">App Functionality</h3>
      <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide mb-2">
        Shared Data
      </p>
      <div className="border border-border/60 dark:border-white/10 rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-muted/40 border-b border-border/60 dark:border-white/10">
              <th className="text-left px-4 py-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                Data Source
              </th>
              <th className="text-left px-4 py-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                Direction
              </th>
              <th className="text-left px-4 py-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                In Portal 360
              </th>
            </tr>
          </thead>
          <tbody>
            {app.syncedData.map((row, i) => (
              <tr
                key={i}
                className="border-b border-border/40 dark:border-white/[0.06] last:border-0 bg-card"
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-5 h-5 rounded flex items-center justify-center text-white text-[9px] font-bold shrink-0"
                      style={{ backgroundColor: app.logo.bg }}
                    >
                      {app.logo.initials}
                    </div>
                    <span className="text-sm text-foreground">{row.source}</span>
                  </div>
                </td>
                <td className="px-4 py-3 text-lg text-muted-foreground">{row.direction}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-wrap gap-1">
                    {row.inApp.map((obj) => (
                      <span
                        key={obj}
                        className="px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-md"
                      >
                        {obj}
                      </span>
                    ))}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ── Connection action panel ────────────────────── */
function ConnectionPanel({ app, onVerifimeConnect }: { app: MarketplaceApp; onVerifimeConnect: () => void }) {
  const { getAppStatus, connect } = useMarketplaceConnections();
  const disconnect = useDisconnectIntegrationMutation();
  const verifimeDisconnect = useVerifimeDisconnectMutation();
  const xpmDisconnect = useXpmDisconnectMutation();
  const status = getAppStatus(app);
  const hubRoute = HUB_ROUTES[app.id];
  const [connecting, setConnecting] = useState(false);

  const handleConnect = async () => {
    if (!app.oauthPath) return;
    setConnecting(true);
    await connect(app);
  };

  const handleDisconnect = () => {
    if (app.id === "verifime") {
      verifimeDisconnect.mutate();
      return;
    }
    if (app.id === "xpm") {
      xpmDisconnect.mutate();
      return;
    }
    if (!app.provider) return;
    disconnect.mutate(app.provider as IntegrationProviderKey);
  };

  const isDisconnecting =
    app.id === "verifime"
      ? verifimeDisconnect.isPending
      : app.id === "xpm"
        ? xpmDisconnect.isPending
        : disconnect.isPending;

  return (
    <div className="space-y-2">
      {/* Status indicator */}
      {status.isConnected && (
        <div
          className={cn(
            "flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold w-full justify-center border",
            status.tone === "warning"
              ? "bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400"
              : "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400",
          )}
        >
          {status.tone === "warning" ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          {status.label}
        </div>
      )}

      {/* Action button */}
      {status.isConnected && status.tone === "warning" && app.oauthPath ? (
        <Button
          className="w-full"
          onClick={() => void handleConnect()}
          disabled={connecting}
        >
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          Reconnect
        </Button>
      ) : !status.isConnected && app.oauthPath ? (
        <Button
          className="w-full"
          onClick={() => void handleConnect()}
          disabled={connecting}
        >
          {connecting ? "Connecting…" : "Connect"}
        </Button>
      ) : !status.isConnected && app.id === "verifime" ? (
        <Button
          className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
          onClick={onVerifimeConnect}
        >
          Connect VerifiMe
        </Button>
      ) : !status.isConnected && !app.oauthPath ? (
        <Button className="w-full" disabled>
          Not available
        </Button>
      ) : null}

      {/* XPM: explain PM scopes */}
      {app.id === "xpm" && status.label === "Needs PM scopes" && (
        <p className="text-xs text-muted-foreground text-center leading-snug px-1">
          Xero is connected but Practice Manager scopes are not enabled.{" "}
          <Link
            href="/marketplace/xero"
            className="text-primary underline hover:no-underline"
          >
            Open Xero Hub
          </Link>{" "}
          to enable them.
        </p>
      )}

      {/* Disconnect */}
      {status.isConnected && (app.provider || app.id === "verifime" || app.id === "xpm") && (
        <button
          onClick={handleDisconnect}
          disabled={isDisconnecting}
          className="flex items-center justify-center gap-1.5 w-full px-4 py-2 text-xs font-medium text-muted-foreground border border-border/60 dark:border-white/10 rounded-xl hover:bg-muted hover:text-foreground transition-colors disabled:opacity-50"
        >
          <Unplug className="w-3 h-3" />
          {isDisconnecting ? "Disconnecting…" : "Disconnect"}
        </button>
      )}

      {/* Open Hub — only when connected */}
      {status.isConnected && hubRoute && (
        <Link
          href={hubRoute}
          className="flex items-center justify-center gap-2 w-full px-4 py-2 border border-border/60 dark:border-white/10 text-sm font-medium text-muted-foreground rounded-xl hover:bg-muted hover:text-foreground transition-colors"
        >
          <LayoutDashboard className="w-4 h-4" />
          Open {app.name} Hub
        </Link>
      )}

      {app.requiresSubscription && (
        <p className="text-[11px] text-muted-foreground text-center">
          Requires {app.requiresSubscription} subscription
        </p>
      )}
    </div>
  );
}

/* ── Main detail page ────────────────────────────── */
export function AppDetailPage({ id }: { id: string }) {
  const [showMore, setShowMore] = useState(false);
  const [showVerifimeOnboarding, setShowVerifimeOnboarding] = useState(false);
  const { connectedIds } = useMarketplaceConnections();

  const app = getApp(id);

  if (!app) {
    return (
      <div className="w-full flex items-center justify-center py-24">
        <div className="text-center">
          <p className="text-base font-semibold text-foreground mb-2">App not found</p>
          <Link href="/marketplace" className="text-sm text-primary hover:underline">
            Back to Marketplace
          </Link>
        </div>
      </div>
    );
  }

  const similar = MARKETPLACE_APPS.filter(
    (a) => a.id !== app.id && a.category === app.category,
  ).slice(0, 4);

  return (
    <div className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <VerifimeOnboardingModal
        open={showVerifimeOnboarding}
        onClose={() => setShowVerifimeOnboarding(false)}
      />

      {/* ── Back nav + breadcrumb ──────────────────── */}
      <div className="flex items-center gap-2 text-sm">
        <Link
          href="/marketplace"
          className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          Marketplace
        </Link>
        <span className="text-border/60">/</span>
        <span className="text-muted-foreground">{app.category}</span>
        <span className="text-border/60">/</span>
        <span className="text-foreground font-medium truncate">{app.name}</span>
      </div>

      {/* ── Two-column layout ─────────────────────── */}
      <div className="flex gap-6 items-start">
        {/* ── Left sidebar ────────────────────────── */}
        <aside className="w-60 shrink-0 space-y-3">
          {/* App identity card */}
          <div className="rounded-2xl border border-border/60 dark:border-white/10 bg-card p-5 space-y-3">
            <div className="flex items-start gap-3">
              <div
                className="w-12 h-12 rounded-xl flex items-center justify-center text-white text-sm font-bold shrink-0 shadow-sm"
                style={{ backgroundColor: app.logo.bg }}
              >
                {app.logo.initials}
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-semibold text-foreground leading-tight">{app.name}</h1>
                <p className="text-xs text-muted-foreground mt-0.5">By {app.builtBy}</p>
                <div className="flex items-center gap-1.5 mt-1.5">
                  <StarRating rating={app.rating} />
                  <span className="text-[11px] text-muted-foreground">
                    {app.rating.toFixed(1)} ({app.reviews.toLocaleString()})
                  </span>
                </div>
              </div>
            </div>

            {app.tags.length > 0 && (
              <div className="flex flex-wrap gap-1">
                {app.tags.map((tag) => (
                  <AppTagBadge key={tag} tag={tag} />
                ))}
              </div>
            )}

            <ConnectionPanel app={app} onVerifimeConnect={() => setShowVerifimeOnboarding(true)} />
          </div>

          {/* Premier badge */}
          {app.isPremier && (
            <div className="rounded-2xl border border-border/60 dark:border-white/10 bg-card p-4">
              <div className="flex items-center gap-2 mb-1.5">
                <div className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="text-xs font-semibold text-foreground">Premier Partner</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Premier partners provide the most established and reliable solutions in the
                marketplace.
              </p>
            </div>
          )}

          {/* Requirements */}
          <div className="rounded-2xl border border-border/60 dark:border-white/10 bg-card p-4 space-y-3">
            <h3 className="text-[11px] font-semibold text-foreground uppercase tracking-wide">
              Requirements
            </h3>

            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-medium text-foreground">Portal 360 Plan</p>
                <p className="text-xs text-muted-foreground">Compatible with your plan</p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Shield className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-medium text-foreground">Account Permissions</p>
                <button className="text-xs text-primary hover:underline">
                  View required permissions
                </button>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Users className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
              <div>
                <p className="text-xs font-medium text-foreground">Access Type</p>
                <span className="inline-block mt-0.5 px-2 py-0.5 bg-muted border border-border/60 dark:border-white/10 text-xs text-muted-foreground rounded-md">
                  Shared
                </span>
              </div>
            </div>

            {app.requiresSubscription && (
              <div className="flex items-start gap-2">
                <ExternalLink className="w-4 h-4 text-muted-foreground mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-foreground">{app.requiresSubscription}</p>
                  <button className="text-xs text-primary hover:underline">
                    View subscription plans
                  </button>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* ── Main content ─────────────────────────── */}
        <main className="flex-1 min-w-0 space-y-4">
          {/* Overview */}
          <div className="rounded-2xl border border-border/60 dark:border-white/10 bg-card p-5">
            <h2 className="text-sm font-semibold text-foreground mb-4">Overview</h2>

            <ScreenshotCarousel app={app} />

            <div className="mt-4">
              <p className="text-sm text-muted-foreground leading-relaxed">{app.description}</p>

              {app.features && (
                <>
                  <ul
                    className={cn(
                      "mt-3 space-y-1.5 overflow-hidden",
                      !showMore && "max-h-[72px]",
                    )}
                  >
                    {app.features.map((f) => (
                      <li key={f} className="flex items-start gap-2 text-sm text-muted-foreground">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                        {f}
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => setShowMore((v) => !v)}
                    className="text-xs text-primary hover:underline mt-2"
                  >
                    {showMore ? "See less" : "See more"}
                  </button>
                </>
              )}
            </div>

            <button className="mt-4 flex items-center gap-2 px-3 py-1.5 border border-border/60 dark:border-white/10 text-sm text-muted-foreground rounded-xl hover:bg-muted hover:text-foreground transition-colors">
              <ExternalLink className="w-3.5 h-3.5" />
              View setup guide
            </button>
          </div>

          {/* Features grid */}
          {app.features && app.features.length > 0 && (
            <div className="rounded-2xl border border-border/60 dark:border-white/10 bg-card p-5">
              <h2 className="text-sm font-semibold text-foreground mb-4">Features</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {app.features.map((f, i) => (
                  <div
                    key={f}
                    className="border border-border/60 dark:border-white/10 rounded-xl p-4"
                  >
                    <div
                      className="w-8 h-8 rounded-lg mb-3 flex items-center justify-center text-xs font-bold text-muted-foreground"
                      style={{ backgroundColor: SLIDE_BG[i % SLIDE_BG.length] }}
                    >
                      {i + 1}
                    </div>
                    <p className="text-sm font-medium text-foreground mb-1">{f}</p>
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                      <span className="text-xs text-muted-foreground">Compatible with your plan</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Synced Data */}
          {app.syncedData && app.syncedData.length > 0 && (
            <div className="rounded-2xl border border-border/60 dark:border-white/10 bg-card p-5">
              <SyncedDataTable app={app} />
            </div>
          )}

          {/* Similar apps */}
          {similar.length > 0 && (
            <div className="rounded-2xl border border-border/60 dark:border-white/10 bg-card p-5">
              <h2 className="text-sm font-semibold text-foreground mb-4">Similar apps</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {similar.map((a) => (
                  <AppCard key={a.id} app={a} isConnected={connectedIds.has(a.id)} />
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
