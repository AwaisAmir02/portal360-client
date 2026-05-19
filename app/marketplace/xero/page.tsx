"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  useEnqueueSyncMutation,
  useIntegrationsQuery,
  useXeroConnectionStatusQuery,
  useXeroCachedRecordsQuery,
  useXeroRetrySyncMutation,
  useXeroTenantsQuery,
  useDisconnectIntegrationMutation,
  XERO_STATUS_REFETCH_MS,
} from "@/hooks/use-integrations-catalog";
import { XeroConnectionStatusBar } from "@/components/marketplace/xero/XeroConnectionStatusBar";
import { XeroTenantsModal } from "@/components/marketplace/XeroTenantsModal";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { AlertTriangle, Building2, RefreshCw, RotateCcw, Settings2, Unplug } from "lucide-react";

const outlineLinkClass = cn(
  "inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium ring-offset-background transition-colors",
  "hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
);

export default function MarketplaceXeroOverviewPage() {
  const router = useRouter();
  const { data: connections = [], isLoading: connLoading } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const status = useXeroConnectionStatusQuery(Boolean(xeroConn), {
    refetchIntervalMs: XERO_STATUS_REFETCH_MS,
  });
  const enqueue = useEnqueueSyncMutation();
  const retrySync = useXeroRetrySyncMutation();
  const disconnectAll = useDisconnectIntegrationMutation();
  const { data: tenants = [] } = useXeroTenantsQuery(Boolean(xeroConn));

  const [syncHint, setSyncHint] = React.useState<string | null>(null);
  const [showTenantsModal, setShowTenantsModal] = React.useState(false);
  const [disconnectAllOpen, setDisconnectAllOpen] = React.useState(false);
  const [disconnectAllErr, setDisconnectAllErr] = React.useState<string | null>(null);

  const totalOrganisations = tenants.length;
  const activeOrganisations = tenants.filter((t) => !t.isIgnored && (t.isActive ?? true)).length;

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

  const handleDisconnectAllConfirm = async () => {
    setDisconnectAllErr(null);
    try {
      await disconnectAll.mutateAsync("XERO");
      setDisconnectAllOpen(false);
      router.push("/marketplace");
    } catch (e) {
      setDisconnectAllErr(apiErrorMessage(e));
    }
  };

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

  return (
    <div className="space-y-6">
      <XeroConnectionStatusBar
        connected={Boolean(xeroConn)}
        status={status.data}
        lastSyncAt={xeroConn?.lastSyncAt}
        isLoading={status.isLoading || connLoading}
        totalOrganisations={xeroConn ? totalOrganisations : undefined}
        activeOrganisations={
          xeroConn && activeOrganisations < totalOrganisations ? activeOrganisations : undefined
        }
        onOrgBadgeClick={xeroConn && totalOrganisations > 0 ? () => setShowTenantsModal(true) : undefined}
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
        <Link href="/marketplace/xero/contacts" className={outlineLinkClass}>Contacts</Link>
        <Link href="/marketplace/xero/items" className={outlineLinkClass}>Items</Link>
        <Link href="/marketplace/xero/billing" className={outlineLinkClass}>Invoices</Link>
        <Link href="/marketplace/xero/settings" className={outlineLinkClass}>Settings</Link>
        {xeroConn && (
          <>
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              onClick={() => setShowTenantsModal(true)}
            >
              <Settings2 className="size-4" />
              Manage Organisations
            </Button>
            <Button
              type="button"
              variant="outline"
              className="gap-2 border-destructive/40 text-destructive hover:bg-destructive/5"
              disabled={disconnectAll.isPending}
              onClick={() => { setDisconnectAllErr(null); setDisconnectAllOpen(true); }}
            >
              <Unplug className="size-4" />
              Disconnect All
            </Button>
          </>
        )}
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

      {/* Organisations modal */}
      <XeroTenantsModal open={showTenantsModal} onClose={() => setShowTenantsModal(false)} />

      {/* Disconnect All confirmation modal */}
      {disconnectAllOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <div className="mb-4 flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10">
                <AlertTriangle className="size-5 text-destructive" />
              </div>
              <div>
                <h3 className="font-bold text-foreground">Disconnect all Xero organisations?</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  All {totalOrganisations} connected organisation{totalOrganisations !== 1 ? "s" : ""} will be
                  removed. Synced records are retained in Portal 360 but will no longer update.
                </p>
              </div>
            </div>
            {disconnectAllErr && (
              <p className="mb-3 rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                {disconnectAllErr}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disconnectAll.isPending}
                onClick={() => { setDisconnectAllOpen(false); setDisconnectAllErr(null); }}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                size="sm"
                disabled={disconnectAll.isPending}
                onClick={() => void handleDisconnectAllConfirm()}
              >
                {disconnectAll.isPending ? "Disconnecting…" : "Disconnect All"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
