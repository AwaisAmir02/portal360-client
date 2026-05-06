"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";
import { cn } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/api-client";
import { useIntegrationsQuery, useEnqueueSyncMutation } from "@/hooks/use-integrations-catalog";
import {
  useMyobConnectionStatusQuery,
  useMyobCompaniesQuery,
  useMyobSelectCompanyMutation,
  useMyobDashboardQuery,
  useMyobContactsQuery,
} from "@/hooks/use-myob";
import type { MyobCompanyFile } from "@/hooks/use-myob";
import { SelectField } from "@/components/ui/select-field";

const outlineLinkClass = cn(
  "inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium ring-offset-background transition-colors",
  "hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
);

function formatMoney(amount?: number) {
  if (amount == null || Number.isNaN(amount)) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: "AUD",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return String(amount);
  }
}

export default function MarketplaceMyobOverviewPage() {
  const { data: connections = [], isLoading: connLoading } = useIntegrationsQuery();
  const myobConn = connections.find((c) => c.provider === "MYOB");
  const connected = Boolean(myobConn);

  const status = useMyobConnectionStatusQuery(connected);
  const dashboard = useMyobDashboardQuery(connected && Boolean(status.data?.companyFileId));
  const companies = useMyobCompaniesQuery(connected && !status.data?.companyFileId);
  const enqueue = useEnqueueSyncMutation();
  const selectCompany = useMyobSelectCompanyMutation();
  const contactsCount = useMyobContactsQuery({ page: 1, pageSize: 1, enabled: connected && Boolean(status.data?.companyFileId) });
  const [syncHint, setSyncHint] = React.useState<string | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = React.useState("");

  const needsCompanySelection = connected && !status.isLoading && !status.data?.companyFileId;

  const runSync = React.useCallback(async () => {
    setSyncHint(null);
    try {
      const res = await enqueue.mutateAsync("MYOB");
      if (res.ranInline) {
        setSyncHint("Sync finished — contacts, invoices, and accounts are updated.");
      } else if (res.queued) {
        setSyncHint("Sync job queued. Data usually appears within a minute; refresh tabs if counts stay at zero.");
      }
    } catch {
      /* error surfaced via enqueue.isError */
    }
  }, [enqueue]);

  const handleSelectCompany = async () => {
    if (!selectedCompanyId) return;
    const file = companies.data?.find((c: MyobCompanyFile) => c.Id === selectedCompanyId);
    if (!file) return;
    await selectCompany.mutateAsync({
      companyFileId: file.Id,
      companyFileUri: file.Uri,
      companyFileName: file.Name,
    });
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border/60 bg-muted/10 p-4 text-sm leading-relaxed text-muted-foreground">
        <p className="font-medium text-foreground">Data is not live from MYOB</p>
        <p className="mt-2">
          After making changes in MYOB, use{" "}
          <strong className="text-foreground">Run full sync</strong> here so Portal 360 copies the
          latest data into your workspace. New records do not appear until a sync runs successfully.
        </p>
      </div>

      {needsCompanySelection ? (
        <div className="rounded-2xl border border-violet-500/30 bg-violet-500/10 p-4">
          <p className="text-sm font-semibold text-foreground">Select MYOB company file</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Your MYOB account has multiple company files. Select one to continue.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <SelectField
              value={selectedCompanyId}
              onChange={(e) => setSelectedCompanyId(e.target.value)}
              className="max-w-sm"
            >
              <option value="">Select company…</option>
              {(companies.data ?? []).map((c: MyobCompanyFile) => (
                <option key={c.Id} value={c.Id}>{c.Name}</option>
              ))}
            </SelectField>
            <Button
              type="button"
              disabled={!selectedCompanyId || selectCompany.isPending}
              className="bg-violet-600 text-white hover:bg-violet-700"
              onClick={() => void handleSelectCompany()}
            >
              {selectCompany.isPending ? "Selecting…" : "Select company"}
            </Button>
          </div>
          {selectCompany.isError ? (
            <p className="mt-2 text-xs text-destructive">{apiErrorMessage(selectCompany.error)}</p>
          ) : null}
        </div>
      ) : null}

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
          <p className="mt-1 text-xs text-muted-foreground">
            {status.data?.companyFileName ?? myobConn?.externalOrgName ?? "Connect MYOB from Marketplace to sync data."}
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Status</p>
          <p className="mt-2 text-lg font-semibold text-foreground capitalize">
            {status.isLoading ? "…" : (status.data?.status?.replace(/_/g, " ") ?? "—")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Last sync: {myobConn?.lastSyncAt ? new Date(myobConn.lastSyncAt).toLocaleString() : "—"}
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Synced contacts</p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            {contactsCount.isLoading ? "…" : `${contactsCount.data?.total ?? 0}`}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Customers and suppliers synced to workspace
          </p>
        </div>
      </div>

      {dashboard.data?.cards ? (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Total income</p>
            <p className="mt-2 text-xl font-semibold text-foreground">
              {formatMoney(dashboard.data.cards.totalIncome)}
            </p>
          </div>
          <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Total expenses</p>
            <p className="mt-2 text-xl font-semibold text-foreground">
              {formatMoney(dashboard.data.cards.totalExpenses)}
            </p>
          </div>
          <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Net profit</p>
            <p className="mt-2 text-xl font-semibold text-foreground">
              {formatMoney(dashboard.data.cards.netProfit)}
            </p>
          </div>
        </div>
      ) : null}

      {myobConn?.lastSyncError ? (
        <p className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          {myobConn.lastSyncError}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          className="gap-2 bg-violet-600 text-white hover:bg-violet-700"
          disabled={!connected || needsCompanySelection || enqueue.isPending}
          onClick={() => void runSync()}
        >
          <RefreshCw className={cn("size-4", enqueue.isPending && "animate-spin")} />
          {enqueue.isPending ? "Syncing…" : "Run full sync"}
        </Button>
        <Link href="/marketplace/myob/contacts" className={outlineLinkClass}>
          View contacts
        </Link>
      </div>

      {enqueue.isError ? (
        <p className="text-sm text-destructive">{apiErrorMessage(enqueue.error)}</p>
      ) : null}
    </div>
  );
}
