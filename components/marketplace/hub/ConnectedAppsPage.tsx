"use client";

import { useState } from "react";
import Link from "next/link";
import { Search, RefreshCw, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MARKETPLACE_APPS } from "@/lib/marketplace-data";
import { useMarketplaceConnections } from "@/hooks/use-marketplace-connections";
import { AlertBanner } from "./AlertBanner";
import { MyAppsTable, type EnrichedApp } from "./AppTable";
import { AppCard } from "./AppCard";

export function ConnectedAppsPage() {
  const { connectedApps, getAppStatus, warningApps, isLoading, refetch, connectedIds } =
    useMarketplaceConnections();

  const [search, setSearch] = useState("");
  const [alertDismissed, setAlertDismissed] = useState(false);

  /* Build enriched rows for the table */
  const enrichedApps: EnrichedApp[] = connectedApps.map((app) => ({
    app,
    status: getAppStatus(app),
  }));

  /* Filter by search */
  const filtered: EnrichedApp[] = search.trim()
    ? enrichedApps.filter((e) =>
        e.app.name.toLowerCase().includes(search.toLowerCase()),
      )
    : enrichedApps;

  /* Apps not yet connected — for recommendations */
  const recommendations = MARKETPLACE_APPS.filter(
    (a) => !connectedIds.has(a.id) && a.provider,
  ).slice(0, 6);

  const warningApp = warningApps[0];

  return (
    <div className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      {/* ── Page header ──────────────────────────────────── */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/50 pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground dark:text-white">
              Connected Apps
            </h1>
            {!isLoading && (
              <span className="rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {connectedApps.length} connected
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage and monitor your active integrations.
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
            href="/marketplace"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground transition hover:bg-primary/90"
          >
            <Plus className="size-3.5" />
            Add connection
          </Link>
        </div>
      </div>

      {/* ── Needs attention ──────────────────────────────── */}
      {!alertDismissed && warningApp && (
        <AlertBanner
          appName={warningApp.name}
          message={`${getAppStatus(warningApp).label} — re-authenticate to keep data syncing.`}
          actionLabel="Fix now"
          onAction={() => void 0}
          onDismiss={() => setAlertDismissed(true)}
        />
      )}

      {/* ── My Apps ──────────────────────────────────────── */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-foreground">My Apps</h2>
          <div className="relative max-w-xs w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search connected apps…"
              className="h-8 rounded-xl border-border/70 bg-background pl-8 text-sm"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="rounded-2xl border border-border/60 dark:border-white/10 p-8 text-center">
            <div className="mx-auto size-5 animate-spin rounded-full border-2 border-border border-t-primary" />
            <p className="mt-3 text-sm text-muted-foreground">Loading integrations…</p>
          </div>
        ) : (
          <MyAppsTable apps={filtered} />
        )}
      </section>

      {/* ── Recommendations ──────────────────────────────── */}
      {recommendations.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Recommended integrations</h2>
            <Link
              href="/marketplace"
              className="text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Browse all →
            </Link>
          </div>
          <div
            className="flex gap-3 overflow-x-auto pb-1"
            style={{ scrollbarWidth: "none" }}
          >
            {recommendations.map((app) => (
              <div key={app.id} className="w-[188px] shrink-0">
                <AppCard app={app} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
