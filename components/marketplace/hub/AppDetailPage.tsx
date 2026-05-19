"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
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
  AlertCircle,
  RefreshCw,
  Unplug,
  Loader2,
  Building2,
  RefreshCcw,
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
import { XeroBrand, XeroLogo } from "@/components/branding/xero-logo";
import { MarketplaceProviderLogo } from "@/components/marketplace/MarketplaceProviderLogo";
import { XeroTenantsModal } from "@/components/marketplace/XeroTenantsModal";
import { QuickbooksOrgManagerModal } from "@/components/marketplace/QuickbooksOrgManagerModal";
import { MyobOrgManagerModal } from "@/components/marketplace/MyobOrgManagerModal";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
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

/* ── Feature highlight carousel (replaces blank placeholders) ── */
const SLIDE_ACCENT = ["#EAF0FB", "#FFF3EE", "#F0FDF4", "#FFF9F5"] as const;

const XERO_SLIDES = [
  {
    icon: RefreshCw,
    title: "Automatic data sync",
    body: "Contacts, invoices, accounts and items synced from Xero into Portal 360 on demand.",
  },
  {
    icon: Building2,
    title: "Multi-organisation support",
    body: "Connect multiple Xero organisations and manage which ones are active for syncing.",
  },
  {
    icon: CheckCircle2,
    title: "Create invoices in Xero",
    body: "Raise invoices directly in Xero from Portal 360 and see them reflected immediately.",
  },
] as const;

function ScreenshotCarousel({ app }: { app: MarketplaceApp }) {
  const [idx, setIdx] = useState(0);

  const slides =
    app.id === "xero"
      ? XERO_SLIDES
      : (app.features ?? []).slice(0, 3).map((f, i) => ({
          icon: CheckCircle2,
          title: f,
          body: `Feature ${i + 1} of ${app.name}`,
        }));

  const count = slides.length || 1;

  return (
    <div className="relative rounded-xl overflow-hidden border border-border/60 dark:border-white/10">
      <div
        className="h-48 flex items-center justify-center px-8"
        style={{ backgroundColor: SLIDE_ACCENT[idx % SLIDE_ACCENT.length] }}
      >
        {slides[idx] ? (
          <div className="text-center max-w-xs">
            {(() => {
              const Icon = slides[idx].icon;
              return (
                <div
                  className="w-10 h-10 rounded-lg mx-auto mb-3 flex items-center justify-center text-white"
                  style={{ backgroundColor: app.logo.bg }}
                >
                  <Icon className="w-5 h-5" />
                </div>
              );
            })()}
            <p className="text-sm font-semibold text-foreground mb-1">{slides[idx].title}</p>
            <p className="text-xs text-muted-foreground leading-relaxed">{slides[idx].body}</p>
          </div>
        ) : (
          <div className="mx-auto">
            <MarketplaceProviderLogo
              id={app.id}
              size={40}
              fallbackLetter={app.logo.initials}
              fallbackBg={app.logo.bg}
            />
          </div>
        )}
      </div>

      {count > 1 && (
        <>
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
        </>
      )}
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
                    {row.source.toLowerCase() === "xero" || row.source.toLowerCase() === "xpm" ? (
                      <MarketplaceProviderLogo
                        id={row.source.toLowerCase() === "xpm" ? "xpm" : "xero"}
                        size={22}
                      />
                    ) : (
                      <div
                        className="flex size-5 shrink-0 items-center justify-center rounded text-[9px] font-bold text-white"
                        style={{ backgroundColor: app.logo.bg }}
                      >
                        {app.logo.initials}
                      </div>
                    )}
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

/* ── Xero scopes panel ───────────────────────────── */
const XERO_SCOPES = [
  "openid",
  "profile",
  "email",
  "offline_access",
  "accounting.transactions",
  "accounting.contacts",
  "accounting.settings",
  "accounting.journals.read",
];

function XeroScopesPanel() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button
        onClick={() => setOpen((v) => !v)}
        className="text-xs text-primary hover:underline"
      >
        {open ? "Hide scopes ↑" : "View required scopes ↓"}
      </button>
      {open && (
        <div className="mt-2 flex flex-wrap gap-1">
          {XERO_SCOPES.map((s) => (
            <span
              key={s}
              className="px-2 py-0.5 rounded-md bg-muted border border-border/60 dark:border-white/10 text-[10px] font-mono text-muted-foreground"
            >
              {s}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

/* ── Disconnect confirmation modal ──────────────── */
function DisconnectConfirmModal({
  appName,
  open,
  isPending,
  error,
  onCancel,
  onConfirm,
}: {
  appName: string;
  open: boolean;
  isPending: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && !isPending) onCancel(); }}>
      <DialogContent showCloseButton={!isPending} className="max-w-sm">
        <DialogHeader>
          <div className="flex items-center gap-3 mb-1">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-destructive/10">
              <Unplug className="h-5 w-5 text-destructive" />
            </div>
            <DialogTitle className="text-base">Disconnect {appName}?</DialogTitle>
          </div>
          <DialogDescription>
            This will remove the active {appName} connection from your account. Your existing
            synced data will remain in Portal&nbsp;360, but automatic syncs will stop until you
            reconnect. You can reconnect at any time from this page.
          </DialogDescription>
        </DialogHeader>
        

        {error ? (
          <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={onCancel} disabled={isPending}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={isPending}
            className="min-w-[120px]"
          >
            {isPending ? (
              <>
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                Disconnecting…
              </>
            ) : (
              "Disconnect"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* ── Connection panel loading skeleton ───────────── */
function ConnectionPanelSkeleton() {
  return (
    <div className="space-y-2 animate-pulse">
      <div className="h-10 rounded-xl bg-muted/60" />
      <div className="h-10 rounded-xl bg-muted/40" />
      <div className="h-8 rounded-xl bg-muted/30" />
    </div>
  );
}

/* ── Status badge colours & icon ─────────────────── */
function StatusBadge({ label, tone }: { label: string; tone: "ok" | "warning" | "critical" | "neutral" }) {
  const base = "flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold w-full justify-center border";
  const styles = {
    ok: "bg-emerald-500/10 border-emerald-500/30 text-emerald-600 dark:text-emerald-400",
    warning: "bg-amber-500/10 border-amber-500/30 text-amber-600 dark:text-amber-400",
    critical: "bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400",
    neutral: "bg-muted border-border/60 text-muted-foreground",
  };
  const Icon =
    tone === "critical" ? AlertCircle
    : tone === "warning" ? AlertTriangle
    : CheckCircle2;

  return (
    <div className={cn(base, styles[tone])}>
      <Icon className="w-4 h-4 shrink-0" />
      {label}
    </div>
  );
}

/* ── Connection action panel ────────────────────── */
function ConnectionPanel({
  app,
  onVerifimeConnect,
  onManageOrgs,
}: {
  app: MarketplaceApp;
  onVerifimeConnect: () => void;
  onManageOrgs?: () => void;
}) {
  const router = useRouter();
  const { getAppStatus, connect, isLoading, xeroStatus } = useMarketplaceConnections();
  const disconnect = useDisconnectIntegrationMutation();
  const verifimeDisconnect = useVerifimeDisconnectMutation();
  const xpmDisconnect = useXpmDisconnectMutation();
  const status = getAppStatus(app);
  const hubRoute = HUB_ROUTES[app.id];
  const [connecting, setConnecting] = useState(false);
  const [connectError, setConnectError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [disconnectError, setDisconnectError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const showToast = (type: "success" | "error", text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 4000);
  };

  const handleConnect = async () => {
    if (!app.oauthPath) return;
    setConnecting(true);
    setConnectError(null);
    try {
      await connect(app);
      // On success the browser navigates away; connecting state is intentionally left true
    } catch (err) {
      setConnecting(false);
      setConnectError(
        err instanceof Error
          ? err.message
          : "Could not start the connection. Please try again.",
      );
    }
  };

  const handleDisconnectClick = () => {
    setDisconnectError(null);
    setConfirmOpen(true);
  };

  const handleConfirmDisconnect = () => {
    setDisconnectError(null);

    const onSuccess = () => {
      setConfirmOpen(false);
      showToast("success", `Successfully disconnected from ${app.name}.`);
      setTimeout(() => router.push("/marketplace"), 1200);
    };

    const onError = (err: unknown) => {
      const msg =
        err instanceof Error ? err.message : "Failed to disconnect. Please try again.";
      setDisconnectError(msg);
    };

    if (app.id === "verifime") {
      verifimeDisconnect.mutate(undefined, { onSuccess, onError });
      return;
    }
    if (app.id === "xpm") {
      xpmDisconnect.mutate(undefined, { onSuccess, onError });
      return;
    }
    if (!app.provider) return;
    disconnect.mutate(app.provider as IntegrationProviderKey, { onSuccess, onError });
  };

  const isDisconnecting =
    app.id === "verifime"
      ? verifimeDisconnect.isPending
      : app.id === "xpm"
        ? xpmDisconnect.isPending
        : disconnect.isPending;

  // Resolve org name: prefer live xeroStatus, fall back to connection row
  const orgName =
    app.provider === "XERO"
      ? (xeroStatus?.tenant?.name ?? status.externalOrgName ?? null)
      : (status.externalOrgName ?? null);

  // Determine if this is a warning-level state that needs a Reconnect button
  const needsReconnect =
    status.isConnected &&
    (status.tone === "warning" || status.tone === "critical") &&
    !!app.oauthPath;

  return (
    <>
      <DisconnectConfirmModal
        appName={app.name}
        open={confirmOpen}
        isPending={isDisconnecting}
        error={disconnectError}
        onCancel={() => setConfirmOpen(false)}
        onConfirm={handleConfirmDisconnect}
      />

      {/* Success / error toast */}
      {toast ? (
        <div
          className={cn(
            "fixed bottom-5 right-5 z-[250] rounded-xl border px-4 py-3 text-sm shadow-lg",
            toast.type === "success"
              ? "border-emerald-300/50 bg-emerald-50 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
              : "border-destructive/30 bg-destructive/10 text-destructive",
          )}
        >
          {toast.text}
        </div>
      ) : null}

      {isLoading ? (
        <ConnectionPanelSkeleton />
      ) : (
        <div className="space-y-2">
          {/* Status badge */}
          {status.isConnected && (
            <StatusBadge label={status.label} tone={status.tone} />
          )}

          {/* Connected org name */}
          {status.isConnected && orgName && (
            <div className="flex items-center justify-center gap-1.5 px-2 py-1">
              <Building2 className="w-3.5 h-3.5 shrink-0 text-muted-foreground" />
              <span className="text-xs text-muted-foreground font-medium truncate" title={orgName}>
                {orgName}
              </span>
            </div>
          )}

          {/* Connect error */}
          {connectError && (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive text-center">
              {connectError}
            </p>
          )}

          {/* Reconnect button (warning / critical states) */}
          {needsReconnect && (
            <Button
              className="w-full"
              onClick={() => void handleConnect()}
              disabled={connecting}
            >
              {connecting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  Connecting…
                </>
              ) : (
                <>
                  <RefreshCcw className="w-3.5 h-3.5 mr-1.5" />
                  Reconnect to {app.name}
                </>
              )}
            </Button>
          )}

          {/* First-time connect button */}
          {!status.isConnected && app.oauthPath && (
            <Button
              className="w-full"
              onClick={() => void handleConnect()}
              disabled={connecting}
            >
              {connecting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" />
                  Connecting…
                </>
              ) : (
                `Connect ${app.name}`
              )}
            </Button>
          )}

          {/* VerifiMe custom connect */}
          {!status.isConnected && app.id === "verifime" && (
            <Button
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white"
              onClick={onVerifimeConnect}
            >
              Connect VerifiMe
            </Button>
          )}

          {/* No integration available */}
          {!status.isConnected && !app.oauthPath && app.id !== "verifime" && (
            <Button className="w-full" disabled>
              Not available
            </Button>
          )}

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

          {/* Manage Organisations (Xero/QuickBooks/MYOB) */}
          {status.isConnected && (app.provider === "XERO" || app.provider === "QUICKBOOKS" || app.provider === "MYOB") && onManageOrgs && (
            <button
              onClick={onManageOrgs}
              className="flex items-center justify-center gap-1.5 w-full px-4 py-2 text-xs font-medium text-muted-foreground border border-border/60 dark:border-white/10 rounded-xl hover:bg-muted hover:text-foreground transition-colors"
            >
              <Building2 className="w-3 h-3" />
              Manage Organisations
            </button>
          )}

          {/* Disconnect */}
          {status.isConnected && (app.provider || app.id === "verifime" || app.id === "xpm") && (
            <button
              onClick={handleDisconnectClick}
              disabled={isDisconnecting}
              className="flex items-center justify-center gap-1.5 w-full px-4 py-2 text-xs font-medium text-muted-foreground border border-border/60 dark:border-white/10 rounded-xl hover:bg-muted hover:text-destructive hover:border-destructive/30 transition-colors disabled:opacity-50"
            >
              <Unplug className="w-3 h-3" />
              Disconnect
            </button>
          )}

          {/* Open Hub — only when connected and healthy */}
          {status.isConnected && status.tone === "ok" && hubRoute && (
            <Link
              href={hubRoute}
              className="flex items-center justify-center gap-2 w-full px-4 py-2 border border-border/60 dark:border-white/10 text-sm font-medium text-muted-foreground rounded-xl hover:bg-muted hover:text-foreground transition-colors"
            >
              <LayoutDashboard className="w-4 h-4" />
              Open {app.name} Data Management
            </Link>
          )}

          {app.requiresSubscription && (
            <p className="text-[11px] text-muted-foreground text-center">
              Requires {app.requiresSubscription} subscription
            </p>
          )}
        </div>
      )}
    </>
  );
}

/* ── Main detail page ────────────────────────────── */
export function AppDetailPage({ id }: { id: string }) {
  const [showMore, setShowMore] = useState(false);
  const [showVerifimeOnboarding, setShowVerifimeOnboarding] = useState(false);
  const [showTenantsModal, setShowTenantsModal] = useState(false);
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

      {/* Xero multi-org modal */}
      {app.id === "xero" && (
        <XeroTenantsModal
          open={showTenantsModal}
          onClose={() => setShowTenantsModal(false)}
        />
      )}

      {/* QuickBooks multi-org modal */}
      {app.id === "quickbooks" && (
        <QuickbooksOrgManagerModal
          open={showTenantsModal}
          onClose={() => setShowTenantsModal(false)}
        />
      )}

      {/* MYOB multi-org modal */}
      {app.id === "myob" && (
        <MyobOrgManagerModal
          open={showTenantsModal}
          onClose={() => setShowTenantsModal(false)}
        />
      )}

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
              <MarketplaceProviderLogo
                id={app.id}
                size={48}
                fallbackLetter={app.logo.initials}
                fallbackBg={app.logo.bg}
              />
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

            <ConnectionPanel
              app={app}
              onVerifimeConnect={() => setShowVerifimeOnboarding(true)}
              onManageOrgs={
                app.id === "xero" || app.id === "quickbooks" || app.id === "myob"
                  ? () => setShowTenantsModal(true)
                  : undefined
              }
            />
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
                {app.id === "xero" ? (
                  <XeroScopesPanel />
                ) : (
                  <p className="text-xs text-muted-foreground">Standard OAuth scopes</p>
                )}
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
                  <p className="text-xs text-muted-foreground">Active subscription required</p>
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

            {/* Setup guide link — links to hub page when available */}
            {HUB_ROUTES[app.id] ? (
              <Link
                href={HUB_ROUTES[app.id]}
                className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 border border-border/60 dark:border-white/10 text-sm text-muted-foreground rounded-xl hover:bg-muted hover:text-foreground transition-colors"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                Open {app.name} hub
              </Link>
            ) : (
              <a
                href="https://developer.xero.com/documentation/guides/getting-started/"
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 border border-border/60 dark:border-white/10 text-sm text-muted-foreground rounded-xl hover:bg-muted hover:text-foreground transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                View setup guide
              </a>
            )}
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
                      style={{ backgroundColor: SLIDE_ACCENT[i % SLIDE_ACCENT.length] }}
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
