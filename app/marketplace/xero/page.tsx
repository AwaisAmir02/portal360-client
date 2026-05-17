"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  useEnqueueSyncMutation,
  useIntegrationsQuery,
  useXeroCachedRecordsQuery,
  useXeroConnectionStatusQuery,
  useXeroRetrySyncMutation,
  useXeroSyncedRecordsQuery,
} from "@/hooks/use-integrations-catalog";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { relativeTime } from "@/lib/relative-time";
import { Building2, RefreshCw, RotateCcw } from "lucide-react";
import { Input } from "@/components/ui/input";

const outlineLinkClass = cn(
  "inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium ring-offset-background transition-colors",
  "hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
);

export default function MarketplaceXeroOverviewPage() {
  const { data: connections = [], isLoading: connLoading } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const status = useXeroConnectionStatusQuery(Boolean(xeroConn), {
    refetchIntervalMs: 10_000,
  });
  const enqueue = useEnqueueSyncMutation();
  const retrySync = useXeroRetrySyncMutation();
  const [syncHint, setSyncHint] = React.useState<string | null>(null);

  const primaryTenantId = status.data?.tenant?.id ?? xeroConn?.externalOrgId ?? null;

  const contactsCount = useXeroCachedRecordsQuery({
    resourceType: "Contacts",
    page: 1,
    pageSize: 1,
    tenantId: primaryTenantId,
    enabled: Boolean(xeroConn) && Boolean(primaryTenantId),
  });
  const invoicesCount = useXeroCachedRecordsQuery({
    resourceType: "Invoices",
    page: 1,
    pageSize: 1,
    tenantId: primaryTenantId,
    enabled: Boolean(xeroConn) && Boolean(primaryTenantId),
  });
  const invoicesList = useXeroCachedRecordsQuery({
    resourceType: "Invoices",
    page: 1,
    pageSize: 100,
    tenantId: primaryTenantId,
    enabled: Boolean(xeroConn) && Boolean(primaryTenantId),
    sortBy: "label",
    sortDir: "asc",
  });
  const accountsList = useXeroCachedRecordsQuery({
    resourceType: "Accounts",
    page: 1,
    pageSize: 100,
    tenantId: primaryTenantId,
    enabled: Boolean(xeroConn) && Boolean(primaryTenantId),
    sortBy: "label",
    sortDir: "asc",
  });
  const contactsList = useXeroCachedRecordsQuery({
    resourceType: "Contacts",
    page: 1,
    pageSize: 100,
    tenantId: primaryTenantId,
    enabled: Boolean(xeroConn) && Boolean(primaryTenantId),
    sortBy: "label",
    sortDir: "asc",
  });
  const itemsList = useXeroSyncedRecordsQuery({
    resourceType: "Items",
    page: 1,
    pageSize: 100,
    enabled: Boolean(xeroConn),
    sortBy: "label",
    sortDir: "asc",
  });
  const [jobSearch, setJobSearch] = React.useState("");

  const runSync = React.useCallback(async () => {
    if (!xeroConn) return;
    setSyncHint(null);
    try {
      const res = await enqueue.mutateAsync("XERO");
      if (res.ranInline) {
        setSyncHint(
          "Sync finished — accounting data is updated. Check Contacts and Invoices.",
        );
      } else if (res.queued) {
        setSyncHint(
          "Sync job queued. Data usually appears within a minute; refresh Contacts / Billing if counts stay at zero.",
        );
      }
    } catch {
      /* error surfaced via enqueue.isError */
    }
  }, [enqueue, xeroConn]);

  const invoiceRows = invoicesList.data?.items ?? [];
  const totalInvoiced = React.useMemo(
    () => invoiceRows.reduce((sum, i) => sum + (i.summary.amount ?? 0), 0),
    [invoiceRows],
  );
  const liabilityAccounts = React.useMemo(() => {
    const rows = accountsList.data?.items ?? [];
    return rows.filter((r) =>
      (r.detail?.xeroAccount?.type ?? "").toUpperCase().includes("LIABILITY"),
    );
  }, [accountsList.data?.items]);
  const jobRows = React.useMemo(() => {
    const term = jobSearch.trim().toLowerCase();
    const rows = invoiceRows
      .map((r) => ({
        id: r.id,
        title: r.summary.label,
        subtitle: r.summary.sublabel ?? r.detail?.xeroInvoice?.contact?.name ?? "—",
        status: r.summary.status ?? "—",
      }))
      .sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: "base" }));
    if (!term) return rows.slice(0, 12);
    return rows.filter((r) => `${r.title} ${r.subtitle} ${r.status}`.toLowerCase().includes(term)).slice(0, 12);
  }, [invoiceRows, jobSearch]);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border/60 bg-muted/10 p-4 text-sm leading-relaxed text-muted-foreground">
        <p className="font-medium text-foreground">Data is not live from Xero</p>
        <p className="mt-2">
          After you add or change contacts or invoices in Xero, use <strong className="text-foreground">Run full sync</strong>{" "}
          here so Portal 360 copies them into your workspace database. New rows do not appear automatically until a sync
          runs successfully.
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
            {connLoading ? "…" : xeroConn ? "Connected" : "Not connected"}
          </p>
          {(status.data?.tenant?.name ?? xeroConn?.externalOrgName) ? (
            <div className="mt-1 flex items-center gap-1.5">
              <Building2 className="size-3 shrink-0 text-muted-foreground" />
              <p className="text-xs text-muted-foreground truncate" title={status.data?.tenant?.name ?? xeroConn?.externalOrgName ?? undefined}>
                {status.data?.tenant?.name ?? xeroConn?.externalOrgName}
              </p>
            </div>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              {xeroConn ? "Organisation loading…" : "Connect Xero from Marketplace to sync data."}
            </p>
          )}
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Connection health</p>
          <p className="mt-2 text-lg font-semibold text-foreground capitalize">
            {status.isLoading ? "…" : status.data?.connectionHealth?.replace(/_/g, " ") ?? "—"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground" title={xeroConn?.lastSyncAt ?? undefined}>
            Last sync:{" "}
            <span className="font-medium text-foreground">
              {relativeTime(xeroConn?.lastSyncAt)}
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Synced records</p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            {contactsCount.isLoading || invoicesCount.isLoading
              ? "…"
              : `${(contactsCount.data?.total ?? 0) + (invoicesCount.data?.total ?? 0)} total`}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Contacts: {contactsCount.data?.total ?? 0} · Invoices: {invoicesCount.data?.total ?? 0}
          </p>
        </div>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Financial snapshot</p>
          <p className="mt-2 text-xl font-semibold text-foreground">
            {new Intl.NumberFormat(undefined, { style: "currency", currency: "AUD", maximumFractionDigits: 0 }).format(totalInvoiced)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Invoice total from first 100 synced invoices
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Liability accounts</p>
          <p className="mt-2 text-xl font-semibold text-foreground">{liabilityAccounts.length}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Derived from synced Xero Accounts type
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Contact book (A-Z)</p>
          <p className="mt-2 text-xl font-semibold text-foreground">{contactsList.data?.total ?? 0}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Sorted A-Z; open Contacts for full list
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-foreground">Invoices (A-Z)</p>
            <p className="text-xs text-muted-foreground">
              Accounting invoices synced from Xero, sorted A-Z
            </p>
          </div>
          <Input
            value={jobSearch}
            onChange={(e) => setJobSearch(e.target.value)}
            placeholder="Search jobs"
            className="w-full max-w-xs"
          />
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {jobRows.map((job) => (
            <div key={job.id} className="rounded-lg border border-border/60 bg-muted/10 px-3 py-2">
              <p className="text-sm font-medium text-foreground">{job.title}</p>
              <p className="text-xs text-muted-foreground">{job.subtitle}</p>
              <p className="mt-1 text-[11px] text-muted-foreground">Status: {job.status}</p>
            </div>
          ))}
          {jobRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">No jobs found for this search.</p>
          ) : null}
        </div>
      </div>

      {status.data?.readiness ? (
        <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
          <span className="rounded-full border border-border/60 bg-muted/30 px-2.5 py-1">
            Accounting API: {status.data.readiness.accounting ? "ready" : "off"}
          </span>
        </div>
      ) : null}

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
                setSyncHint("Retry queued. Data should appear within a minute.");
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
          View contacts
        </Link>
        <Link href="/marketplace/xero/billing" className={outlineLinkClass}>
          View invoices
        </Link>
        <Link href="/marketplace/xpm" className={outlineLinkClass}>
          Practice Manager
        </Link>
      </div>

      {enqueue.isError ? (
        <p className="text-sm text-destructive">{apiErrorMessage(enqueue.error)}</p>
      ) : null}
      {retrySync.isError ? (
        <p className="text-sm text-destructive">{apiErrorMessage(retrySync.error)}</p>
      ) : null}

      <div className="rounded-2xl border border-border/60 bg-muted/15 p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">CRM entities from Xero</p>
        <p className="mt-2 leading-relaxed">
          On the Contacts tab, use <strong className="text-foreground">Create entity</strong> to add a Portal 360 CRM
          client from a synced Xero contact. That links invoice filters and CRM work to the same Xero contact ID.
        </p>
      </div>
      <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
        <p className="text-sm font-semibold text-foreground">Xero items (A-Z)</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Top synced items/accounts sorted A-Z
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {(itemsList.data?.items ?? []).slice(0, 12).map((row) => (
            <div key={row.id} className="rounded-lg border border-border/60 bg-muted/10 px-3 py-2">
              <p className="text-sm font-medium text-foreground">{row.summary.label}</p>
              <p className="text-xs text-muted-foreground">{row.summary.sublabel ?? row.externalId}</p>
            </div>
          ))}
          {(itemsList.data?.items ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground">No synced items yet. Run full sync.</p>
          ) : null}
        </div>
      </div>
      <div className="rounded-2xl border border-border/60 bg-card p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">Xero Practice Manager</p>
        <p className="mt-2 leading-relaxed">
          Browse synced XPM jobs, clients, staff, tasks, and rolling time in the dedicated Practice Manager hub.{" "}
          <Link href="/marketplace/xpm" className="font-medium text-[#D97706] hover:underline">
            Open XPM →
          </Link>
        </p>
      </div>
    </div>
  );
}
