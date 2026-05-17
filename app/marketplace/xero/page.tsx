"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  useEnqueueSyncMutation,
  useIntegrationsQuery,
  useXeroConnectionStatusQuery,
  useXeroCachedRecordsQuery,
  useXeroRetrySyncMutation,
  XERO_STATUS_REFETCH_MS,
} from "@/hooks/use-integrations-catalog";
import { XeroConnectionStatusBar } from "@/components/marketplace/xero/XeroConnectionStatusBar";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { Building2, RefreshCw, RotateCcw } from "lucide-react";

const outlineLinkClass = cn(
  "inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium ring-offset-background transition-colors",
  "hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
);

export default function MarketplaceXeroOverviewPage() {
  const { data: connections = [], isLoading: connLoading } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const status = useXeroConnectionStatusQuery(Boolean(xeroConn), {
    refetchIntervalMs: XERO_STATUS_REFETCH_MS,
  });
  const enqueue = useEnqueueSyncMutation();
  const retrySync = useXeroRetrySyncMutation();
  const [syncHint, setSyncHint] = React.useState<string | null>(null);

  const contactsCount = useXeroCachedRecordsQuery({
    tenantId: status.data?.tenant?.id ?? xeroConn?.externalOrgId ?? null,
    resourceType: "Contacts",
    page: 1,
    pageSize: 1,
    enabled: Boolean(xeroConn),
  });
  const invoicesCount = useXeroCachedRecordsQuery({
    tenantId: status.data?.tenant?.id ?? xeroConn?.externalOrgId ?? null,
    resourceType: "Invoices",
    page: 1,
    pageSize: 1,
    enabled: Boolean(xeroConn),
  });
  const itemsCount = useXeroCachedRecordsQuery({
    tenantId: status.data?.tenant?.id ?? xeroConn?.externalOrgId ?? null,
    resourceType: "Items",
    page: 1,
    pageSize: 1,
    enabled: Boolean(xeroConn),
  });

  const runSync = React.useCallback(async () => {
    if (!xeroConn) return;
    setSyncHint(null);
    try {
      const res = await enqueue.mutateAsync("XERO");
      if (res.ranInline) {
        setSyncHint("Sync finished. Your contacts, items, and invoices are up to date.");
      } else if (res.queued) {
        setSyncHint("Sync started. Data usually appears within a minute.");
      }
    } catch {
      /* error surfaced via enqueue.isError */
    }
  }, [enqueue, xeroConn]);

  return (
    <div className="space-y-6">
      <XeroConnectionStatusBar
        connected={Boolean(xeroConn)}
        status={status.data}
        lastSyncAt={xeroConn?.lastSyncAt}
        isLoading={status.isLoading || connLoading}
      />

      <p className="rounded-xl border border-border/60 bg-muted/15 px-4 py-3 text-sm text-muted-foreground">
        Manage contacts, inventory items, and invoices from Xero in one place. Changes in Xero sync back
        automatically; use <strong className="text-foreground">Run full sync</strong> after connecting or
        reconnecting.
      </p>

      {syncHint ? (
        <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-100">
          {syncHint}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Connection</p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            {connLoading ? "…" : xeroConn ? "Connected" : "Not connected"}
          </p>
          {(status.data?.tenant?.name ?? xeroConn?.externalOrgName) ? (
            <div className="mt-1 flex items-center gap-1.5">
              <Building2 className="size-3 shrink-0 text-muted-foreground" />
              <p
                className="truncate text-xs text-muted-foreground"
                title={status.data?.tenant?.name ?? xeroConn?.externalOrgName ?? undefined}
              >
                {status.data?.tenant?.name ?? xeroConn?.externalOrgName}
              </p>
            </div>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              {xeroConn ? "Organisation loading…" : "Connect Xero from Marketplace."}
            </p>
          )}
        </div>
        <Link href="/marketplace/xero/contacts" className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm transition hover:border-[#13B5EA]/40">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Contacts</p>
          <p className="mt-2 text-2xl font-semibold text-foreground">
            {contactsCount.isLoading ? "…" : (contactsCount.data?.total ?? 0)}
          </p>
        </Link>
        <Link href="/marketplace/xero/items" className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm transition hover:border-[#13B5EA]/40">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Items</p>
          <p className="mt-2 text-2xl font-semibold text-foreground">
            {itemsCount.isLoading ? "…" : (itemsCount.data?.total ?? 0)}
          </p>
        </Link>
        <Link href="/marketplace/xero/billing" className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm transition hover:border-[#13B5EA]/40">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Invoices</p>
          <p className="mt-2 text-2xl font-semibold text-foreground">
            {invoicesCount.isLoading ? "…" : (invoicesCount.data?.total ?? 0)}
          </p>
        </Link>
      </div>

      {xeroConn?.lastSyncError ? (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          {xeroConn.lastSyncError}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          className="gap-2 bg-[#6366F1] text-white hover:bg-[#5558E3]"
          disabled={!xeroConn || enqueue.isPending || retrySync.isPending}
          onClick={() => void runSync()}
        >
          <RefreshCw className={cn("size-4", enqueue.isPending && "animate-spin")} />
          {enqueue.isPending ? "Syncing…" : "Run full sync"}
        </Button>
        {(enqueue.isError || xeroConn?.lastSyncError) && (
          <Button
            type="button"
            variant="outline"
            className="gap-2"
            disabled={!xeroConn || retrySync.isPending || enqueue.isPending}
            onClick={async () => {
              setSyncHint(null);
              try {
                await retrySync.mutateAsync();
                setSyncHint("Retry queued. Check again in a minute.");
              } catch {
                /* surfaced via retrySync.isError */
              }
            }}
          >
            <RotateCcw className={cn("size-4", retrySync.isPending && "animate-spin")} />
            {retrySync.isPending ? "Retrying…" : "Retry failed sync"}
          </Button>
        )}
        <Link href="/marketplace/xero/contacts" className={outlineLinkClass}>
          Contacts
        </Link>
        <Link href="/marketplace/xero/items" className={outlineLinkClass}>
          Items
        </Link>
        <Link href="/marketplace/xero/billing" className={outlineLinkClass}>
          Invoices
        </Link>
        <Link href="/marketplace/xero/settings" className={outlineLinkClass}>
          Settings
        </Link>
      </div>

      {enqueue.isError ? (
        <p className="text-sm text-destructive">{apiErrorMessage(enqueue.error)}</p>
      ) : null}
      {retrySync.isError ? (
        <p className="text-sm text-destructive">{apiErrorMessage(retrySync.error)}</p>
      ) : null}

      <div className="rounded-2xl border border-border/60 bg-muted/15 p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">CRM from Xero contacts</p>
        <p className="mt-2 leading-relaxed">
          On the Contacts tab, use <strong className="text-foreground">Create entity</strong> to add a Portal
          360 client linked to a Xero contact.
        </p>
      </div>
    </div>
  );
}
