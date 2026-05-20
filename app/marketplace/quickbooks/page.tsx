"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { RefreshCw, Settings2, Unplug, AlertTriangle, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/api-client";
import {
  useIntegrationsQuery,
  useEnqueueSyncMutation,
  useDisconnectIntegrationMutation,
} from "@/hooks/use-integrations-catalog";
import {
  useQBConnectionStatusQuery,
  useQBCompanyInfoQuery,
  useQBContactsQuery,
  useQBInvoicesQuery,
  useQBAccountsQuery,
} from "@/hooks/use-quickbooks";
import { QuickbooksOrgManagerModal } from "@/components/marketplace/QuickbooksOrgManagerModal";

const outlineLinkClass = cn(
  "inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium ring-offset-background transition-colors",
  "hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
);

export default function MarketplaceQuickBooksOverviewPage() {
  const router = useRouter();
  const { data: connections = [], isLoading: connLoading } = useIntegrationsQuery();
  const qbConn = connections.find((c) => c.provider === "QUICKBOOKS");
  const connected = Boolean(qbConn);

  const status = useQBConnectionStatusQuery(connected);
  const companyInfo = useQBCompanyInfoQuery(connected);
  const enqueue = useEnqueueSyncMutation();
  const disconnectAll = useDisconnectIntegrationMutation();

  const [syncHint, setSyncHint] = React.useState<string | null>(null);
  const [showTenantsModal, setShowTenantsModal] = React.useState(false);
  const [disconnectAllOpen, setDisconnectAllOpen] = React.useState(false);
  const [disconnectAllErr, setDisconnectAllErr] = React.useState<string | null>(null);

  const contactsCount = useQBContactsQuery({ page: 1, pageSize: 1, enabled: connected });
  const invoicesCount = useQBInvoicesQuery({ page: 1, pageSize: 1, enabled: connected });
  const accountsCount = useQBAccountsQuery({ page: 1, pageSize: 1, enabled: connected });

  const runSync = React.useCallback(async () => {
    setSyncHint(null);
    try {
      const res = await enqueue.mutateAsync("QUICKBOOKS");
      if (res.ranInline) {
        setSyncHint("Sync finished — customers, vendors, accounts, and invoices are updated.");
      } else if (res.queued) {
        setSyncHint("Sync job queued. Data usually appears within a minute; refresh tabs if counts stay at zero.");
      }
    } catch {
      /* error surfaced via enqueue.isError */
    }
  }, [enqueue]);

  const handleDisconnectAllConfirm = async () => {
    setDisconnectAllErr(null);
    try {
      await disconnectAll.mutateAsync("QUICKBOOKS");
      setDisconnectAllOpen(false);
      router.push("/marketplace");
    } catch (e) {
      setDisconnectAllErr(apiErrorMessage(e));
    }
  };

  const companyName =
    status.data?.companyName ??
    (companyInfo.data?.CompanyName as string | undefined) ??
    qbConn?.externalOrgName ??
    null;

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border/60 bg-muted/10 p-4 text-sm leading-relaxed text-muted-foreground">
        <p className="font-medium text-foreground">Data is not live from QuickBooks</p>
        <p className="mt-2">
          After making changes in QuickBooks Online, use{" "}
          <strong className="text-foreground">Run full sync</strong> here so Portal 360 copies the
          latest data into your workspace. New records do not appear until a sync runs successfully.
        </p>
      </div>

      {syncHint ? (
        <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-100">
          {syncHint}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Connection</p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            {connLoading ? "…" : connected ? "Connected" : "Not connected"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1.5 truncate">
            {connected && <Building2 className="size-3.5 shrink-0 text-muted-foreground" />}
            <span className="truncate">{companyName ?? "Connect QuickBooks from Marketplace to sync data."}</span>
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Connection health</p>
          <p className="mt-2 text-lg font-semibold text-foreground capitalize">
            {status.isLoading ? "…" : (status.data?.connectionHealth?.replace(/_/g, " ") ?? "—")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Last sync: {qbConn?.lastSyncAt ? new Date(qbConn.lastSyncAt).toLocaleString() : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Synced records</p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            {contactsCount.isLoading || invoicesCount.isLoading || accountsCount.isLoading
              ? "…"
              : `${(contactsCount.data?.total ?? 0) + (invoicesCount.data?.total ?? 0) + (accountsCount.data?.total ?? 0)} total`}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Customers: {contactsCount.data?.total ?? 0} · Invoices: {invoicesCount.data?.total ?? 0} · Accounts: {accountsCount.data?.total ?? 0}
          </p>
        </div>
      </div>

      {companyInfo.data ? (
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-sm font-semibold text-foreground">Company info</p>
          <div className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
            {companyInfo.data.CompanyName ? (
              <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Company name</p>
                <p className="mt-1 font-semibold text-foreground">{String(companyInfo.data.CompanyName)}</p>
              </div>
            ) : null}
            {companyInfo.data.LegalName ? (
              <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Legal name</p>
                <p className="mt-1 font-semibold text-foreground">{String(companyInfo.data.LegalName)}</p>
              </div>
            ) : null}
            {companyInfo.data.Country ? (
              <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Country</p>
                <p className="mt-1 font-semibold text-foreground">{String(companyInfo.data.Country)}</p>
              </div>
            ) : null}
            {companyInfo.data.FiscalYearStartMonth ? (
              <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Fiscal year start</p>
                <p className="mt-1 font-semibold text-foreground">{String(companyInfo.data.FiscalYearStartMonth)}</p>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {qbConn?.lastSyncError ? (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          {qbConn.lastSyncError}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          className="gap-2 bg-[#2CA01C] text-white hover:bg-[#248A18]"
          disabled={!connected || enqueue.isPending}
          onClick={() => void runSync()}
        >
          <RefreshCw className={cn("size-4", enqueue.isPending && "animate-spin")} />
          {enqueue.isPending ? "Syncing…" : "Run full sync"}
        </Button>
        <Link href="/marketplace/quickbooks/contacts" className={outlineLinkClass}>
          View customers
        </Link>
        <Link href="/marketplace/quickbooks/vendors" className={outlineLinkClass}>
          View vendors
        </Link>
        <Link href="/marketplace/quickbooks/accounts" className={outlineLinkClass}>
          View accounts
        </Link>
        <Link href="/marketplace/quickbooks/invoices" className={outlineLinkClass}>
          View invoices
        </Link>
        {connected && (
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

      {/* QuickBooks Org Manager Modal */}
      <QuickbooksOrgManagerModal open={showTenantsModal} onClose={() => setShowTenantsModal(false)} />

      {/* Disconnect All Confirmation Modal */}
      {disconnectAllOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <div className="mb-4 flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10">
                <AlertTriangle className="size-5 text-destructive" />
              </div>
              <div>
                <h3 className="font-bold text-foreground">Disconnect QuickBooks?</h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  Your connected company files will be removed. Synced records are retained in Portal 360 but will no longer update.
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
