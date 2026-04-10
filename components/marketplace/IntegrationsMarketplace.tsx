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
import { Blocks, Mail, RefreshCw, Search, Unplug, X } from "lucide-react";
import { apiErrorMessage } from "@/lib/api-client";
import { ConfirmDialog } from "@/components/common/AppDialog";

type CatalogItem = {
  id: "XERO" | "MYOB" | "QUICKBOOKS" | "GMAIL" | "OUTLOOK";
  name: string;
  description: string;
  accent: string;
  searchBlob: string;
  category: "accounting" | "communication";
  comingSoon?: boolean;
  /** Accounting apps enqueue background sync; mail OAuth does not. */
  supportsSync: boolean;
};

const CATALOG: CatalogItem[] = [
  {
    id: "XERO",
    name: "Xero",
    description: "GST, invoices, contacts — sync into Portal 360.",
    accent: "from-sky-500/10 to-blue-600/5",
    searchBlob:
      "xero accounting cloud gst bas invoices contacts payroll bank feeds practice australia nz",
    category: "accounting",
    supportsSync: true,
  },
  {
    id: "MYOB",
    name: "MYOB",
    description: "Ledger & tax workflows from your MYOB file.",
    accent: "from-violet-500/10 to-fuchsia-600/5",
    searchBlob:
      "myob accountright essentials business ledger tax supplier customer australia",
    category: "accounting",
    supportsSync: true,
    comingSoon: true,
  },
  {
    id: "QUICKBOOKS",
    name: "QuickBooks Online",
    description: "QBO customers & suppliers synced for your firm.",
    accent: "from-emerald-500/10 to-teal-600/5",
    searchBlob:
      "quickbooks qbo intuit online financials customer supplier gst australia",
    category: "accounting",
    supportsSync: true,
    comingSoon: true,
  },
  {
    id: "GMAIL",
    name: "Gmail",
    description: "Send email as your Google Workspace / Gmail account (OAuth).",
    accent: "from-red-500/10 to-amber-500/5",
    searchBlob: "gmail google mail workspace smtp send inbox",
    category: "communication",
    supportsSync: false,
  },
  {
    id: "OUTLOOK",
    name: "Microsoft 365 / Outlook",
    description: "Send email via Microsoft Graph (Outlook / Exchange Online).",
    accent: "from-blue-600/10 to-slate-600/5",
    searchBlob: "outlook microsoft 365 exchange m365 graph email teams",
    category: "communication",
    supportsSync: false,
  },
];

function connectionFor(
  list: IntegrationConnectionRow[] | undefined,
  id: CatalogItem["id"],
) {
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
  return { label: "Healthy", tone: "ok" as const };
}

function toneClasses(tone: "neutral" | "warning" | "ok") {
  if (tone === "ok") return "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300";
  if (tone === "warning") return "bg-amber-500/15 text-amber-700 dark:text-amber-300";
  return "bg-muted text-muted-foreground";
}

function IntegrationCardSkeleton() {
  return (
    <div
      className="flex flex-col rounded-xl border border-border/50 bg-muted/10 p-3.5 dark:border-white/10"
      aria-hidden
    >
      <div className="flex justify-between gap-2">
        <div className="space-y-1.5">
          <div className="h-4 w-24 animate-pulse rounded bg-muted" />
          <div className="h-3 w-36 animate-pulse rounded bg-muted/70" />
        </div>
        <div className="h-4 w-14 animate-pulse rounded-full bg-muted" />
      </div>
      <div className="mt-3 h-8 w-28 animate-pulse rounded-md bg-muted/60" />
    </div>
  );
}

export function IntegrationsMarketplace() {
  const marketplaceEnabled =
    (process.env.NEXT_PUBLIC_XERO_MARKETPLACE_ENABLED ?? "true").toLowerCase() !== "false";
  const router = useRouter();
  const qc = useQueryClient();
  const { data: connections = [], isLoading, refetch, isError } =
    useIntegrationsQuery();
  const disconnect = useDisconnectIntegrationMutation();
  const enqueue = useEnqueueSyncMutation();
  const { data: xeroStatus } = useXeroConnectionStatusQuery(true);
  const [busy, setBusy] = React.useState<CatalogItem["id"] | null>(null);
  const [connectErr, setConnectErr] = React.useState<string | null>(null);
  const [disconnectTarget, setDisconnectTarget] = React.useState<CatalogItem | null>(null);
  const [detailItem, setDetailItem] = React.useState<CatalogItem | null>(null);
  const [oauthBanner, setOauthBanner] = React.useState<{
    kind: "ok" | "err";
    message: string;
  } | null>(null);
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

  React.useEffect(() => {
    if (oauthReturnHandled.current) return;
    const cr = searchParams.get("connect_result");
    if (!cr) return;
    oauthReturnHandled.current = true;
    void refetch();
    if (cr === "XERO" || cr === "GMAIL" || cr === "OUTLOOK") {
      const rs = searchParams.get("result");
      if (rs === "success") {
        void qc.invalidateQueries({ queryKey: ["integrations", "synced"] });
        setOauthBanner({
          kind: "ok",
          message:
            cr === "XERO"
              ? "Xero connected. Open Marketplace → Xero hub and click Run full sync — new Xero data is not shown until sync completes."
              : `${cr === "GMAIL" ? "Gmail" : "Outlook"} connected. You can send mail from Communication → Inbox.`,
        });
      } else if (rs === "error") {
        const er = searchParams.get("error");
        const ec = searchParams.get("error_code");
        setOauthBanner({
          kind: "err",
          message: er
            ? `${ec ? `[${ec}] ` : ""}${decodeURIComponent(er)}`
            : `${cr} callback failed.`,
        });
      }
    }
    router.replace("/marketplace", { scroll: false });
  }, [searchParams, refetch, router, qc]);

  const connect = async (id: CatalogItem["id"]) => {
    const path =
      id === "XERO"
        ? "xero"
        : id === "MYOB"
          ? "myob"
          : id === "QUICKBOOKS"
            ? "quickbooks"
            : id === "GMAIL"
              ? "gmail"
              : "outlook";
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

  const renderCatalogSection = (
    title: string,
    description: string,
    items: CatalogItem[],
    icon: React.ReactNode,
  ) => {
    if (items.length === 0) return null;
    return (
      <section className="space-y-3">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 inline-flex size-8 items-center justify-center rounded-xl border border-border/60 bg-background text-muted-foreground">
            {icon}
          </span>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-foreground">{title}</h2>
            <p className="text-xs text-muted-foreground">{description}</p>
          </div>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {items.map((app) => {
            const conn = connectionFor(connections, app.id);
            const connected = Boolean(conn);
            const health = connectionHealth(conn);
            return (
              <div
                key={app.id}
                className={cn(
                  "flex flex-col justify-between rounded-xl border border-border/60 bg-gradient-to-br p-4 dark:border-white/10",
                  app.accent,
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-foreground dark:text-white">{app.name}</h3>
                    <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{app.description}</p>
                  </div>
                  <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", toneClasses(health.tone))}>
                    {health.label}
                  </span>
                </div>
                <div className="mt-2 space-y-1">
                  <p className="truncate text-[11px] text-muted-foreground">
                    Org: {conn?.externalOrgName?.trim() || "Not linked"}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Last sync: {conn?.lastSyncAt ? new Date(conn.lastSyncAt).toLocaleString() : "Not run"}
                  </p>
                  {conn?.lastSyncError ? <p className="text-[11px] text-amber-600">{conn.lastSyncError}</p> : null}
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {!connected ? (
                    <Button
                      size="sm"
                      className="h-9 rounded-md bg-[#6366F1] px-3 text-sm text-white hover:bg-[#5558E3]"
                      disabled={busy === app.id || app.comingSoon || !marketplaceEnabled}
                      onClick={() => void connect(app.id)}
                    >
                      {app.comingSoon ? "Planned" : busy === app.id ? "…" : "Connect"}
                    </Button>
                  ) : (
                    <>
                      {app.supportsSync ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 gap-1.5 rounded-md px-3 text-sm"
                          disabled={enqueue.isPending}
                          onClick={() => enqueue.mutate(app.id as AccountingProvider)}
                        >
                          <RefreshCw className="size-3.5" /> Sync
                        </Button>
                      ) : null}
                      {app.id === "XERO" ? (
                        <Link
                          href="/marketplace/xero"
                          className="inline-flex h-9 items-center justify-center rounded-md bg-secondary px-3 text-xs font-medium text-secondary-foreground ring-offset-background transition-colors hover:bg-secondary/90"
                        >
                          Xero hub
                        </Link>
                      ) : null}
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-9 rounded-md px-3 text-xs"
                        onClick={() => setDetailItem(app)}
                      >
                        Details
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-9 gap-1 px-2 text-xs text-destructive hover:text-destructive"
                        disabled={disconnect.isPending}
                        onClick={() => setDisconnectTarget(app)}
                      >
                        <Unplug className="size-3.5" /> Disconnect
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="w-full max-w-none space-y-5 px-4 py-4 sm:px-6 lg:px-8">
      {!marketplaceEnabled ? (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          Marketplace integrations are temporarily disabled by workspace configuration.
        </div>
      ) : null}
      <ConfirmDialog
        open={disconnectTarget !== null}
        onOpenChange={(open) => !open && setDisconnectTarget(null)}
        title="Disconnect integration?"
        description={
          disconnectTarget
            ? `Disconnect ${disconnectTarget.name}? You can reconnect later.`
            : undefined
        }
        confirmLabel="Disconnect"
        cancelLabel="Cancel"
        variant="danger"
        loading={disconnect.isPending}
        onConfirm={async () => {
          if (!disconnectTarget) return;
          await disconnect.mutateAsync(disconnectTarget.id);
        }}
      />

      <div className="border-b border-border/50 pb-4">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground dark:text-white">Marketplace</h1>
        <p className="mt-1 text-sm text-muted-foreground">Connect tools, monitor health, and manage sync from one place.</p>
      </div>

      {oauthBanner ? (
        <p
          className={cn(
            "rounded-lg border px-3 py-2 text-xs",
            oauthBanner.kind === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100"
              : "border-destructive/35 bg-destructive/10 text-destructive",
          )}
        >
          {oauthBanner.message}
        </p>
      ) : null}
      {connectErr ? (
        <p className="rounded-lg border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {connectErr}
        </p>
      ) : null}
      {enqueue.isError ? (
        <p className="rounded-lg border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          Sync: {apiErrorMessage(enqueue.error)}
        </p>
      ) : null}
      {disconnect.isError ? (
        <p className="rounded-lg border border-destructive/35 bg-destructive/10 px-3 py-2 text-xs text-destructive">
          {apiErrorMessage(disconnect.error)}
        </p>
      ) : null}

      <section className="space-y-3">
        <div className="flex flex-1 flex-wrap items-center justify-end gap-3 sm:min-w-0 sm:max-w-lg">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search integrations..."
              className="h-11 rounded-lg border-border/70 bg-background pl-11 pr-11 text-sm"
              aria-label="Search integrations"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-1 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted"
                aria-label="Clear search"
              >
                <X className="size-3.5" />
              </button>
            ) : null}
          </div>
          <Button variant="ghost" size="sm" className="h-11 shrink-0 px-4 text-sm" onClick={() => void refetch()}>
            Refresh
          </Button>
        </div>
        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <IntegrationCardSkeleton />
            <IntegrationCardSkeleton />
            <IntegrationCardSkeleton />
            <IntegrationCardSkeleton />
            <IntegrationCardSkeleton />
          </div>
        ) : isError ? (
          <p className="text-xs text-destructive">Could not load connections.</p>
        ) : filteredCatalog.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border/70 px-4 py-6 text-center dark:border-white/10">
            <p className="text-sm text-foreground">No match for &ldquo;{searchQuery}&rdquo;</p>
            <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => setSearchQuery("")}>
              Clear search
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {renderCatalogSection("Accounting integrations", "Xero billing, contacts, and accounting sync controls.", accountingCatalog, <Blocks className="size-4" />)}
            {renderCatalogSection("Communication integrations", "Mailbox integrations used in Communication Center.", communicationCatalog, <Mail className="size-4" />)}
            {renderCatalogSection("Planned integrations", "Queued for rollout after current core providers.", plannedCatalog, <Blocks className="size-4" />)}
          </div>
        )}
      </section>

      <div className="border-t border-border/50 pt-5 dark:border-white/10">
        <PiIntelligenceHub embedded marketplaceSearch={searchQuery} />
      </div>

      {detailItem ? (
        <div className="fixed inset-0 z-50 flex">
          <button className="h-full flex-1 bg-black/45" onClick={() => setDetailItem(null)} aria-label="Close details" />
          <aside className="h-full w-full max-w-md overflow-y-auto border-l border-border/70 bg-background p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Integration details</p>
                <h3 className="mt-1 text-lg font-semibold">{detailItem.name}</h3>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setDetailItem(null)}>Close</Button>
            </div>
            {(() => {
              const conn = connectionFor(connections, detailItem.id);
              const health = connectionHealth(conn);
              return (
                <div className="mt-5 space-y-3 text-sm">
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                    <p className="text-xs text-muted-foreground">Status</p>
                    <p className="mt-1 font-medium">{health.label}</p>
                  </div>
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                    <p className="text-xs text-muted-foreground">Organisation / tenant</p>
                    <p className="mt-1 font-medium">{conn?.externalOrgName || "Not linked"}</p>
                    <p className="text-xs text-muted-foreground">{conn?.externalOrgId || "No tenant id yet"}</p>
                  </div>
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                    <p className="text-xs text-muted-foreground">Token expiry</p>
                    <p className="mt-1 font-medium">{conn?.tokenExpiresAt ? new Date(conn.tokenExpiresAt).toLocaleString() : "N/A"}</p>
                  </div>
                  {detailItem.id === "XERO" ? (
                    <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                      <p className="text-xs text-muted-foreground">Xero readiness</p>
                      <p className="mt-1 font-medium">
                        Accounting: {xeroStatus?.readiness.accounting ? "ready" : "not ready"} · Practice Manager:{" "}
                        {xeroStatus?.readiness.practiceManager ? "ready" : "not ready"}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Freshness window:{" "}
                        {xeroStatus?.tokenFreshnessWindowMinutes != null
                          ? `${xeroStatus.tokenFreshnessWindowMinutes} minutes`
                          : "unknown"}
                      </p>
                    </div>
                  ) : null}
                  <div className="rounded-xl border border-border/60 bg-muted/20 p-3">
                    <p className="text-xs text-muted-foreground">Quick actions</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {!conn ? (
                        <Button size="sm" disabled={!marketplaceEnabled} onClick={() => void connect(detailItem.id)}>
                          Connect
                        </Button>
                      ) : (
                        <>
                          {detailItem.supportsSync ? (
                            <Button size="sm" variant="outline" onClick={() => enqueue.mutate(detailItem.id as AccountingProvider)}>Run sync</Button>
                          ) : null}
                          <Button size="sm" variant="destructive" onClick={() => setDisconnectTarget(detailItem)}>
                            Disconnect
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}
          </aside>
        </div>
      ) : null}
    </div>
  );
}
