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
  useMyobConnectionStatusQuery,
  useMyobCompaniesQuery,
  useMyobSelectCompanyMutation,
  useMyobDashboardQuery,
  useMyobContactsQuery,
} from "@/hooks/use-myob";
import type { MyobCompanyFile } from "@/hooks/use-myob";
import { SelectField } from "@/components/ui/select-field";
import { MyobOrgManagerModal } from "@/components/marketplace/MyobOrgManagerModal";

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
  const router = useRouter();
  const { data: connections = [], isLoading: connLoading } = useIntegrationsQuery();
  const myobConn = connections.find((c) => c.provider === "MYOB");
  const connected = Boolean(myobConn);

  const status = useMyobConnectionStatusQuery(connected);
  const dashboard = useMyobDashboardQuery(connected && Boolean(status.data?.companyFileId));
  const companies = useMyobCompaniesQuery(connected && !status.data?.companyFileId);
  const enqueue = useEnqueueSyncMutation();
  const selectCompany = useMyobSelectCompanyMutation();
  const disconnectAll = useDisconnectIntegrationMutation();

  const contactsCount = useMyobContactsQuery({
    page: 1,
    pageSize: 1,
    enabled: connected && Boolean(status.data?.companyFileId),
  });

  const [syncHint, setSyncHint] = React.useState<string | null>(null);
  const [selectedCompanyId, setSelectedCompanyId] = React.useState("");
  const [showTenantsModal, setShowTenantsModal] = React.useState(false);
  const [disconnectAllOpen, setDisconnectAllOpen] = React.useState(false);
  const [disconnectAllErr, setDisconnectAllErr] = React.useState<string | null>(null);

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

  const handleDisconnectAllConfirm = async () => {
    setDisconnectAllErr(null);
    try {
      await disconnectAll.mutateAsync("MYOB");
      setDisconnectAllOpen(false);
      router.push("/marketplace");
    } catch (e) {
      setDisconnectAllErr(apiErrorMessage(e));
    }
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
          <p className="mt-1 text-xs text-muted-foreground flex items-center gap-1.5 truncate">
            {connected && <Building2 className="size-3.5 shrink-0 text-muted-foreground" />}
            <span className="truncate">
              {status.data?.companyFileName ?? myobConn?.externalOrgName ?? "Connect MYOB from Marketplace to sync data."}
            </span>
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

      {/* MYOB Org Manager Modal */}
      <MyobOrgManagerModal open={showTenantsModal} onClose={() => setShowTenantsModal(false)} />

      {/* Disconnect All Confirmation Modal */}
      {disconnectAllOpen && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-6 shadow-2xl">
            <div className="mb-4 flex items-start gap-3">
              <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive/10">
                <AlertTriangle className="size-5 text-destructive" />
              </div>
              <div>
                <h3 className="font-bold text-foreground">Disconnect MYOB?</h3>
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
