"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useRouter, useSearchParams } from "next/navigation";
import {
  getOAuthAuthorizeUrl,
  useDisconnectIntegrationMutation,
  useEnqueueSyncMutation,
  useIntegrationsQuery,
  useXeroConnectionStatusQuery,
  type AccountingProvider,
  type IntegrationConnectionRow,
} from "@/hooks/use-integrations-catalog";
import { PiIntelligenceHub } from "@/components/pi-intelligence/PiIntelligenceHub";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Mail,
  RefreshCw,
  Search,
  Settings,
  Unplug,
  X,
  Zap,
} from "lucide-react";
import { apiErrorMessage } from "@/lib/api-client";
import { ConfirmDialog } from "@/components/common/AppDialog";

type CatalogItem = {
  id: "XERO" | "MYOB" | "QUICKBOOKS" | "GMAIL" | "OUTLOOK";
  name: string;
  description: string;
  accent: string;
  badgeColor: string;
  logo: string;
  searchBlob: string;
  category: "accounting" | "communication";
  comingSoon?: boolean;
  supportsSync: boolean;
};

const CATALOG: CatalogItem[] = [
  {
    id: "XERO",
    name: "Xero",
    description: "GST, invoices, contacts and payroll — fully synced into Portal 360.",
    accent: "from-sky-500/15 to-blue-600/5 dark:from-sky-500/10 dark:to-blue-900/10",
    badgeColor: "bg-sky-500/15 text-sky-700 dark:text-sky-300",
    logo: "𝕏",
    searchBlob: "xero accounting cloud gst bas invoices contacts payroll bank feeds practice australia nz",
    category: "accounting",
    supportsSync: true,
  },
  {
    id: "MYOB",
    name: "MYOB",
    description: "Ledger and tax workflows synced from your MYOB file.",
    accent: "from-violet-500/15 to-fuchsia-600/5 dark:from-violet-500/10 dark:to-fuchsia-900/10",
    badgeColor: "bg-violet-500/15 text-violet-700 dark:text-violet-300",
    logo: "M",
    searchBlob: "myob accountright essentials business ledger tax supplier customer australia",
    category: "accounting",
    supportsSync: true,
  },
  {
    id: "QUICKBOOKS",
    name: "QuickBooks Online",
    description: "QBO customers, suppliers and financials synced for your firm.",
    accent: "from-emerald-500/15 to-teal-600/5 dark:from-emerald-500/10 dark:to-teal-900/10",
    badgeColor: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
    logo: "Q",
    searchBlob: "quickbooks qbo intuit online financials customer supplier gst australia",
    category: "accounting",
    supportsSync: true,
  },
  {
    id: "GMAIL",
    name: "Gmail",
    description: "Send and receive email using your Google Workspace or Gmail account.",
    accent: "from-red-500/15 to-amber-500/5 dark:from-red-500/10 dark:to-amber-900/10",
    badgeColor: "bg-red-500/15 text-red-700 dark:text-red-300",
    logo: "G",
    searchBlob: "gmail google mail workspace smtp send inbox",
    category: "communication",
    supportsSync: false,
  },
  {
    id: "OUTLOOK",
    name: "Microsoft 365",
    description: "Send and receive mail via Microsoft Graph — Outlook and Exchange Online.",
    accent: "from-blue-600/15 to-slate-600/5 dark:from-blue-600/10 dark:to-slate-900/10",
    badgeColor: "bg-blue-600/15 text-blue-700 dark:text-blue-300",
    logo: "⊞",
    searchBlob: "outlook microsoft 365 exchange m365 graph email teams",
    category: "communication",
    supportsSync: false,
  },
];

function connectionFor(list: IntegrationConnectionRow[] | undefined, id: CatalogItem["id"]) {
  return list?.find((c) => c.provider === id);
}

function catalogMatchesQuery(item: CatalogItem, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const terms = q.split(/\s+/).filter(Boolean);
  const hay = `${item.name} ${item.description} ${item.searchBlob}`.toLowerCase();
  return terms.every((t) => hay.includes(t));
}

function connectionHealth(conn: IntegrationConnectionRow | undefined) {
  if (!conn) return { label: "Not connected", tone: "neutral" as const };
  if (conn.lastSyncError) return { label: "Needs attention", tone: "warning" as const };
  if (conn.tokenExpiresAt && new Date(conn.tokenExpiresAt).getTime() < Date.now() + 15 * 60 * 1000) {
    return { label: "Reconnect soon", tone: "warning" as const };
  }
  return { label: "Connected", tone: "ok" as const };
}

function IntegrationCardSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border/50 bg-muted/10 p-5 dark:border-white/10" aria-hidden>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="size-11 animate-pulse rounded-xl bg-muted" />
          <div className="space-y-1.5">
            <div className="h-4 w-24 animate-pulse rounded bg-muted" />
            <div className="h-3 w-16 animate-pulse rounded bg-muted/70" />
          </div>
        </div>
        <div className="h-5 w-20 animate-pulse rounded-full bg-muted" />
      </div>
      <div className="h-3 w-full animate-pulse rounded bg-muted/70" />
      <div className="h-3 w-4/5 animate-pulse rounded bg-muted/50" />
      <div className="h-9 w-28 animate-pulse rounded-lg bg-muted/60" />
    </div>
  );
}

export function IntegrationsMarketplace() {
  const marketplaceEnabled =
    (process.env.NEXT_PUBLIC_XERO_MARKETPLACE_ENABLED ?? "true").toLowerCase() !== "false";
  const router = useRouter();
  const qc = useQueryClient();
  const { data: connections = [], isLoading, refetch, isError } = useIntegrationsQuery();
  const disconnect = useDisconnectIntegrationMutation();
  const enqueue = useEnqueueSyncMutation();
  const { data: xeroStatus } = useXeroConnectionStatusQuery(true);
  const [busy, setBusy] = React.useState<CatalogItem["id"] | null>(null);
  const [connectErr, setConnectErr] = React.useState<string | null>(null);
  const [disconnectTarget, setDisconnectTarget] = React.useState<CatalogItem | null>(null);
  const [detailItem, setDetailItem] = React.useState<CatalogItem | null>(null);
  const [oauthBanner, setOauthBanner] = React.useState<{ kind: "ok" | "err"; message: string } | null>(null);
  const oauthReturnHandled = React.useRef(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  const searchParams = useSearchParams();
  const connectProvider = (searchParams.get("connect") ?? "").toUpperCase();

  const filteredCatalog = React.useMemo(
    () => CATALOG.filter((c) => catalogMatchesQuery(c, searchQuery)),
    [searchQuery],
  );
  const accountingCatalog = React.useMemo(
    () => filteredCatalog.filter((c) => c.category === "accounting" && !c.comingSoon),
    [filteredCatalog],
  );
  const communicationCatalog = React.useMemo(
    () => filteredCatalog.filter((c) => c.category === "communication" && !c.comingSoon),
    [filteredCatalog],
  );
  const plannedCatalog = React.useMemo(
    () => filteredCatalog.filter((c) => c.comingSoon),
    [filteredCatalog],
  );
  const connectedCount = React.useMemo(
    () => CATALOG.filter((c) => connectionFor(connections, c.id)).length,
    [connections],
  );

  React.useEffect(() => {
    if (oauthReturnHandled.current) return;
    const cr = searchParams.get("connect_result");
    if (!cr) return;
    oauthReturnHandled.current = true;
    void refetch();
    if (cr === "XERO" || cr === "GMAIL" || cr === "OUTLOOK" || cr === "QUICKBOOKS" || cr === "MYOB") {
      const rs = searchParams.get("result");
      if (rs === "success") {
        void qc.invalidateQueries({ queryKey: ["integrations", "synced"] });
        void qc.invalidateQueries({ queryKey: ["integrations", "quickbooks", "status"] });
        void qc.invalidateQueries({ queryKey: ["integrations", "myob", "status"] });
        const needsCompany = searchParams.get("needs_company") === "true";
        const successMessage =
          cr === "XERO"
            ? "Xero connected. Open Marketplace → Xero hub and click Run full sync — new data is not shown until sync completes."
            : cr === "QUICKBOOKS"
              ? "QuickBooks connected. Open the QuickBooks hub and click Run full sync to import your data."
              : cr === "MYOB"
                ? needsCompany
                  ? "MYOB connected. Open the MYOB hub to select your company file, then run a full sync."
                  : "MYOB connected. Open the MYOB hub and click Run full sync to import your data."
                : `${cr === "GMAIL" ? "Gmail" : "Outlook"} connected. You can now send mail from Communication → Inbox.`;
        setOauthBanner({ kind: "ok", message: successMessage });
      } else if (rs === "error") {
        const er = searchParams.get("error");
        const ec = searchParams.get("error_code");
        setOauthBanner({
          kind: "err",
          message: er ? `${ec ? `[${ec}] ` : ""}${decodeURIComponent(er)}` : `${cr} callback failed.`,
        });
      }
    }
    router.replace("/marketplace", { scroll: false });
  }, [searchParams, refetch, router, qc]);

  const connect = async (id: CatalogItem["id"]) => {
    const path =
      id === "XERO" ? "xero" :
      id === "MYOB" ? "myob" :
      id === "QUICKBOOKS" ? "quickbooks" :
      id === "GMAIL" ? "gmail" : "outlook";
    setConnectErr(null);
    setBusy(id);
    try {
      const { url } = await getOAuthAuthorizeUrl(path);
      window.location.href = url;
    } catch (e) {
      setBusy(null);
      setConnectErr(apiErrorMessage(e));
    }
  };

  React.useEffect(() => {
    if (isLoading) return;
    if (connectProvider !== "XERO") return;
    const xeroConn = connectionFor(connections, "XERO");
    if (xeroConn) return;
    if (busy) return;
    void connect("XERO");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectProvider, connections, isLoading]);

  const renderCard = (app: CatalogItem) => {
    const conn = connectionFor(connections, app.id);
    const connected = Boolean(conn);
    const health = connectionHealth(conn);

    return (
      <div
        key={app.id}
        className={cn(
          "group relative flex flex-col rounded-2xl border border-border/60 bg-gradient-to-br p-5 transition-all hover:border-border/80 hover:shadow-md dark:border-white/10 dark:hover:border-white/20",
          app.accent,
        )}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-xl border border-border/40 bg-background text-lg font-bold shadow-sm dark:border-white/10",
            )}>
              {app.logo}
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-foreground dark:text-white">{app.name}</h3>
              <span className={cn(
                "mt-0.5 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide",
                app.comingSoon
                  ? "bg-muted text-muted-foreground"
                  : connected
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-muted/60 text-muted-foreground",
              )}>
                {app.comingSoon ? "Coming soon" : connected ? health.label : "Not connected"}
              </span>
            </div>
          </div>
          {health.tone === "warning" && !app.comingSoon && (
            <span className="shrink-0 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
              {health.label}
            </span>
          )}
        </div>

        {/* Description */}
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{app.description}</p>

        {/* Sync info */}
        {connected && (
          <div className="mt-3 space-y-0.5 rounded-xl border border-border/40 bg-background/60 px-3 py-2.5 dark:border-white/10">
            <p className="text-[11px] text-muted-foreground">
              <span className="font-medium text-foreground">{conn?.externalOrgName?.trim() || "—"}</span>
            </p>
            <p className="text-[11px] text-muted-foreground">
              Last sync: {conn?.lastSyncAt ? new Date(conn.lastSyncAt).toLocaleString() : "Not run yet"}
            </p>
            {conn?.lastSyncError && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400">{conn.lastSyncError}</p>
            )}
          </div>
        )}

        {/* Actions */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {app.comingSoon ? (
            <span className="inline-flex h-9 items-center rounded-lg border border-border/50 bg-muted/40 px-3 text-xs font-medium text-muted-foreground">
              On the roadmap
            </span>
          ) : !connected ? (
            <Button
              size="sm"
              className="h-9 gap-1.5 rounded-lg bg-[#6366F1] px-4 text-sm font-medium text-white hover:bg-[#5558E3]"
              disabled={busy === app.id || !marketplaceEnabled}
              onClick={() => void connect(app.id)}
            >
              {busy === app.id ? (
                <span className="flex items-center gap-1.5">
                  <span className="size-3 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                  Connecting…
                </span>
              ) : (
                <>
                  <Zap className="size-3.5" />
                  Connect
                </>
              )}
            </Button>
          ) : (
            <>
              {app.supportsSync && (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-9 gap-1.5 rounded-lg px-3 text-xs"
                  disabled={enqueue.isPending}
                  onClick={() => enqueue.mutate(app.id as AccountingProvider)}
                >
                  <RefreshCw className={cn("size-3.5", enqueue.isPending && "animate-spin")} />
                  Sync now
                </Button>
              )}
              {(app.id === "XERO" || app.id === "QUICKBOOKS" || app.id === "MYOB") && (
                <Link
                  href={
                    app.id === "XERO" ? "/marketplace/xero"
                    : app.id === "QUICKBOOKS" ? "/marketplace/quickbooks"
                    : "/marketplace/myob"
                  }
                  title="Integration settings & overview"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border/60 bg-background text-muted-foreground transition hover:bg-muted hover:text-foreground"
                >
                  <Settings className="size-4" />
                </Link>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="h-9 gap-1 px-2 text-xs text-muted-foreground hover:text-destructive"
                disabled={disconnect.isPending}
                onClick={() => setDisconnectTarget(app)}
              >
                <Unplug className="size-3.5" />
                Disconnect
              </Button>
            </>
          )}
        </div>
      </div>
    );
  };

  const renderSection = (title: string, subtitle: string, items: CatalogItem[], icon: React.ReactNode) => {
    if (items.length === 0) return null;
    return (
      <section className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl border border-border/60 bg-background text-muted-foreground shadow-sm">
            {icon}
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">{title}</h2>
            <p className="text-xs text-muted-foreground">{subtitle}</p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map(renderCard)}
        </div>
      </section>
    );
  };

  return (
    <div className="w-full space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <ConfirmDialog
        open={disconnectTarget !== null}
        onOpenChange={(open) => !open && setDisconnectTarget(null)}
        title="Disconnect integration?"
        description={disconnectTarget ? `Disconnect ${disconnectTarget.name}? You can reconnect later.` : undefined}
        confirmLabel="Disconnect"
        cancelLabel="Cancel"
        variant="danger"
        loading={disconnect.isPending}
        onConfirm={async () => {
          if (!disconnectTarget) return;
          await disconnect.mutateAsync(disconnectTarget.id);
        }}
      />

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border/50 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-foreground dark:text-white">Marketplace</h1>
            {!isLoading && (
              <span className="rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                {connectedCount} / {CATALOG.length} connected
              </span>
            )}
          </div>
          <p className="mt-1 max-w-xl text-sm text-muted-foreground">
            Connect your accounting and communication tools. Data syncs automatically once connected.
          </p>
        </div>
        <Button variant="ghost" size="sm" className="h-9 shrink-0 px-4 text-sm" onClick={() => void refetch()}>
          <RefreshCw className="mr-1.5 size-3.5" />
          Refresh
        </Button>
      </div>

      {/* Banners */}
      {!marketplaceEnabled && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          Marketplace integrations are temporarily disabled by workspace configuration.
        </div>
      )}
      {oauthBanner && (
        <div className={cn(
          "flex items-start gap-3 rounded-xl border px-4 py-3 text-sm",
          oauthBanner.kind === "ok"
            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100"
            : "border-destructive/35 bg-destructive/10 text-destructive",
        )}>
          <CheckCircle2 className={cn("mt-0.5 size-4 shrink-0", oauthBanner.kind === "err" && "text-destructive")} />
          <p>{oauthBanner.message}</p>
          <button onClick={() => setOauthBanner(null)} className="ml-auto shrink-0 rounded-md p-0.5 opacity-70 hover:opacity-100">
            <X className="size-4" />
          </button>
        </div>
      )}
      {connectErr && (
        <div className="flex items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <p className="flex-1">{connectErr}</p>
          <button onClick={() => setConnectErr(null)} className="shrink-0 rounded-md p-0.5 opacity-70 hover:opacity-100">
            <X className="size-4" />
          </button>
        </div>
      )}
      {enqueue.isError && (
        <p className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Sync failed: {apiErrorMessage(enqueue.error)}
        </p>
      )}

      {/* Search */}
      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search integrations…"
          className="h-10 rounded-xl border-border/70 bg-background pl-10 pr-10 text-sm"
          aria-label="Search integrations"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Clear search"
          >
            <X className="size-3.5" />
          </button>
        )}
      </div>

      {/* Catalog */}
      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5].map((i) => <IntegrationCardSkeleton key={i} />)}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-6 text-center text-sm text-destructive">
          Could not load integrations. <button className="underline" onClick={() => void refetch()}>Try again</button>
        </div>
      ) : filteredCatalog.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border/70 px-4 py-12 text-center dark:border-white/10">
          <p className="text-sm font-medium text-foreground">No results for &ldquo;{searchQuery}&rdquo;</p>
          <button className="mt-2 text-xs text-muted-foreground underline hover:text-foreground" onClick={() => setSearchQuery("")}>
            Clear search
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          {renderSection("Accounting", "Sync invoices, contacts, and GST with your accounting platform.", accountingCatalog, <span className="text-base">🧾</span>)}
          {renderSection("Communication", "Mailbox integrations for sending and receiving email.", communicationCatalog, <Mail className="size-4" />)}
          {plannedCatalog.length > 0 && (
            <section className="space-y-4">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-muted-foreground">Coming soon</h2>
                <div className="h-px flex-1 bg-border/50" />
              </div>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {plannedCatalog.map(renderCard)}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Detail panel */}
      {detailItem && (
        <div className="fixed inset-0 z-50 flex">
          <button className="h-full flex-1 bg-black/45 backdrop-blur-sm" onClick={() => setDetailItem(null)} aria-label="Close" />
          <aside className="h-full w-full max-w-sm overflow-y-auto border-l border-border/70 bg-background p-6 shadow-2xl dark:border-white/10">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex size-10 items-center justify-center rounded-xl border border-border/60 bg-muted/30 text-lg font-bold">
                  {detailItem.logo}
                </div>
                <div>
                  <h3 className="text-base font-semibold">{detailItem.name}</h3>
                  <p className="text-xs text-muted-foreground">Integration details</p>
                </div>
              </div>
              <Button variant="ghost" size="sm" className="shrink-0" onClick={() => setDetailItem(null)}>
                <X className="size-4" />
              </Button>
            </div>
            {(() => {
              const conn = connectionFor(connections, detailItem.id);
              const health = connectionHealth(conn);
              return (
                <div className="mt-5 space-y-3 text-sm">
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3 dark:border-white/10">
                    <p className="text-xs text-muted-foreground">Status</p>
                    <p className="mt-1 font-semibold">{health.label}</p>
                  </div>
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3 dark:border-white/10">
                    <p className="text-xs text-muted-foreground">Organisation</p>
                    <p className="mt-1 font-semibold">{conn?.externalOrgName || "Not linked"}</p>
                    {conn?.externalOrgId && <p className="text-xs text-muted-foreground">{conn.externalOrgId}</p>}
                  </div>
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3 dark:border-white/10">
                    <p className="text-xs text-muted-foreground">Token expires</p>
                    <p className="mt-1 font-semibold">{conn?.tokenExpiresAt ? new Date(conn.tokenExpiresAt).toLocaleString() : "N/A"}</p>
                  </div>
                  {detailItem.id === "XERO" && (
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3 dark:border-white/10">
                      <p className="text-xs text-muted-foreground">Xero readiness</p>
                      <p className="mt-1 font-semibold">
                        Accounting: {xeroStatus?.readiness.accounting ? "✓ Ready" : "Not ready"} ·{" "}
                        Practice Manager: {xeroStatus?.readiness.practiceManager ? "✓ Ready" : "Not ready"}
                      </p>
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {!conn ? (
                      <Button size="sm" disabled={!marketplaceEnabled} className="bg-[#6366F1] text-white hover:bg-[#5558E3]" onClick={() => { void connect(detailItem.id); setDetailItem(null); }}>
                        <Zap className="mr-1.5 size-3.5" /> Connect
                      </Button>
                    ) : (
                      <>
                        {detailItem.supportsSync && (
                          <Button size="sm" variant="outline" onClick={() => enqueue.mutate(detailItem.id as AccountingProvider)}>
                            <RefreshCw className="mr-1.5 size-3.5" /> Run sync
                          </Button>
                        )}
                        {(detailItem.id === "XERO" || detailItem.id === "QUICKBOOKS" || detailItem.id === "MYOB") && (
                          <Link
                            href={
                              detailItem.id === "XERO" ? "/marketplace/xero"
                              : detailItem.id === "QUICKBOOKS" ? "/marketplace/quickbooks"
                              : "/marketplace/myob"
                            }
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/60 bg-background px-3 text-xs font-medium text-foreground transition hover:bg-muted"
                            onClick={() => setDetailItem(null)}
                          >
                            <Settings className="size-3.5" /> Settings
                          </Link>
                        )}
                        <Button size="sm" variant="destructive" onClick={() => { setDisconnectTarget(detailItem); setDetailItem(null); }}>
                          <Unplug className="mr-1.5 size-3.5" /> Disconnect
                        </Button>
                      </>
                    )}
                  </div>
                </div>
              );
            })()}
          </aside>
        </div>
      )}

      {/* AI search */}
      <div className="border-t border-border/50 pt-6 dark:border-white/10">
        <PiIntelligenceHub embedded marketplaceSearch={searchQuery} />
      </div>
    </div>
  );
}
