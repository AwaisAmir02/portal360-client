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
  type IntegrationConnectionRow,
} from "@/hooks/use-integrations-catalog";
import { PiIntelligenceHub } from "@/components/pi-intelligence/PiIntelligenceHub";
import Link from "next/link";
import { Mail, RefreshCw, Search, Unplug, X } from "lucide-react";
import { apiErrorMessage } from "@/lib/api-client";
import { ConfirmDialog } from "@/components/common/AppDialog";

type CatalogItem = {
  id: "XERO" | "MYOB" | "QUICKBOOKS";
  name: string;
  description: string;
  accent: string;
  searchBlob: string;
};

const CATALOG: CatalogItem[] = [
  {
    id: "XERO",
    name: "Xero",
    description: "GST, invoices, contacts — sync into Portal 360.",
    accent: "from-sky-500/10 to-blue-600/5",
    searchBlob:
      "xero accounting cloud gst bas invoices contacts payroll bank feeds practice australia nz",
  },
  {
    id: "MYOB",
    name: "MYOB",
    description: "Ledger & tax workflows from your MYOB file.",
    accent: "from-violet-500/10 to-fuchsia-600/5",
    searchBlob:
      "myob accountright essentials business ledger tax supplier customer australia",
  },
  {
    id: "QUICKBOOKS",
    name: "QuickBooks Online",
    description: "QBO customers & suppliers synced for your firm.",
    accent: "from-emerald-500/10 to-teal-600/5",
    searchBlob:
      "quickbooks qbo intuit online financials customer supplier gst australia",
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

function emailSectionMatchesQuery(query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const hay =
    "microsoft outlook email calendar m365 graph google workspace gmail coming soon".toLowerCase();
  const terms = q.split(/\s+/).filter(Boolean);
  return terms.every((t) => hay.includes(t));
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
  const router = useRouter();
  const qc = useQueryClient();
  const { data: connections = [], isLoading, refetch, isError } =
    useIntegrationsQuery();
  const disconnect = useDisconnectIntegrationMutation();
  const enqueue = useEnqueueSyncMutation();
  const [busy, setBusy] = React.useState<CatalogItem["id"] | null>(null);
  const [connectErr, setConnectErr] = React.useState<string | null>(null);
  const [disconnectTarget, setDisconnectTarget] = React.useState<CatalogItem | null>(null);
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
  const showEmailSection = emailSectionMatchesQuery(searchQuery);

  React.useEffect(() => {
    if (oauthReturnHandled.current) return;
    const cr = searchParams.get("connect_result");
    if (!cr) return;
    oauthReturnHandled.current = true;
    void refetch();
    if (cr === "XERO") {
      const rs = searchParams.get("result");
      if (rs === "success") {
        void qc.invalidateQueries({ queryKey: ["integrations", "synced"] });
        setOauthBanner({
          kind: "ok",
          message: "Xero connected. Sync runs in the background; refresh if contacts are empty.",
        });
      } else if (rs === "error") {
        const er = searchParams.get("error");
        setOauthBanner({
          kind: "err",
          message: er ? decodeURIComponent(er) : "Xero callback failed.",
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
          : "quickbooks";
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

  return (
    <div className="w-full max-w-none space-y-5 px-4 py-4 sm:px-6 lg:px-8">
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
        <h1 className="text-2xl font-semibold tracking-tight text-foreground dark:text-white">
          Integrations
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Xero · MYOB · QuickBooks ·{" "}
          <Link href="/team" className="text-[#6366F1] underline-offset-2 hover:underline">
            Team
          </Link>
        </p>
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

      <section id="accounting-apps" className="scroll-mt-20 space-y-2">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:text-sm">
            Accounting
          </h2>
          <div className="flex flex-1 flex-wrap items-center justify-end gap-3 sm:min-w-0 sm:max-w-lg">
            <div className="relative min-w-0 flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search apps & contacts…"
                className="h-11 rounded-lg border-border/70 bg-background pl-11 pr-11 text-sm"
                aria-label="Search integrations and contacts"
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
        </div>

        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-3">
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
          <div className="grid gap-3 sm:grid-cols-3">
            {filteredCatalog.map((app) => {
              const conn = connectionFor(connections, app.id);
              const connected = Boolean(conn);
              return (
                <div
                  key={app.id}
                  className={cn(
                    "flex flex-col justify-between rounded-lg border border-border/60 bg-gradient-to-br p-3.5 dark:border-white/10",
                    app.accent,
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-foreground dark:text-white">{app.name}</h3>
                      <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{app.description}</p>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase",
                        connected
                          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                          : "bg-muted text-muted-foreground",
                      )}
                    >
                      {connected ? "On" : "Off"}
                    </span>
                  </div>
                  {conn?.externalOrgName ? (
                    <p className="mt-1.5 truncate text-xs text-muted-foreground" title={conn.externalOrgName}>
                      {conn.externalOrgName}
                    </p>
                  ) : null}
                  {conn?.lastSyncError ? (
                    <p className="mt-0.5 text-xs text-amber-600">{conn.lastSyncError}</p>
                  ) : null}
                  {app.id === "XERO" && connected ? (
                    <p className="mt-1.5 text-xs text-muted-foreground">
                      <a href="#pi-intelligence" className="text-[#6366F1] underline-offset-2 hover:underline">
                        Contacts → table
                      </a>
                    </p>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {!connected ? (
                      <Button
                        size="sm"
                        className="h-9 rounded-md bg-[#6366F1] px-3 text-sm text-white hover:bg-[#5558E3]"
                        disabled={busy === app.id}
                        onClick={() => void connect(app.id)}
                      >
                        {busy === app.id ? "…" : "Connect"}
                      </Button>
                    ) : (
                      <>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-9 gap-1.5 rounded-md px-3 text-sm"
                          disabled={enqueue.isPending}
                          onClick={() => enqueue.mutate(app.id)}
                        >
                          <RefreshCw className="size-3.5" /> Sync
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
        )}
      </section>

      <div className="border-t border-border/50 pt-5 dark:border-white/10">
        <PiIntelligenceHub embedded marketplaceSearch={searchQuery} />
      </div>

      {showEmailSection ? (
        <section id="email-calendar" className="scroll-mt-20 space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:text-sm">
            Email &amp; calendar
          </h2>
          <div className="grid gap-2.5 sm:grid-cols-2">
            <div className="rounded-lg border border-border/60 bg-muted/15 p-3 dark:border-white/10">
              <div className="flex gap-2">
                <Mail className="mt-0.5 size-4 shrink-0 text-[#6366F1]" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">Microsoft 365</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">Coming soon</p>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    <Link className="text-[#6366F1] underline-offset-2 hover:underline" href="/communicationcenter?tab=inbox">
                      Inbox
                    </Link>
                    {" · "}
                    <Link className="text-[#6366F1] underline-offset-2 hover:underline" href="/communicationcenter?tab=schedule">
                      Schedule
                    </Link>
                  </p>
                </div>
              </div>
            </div>
            <div className="rounded-lg border border-dashed border-border/60 p-3 text-sm text-muted-foreground dark:border-white/10">
              <span className="font-medium text-foreground">Google</span> — sign-in at{" "}
              <Link href="/sign-in" className="text-[#6366F1] underline-offset-2 hover:underline">
                Sign in
              </Link>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
