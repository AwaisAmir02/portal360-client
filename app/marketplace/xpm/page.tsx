"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  useXpmStatusQuery,
  useXpmSyncMutation,
  useXpmDisconnectMutation,
  useXpmClientsQuery,
  useXpmJobsQuery,
  useXpmStaffQuery,
  useXpmTasksQuery,
  useXpmTimeQuery,
  useXpmGroupsQuery,
  useXpmSyncGroupsMutation,
  useXpmPushEntityMutation,
} from "@/hooks/use-xpm";
import { useXeroPushEntityMutation, useXeroStatusQuery } from "@/hooks/use-xero";
import { useQBConnectionStatusQuery, useQBPushEntityMutation } from "@/hooks/use-quickbooks";
import { useMyobConnectionStatusQuery, useMyobPushEntityMutation } from "@/hooks/use-myob";
import { useIntegrationsQuery, getOAuthAuthorizeUrl } from "@/hooks/use-integrations-catalog";
import { IntegrationSyncStatusCard, type IntegrationSyncEntry } from "@/components/marketplace/IntegrationSyncStatusCard";
import { ConfirmDialog } from "@/components/common/AppDialog";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { AlertTriangle, RefreshCw, Unplug, Users } from "lucide-react";

const outlineLinkClass = cn(
  "inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium ring-offset-background transition-colors",
  "hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
);

export default function MarketplaceXpmOverviewPage() {
  const { data: status, isLoading: statusLoading } = useXpmStatusQuery();
  const sync = useXpmSyncMutation();
  const disconnect = useXpmDisconnectMutation();
  const [syncHint, setSyncHint] = React.useState<string | null>(null);
  const [confirmDisconnect, setConfirmDisconnect] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const [reconnecting, setReconnecting] = React.useState(false);

  const connected = Boolean(status?.connected);

  const jobsCount = useXpmJobsQuery({ page: 1, pageSize: 1, enabled: connected });
  const clientsCount = useXpmClientsQuery({ page: 1, pageSize: 1, enabled: connected });
  const staffCount = useXpmStaffQuery({ page: 1, pageSize: 1, enabled: connected });
  const tasksCount = useXpmTasksQuery({ page: 1, pageSize: 1, enabled: connected });
  const timeCount = useXpmTimeQuery({ page: 1, pageSize: 1, enabled: connected });

  const totalSynced =
    (jobsCount.data?.total ?? 0) +
    (clientsCount.data?.total ?? 0) +
    (staffCount.data?.total ?? 0) +
    (tasksCount.data?.total ?? 0) +
    (timeCount.data?.total ?? 0);

  const countsLoading = [jobsCount, clientsCount, staffCount, tasksCount, timeCount].some(
    (q) => q.isLoading,
  );

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  const runSync = React.useCallback(async () => {
    setSyncHint(null);
    try {
      const res = await sync.mutateAsync();
      if (res.ranInline || res.queued) {
        setSyncHint("Sync triggered. XPM data will update shortly.");
      }
    } catch {
      /* surfaced via sync.isError */
    }
  }, [sync]);

  const handleReconnect = React.useCallback(async () => {
    setReconnecting(true);
    try {
      const { url } = await getOAuthAuthorizeUrl("xpm");
      window.location.href = url;
    } catch {
      setReconnecting(false);
    }
  }, []);

  // ── Groups section ──────────────────────────────────────────────────────────
  const clientGroupsQ = useXpmGroupsQuery("client");
  const staffGroupsQ = useXpmGroupsQuery("staff");
  const taskGroupsQ = useXpmGroupsQuery("task");
  const syncGroups = useXpmSyncGroupsMutation();
  const [groupsSyncHint, setGroupsSyncHint] = React.useState<string | null>(null);

  const runGroupsSync = async () => {
    setGroupsSyncHint(null);
    const res = await syncGroups.mutateAsync();
    setGroupsSyncHint(`Synced ${res?.synced ?? 0} group(s) from XPM.`);
  };

  React.useEffect(() => {
    if (!groupsSyncHint) return;
    const t = setTimeout(() => setGroupsSyncHint(null), 6000);
    return () => clearTimeout(t);
  }, [groupsSyncHint]);

  // ── Integration sync status card ────────────────────────────────────────────
  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const qbConn = connections.find((c) => c.provider === "QUICKBOOKS");
  const myobConn = connections.find((c) => c.provider === "MYOB");

  const { data: xeroStatus } = useXeroStatusQuery(Boolean(xeroConn));
  const { data: qbStatus } = useQBConnectionStatusQuery(Boolean(qbConn));
  const { data: myobStatus } = useMyobConnectionStatusQuery(Boolean(myobConn));

  const xpmPushClients = useXpmPushEntityMutation("client");
  const xeroPushContacts = useXeroPushEntityMutation("contact");
  const qbPushCustomers = useQBPushEntityMutation("customer");
  const myobPushContacts = useMyobPushEntityMutation("contact");

  const syncEntries: IntegrationSyncEntry[] = [
    {
      provider: "XPM",
      label: "XPM",
      color: "bg-[#D97706] hover:bg-[#B45309]",
      status: connected ? (status?.lastSync ? "synced" : "not_linked") : "not_linked",
      lastSyncAt: status?.lastSync,
      onPush: async () => { await xpmPushClients.mutateAsync(); },
      isPushing: xpmPushClients.isPending,
      pushError: xpmPushClients.isError ? xpmPushClients.error : undefined,
    },
    {
      provider: "XERO",
      label: "Xero",
      color: "bg-[#13B5EA] hover:bg-[#0E96C4]",
      status: xeroConn
        ? (xeroStatus?.lastSyncAt ? (xeroStatus.lastSyncError ? "failed" : "synced") : "not_linked")
        : "not_linked",
      lastSyncAt: xeroStatus?.lastSyncAt,
      errorMessage: xeroStatus?.lastSyncError,
      onPush: async () => { await xeroPushContacts.mutateAsync(); },
      isPushing: xeroPushContacts.isPending,
      pushError: xeroPushContacts.isError ? xeroPushContacts.error : undefined,
    },
    {
      provider: "QUICKBOOKS",
      label: "QuickBooks",
      color: "bg-[#2CA01C] hover:bg-[#248A18]",
      status: qbConn
        ? (qbStatus?.lastSyncAt ? (qbStatus.lastSyncError ? "failed" : "synced") : "not_linked")
        : "not_linked",
      lastSyncAt: qbStatus?.lastSyncAt,
      errorMessage: qbStatus?.lastSyncError,
      onPush: async () => { await qbPushCustomers.mutateAsync(); },
      isPushing: qbPushCustomers.isPending,
      pushError: qbPushCustomers.isError ? qbPushCustomers.error : undefined,
    },
    {
      provider: "MYOB",
      label: "MYOB",
      color: "bg-violet-600 hover:bg-violet-700",
      status: myobConn
        ? (myobStatus?.lastSyncAt ? (myobStatus.lastSyncError ? "failed" : "synced") : "not_linked")
        : "not_linked",
      lastSyncAt: myobStatus?.lastSyncAt,
      errorMessage: myobStatus?.lastSyncError,
      onPush: async () => { await myobPushContacts.mutateAsync(); },
      isPushing: myobPushContacts.isPending,
      pushError: myobPushContacts.isError ? myobPushContacts.error : undefined,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Disconnect confirmation modal */}
      <ConfirmDialog
        open={confirmDisconnect}
        onOpenChange={(open) => { if (!open) setConfirmDisconnect(false); }}
        title="Disconnect XPM?"
        description="Synced records will remain in Portal 360 but will not update until you reconnect. Scheduled syncs will stop."
        confirmLabel="Disconnect"
        cancelLabel="Cancel"
        variant="danger"
        loading={disconnect.isPending}
        onConfirm={async () => {
          await disconnect.mutateAsync();
          setConfirmDisconnect(false);
          showToast("XPM has been disconnected.");
        }}
      />

      {/* Success / error toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-[250] rounded-xl border border-emerald-300/50 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 shadow-lg dark:bg-emerald-950 dark:text-emerald-300">
          {toast}
        </div>
      )}

      {/* Reconnect banner — shown when not connected */}
      {!connected && !statusLoading && (
        <div className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-200">
          <AlertTriangle className="size-4 shrink-0" />
          <span className="flex-1">
            Your XPM connection needs to be reconnected.
          </span>
          <Button
            size="sm"
            disabled={reconnecting}
            onClick={() => void handleReconnect()}
            className="bg-amber-600 text-white hover:bg-amber-700 gap-1.5"
          >
            {reconnecting ? (
              <RefreshCw className="size-3.5 animate-spin" />
            ) : null}
            Reconnect →
          </Button>
        </div>
      )}

      {/* Connection status banner */}
      <div className="rounded-2xl border border-border/60 bg-muted/10 p-4 text-sm leading-relaxed text-muted-foreground">
        <p className="font-medium text-foreground">XPM Connection Status</p>
        {status?.practiceName && connected && (
          <p className="mt-1 text-xs font-medium text-foreground">
            Connected to: {status.practiceName}
          </p>
        )}
        <p className="mt-2">
          {statusLoading
            ? "Checking connection…"
            : connected
              ? `Connected${status?.lastSync ? ` · Last sync: ${new Date(status.lastSync).toLocaleString("en-AU", { timeZone: "Australia/Sydney" })}` : ""}`
              : "Not connected. Connect XPM from Marketplace to enable sync."}
        </p>
      </div>

      {syncHint && (
        <p className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-900 dark:text-emerald-100">
          {syncHint}
        </p>
      )}

      {/* Summary cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            Connection
          </p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            {statusLoading ? "…" : connected ? "Connected" : "Not connected"}
          </p>
          {status?.practiceName && connected ? (
            <p className="mt-1 text-xs text-muted-foreground truncate" title={status.practiceName}>
              {status.practiceName}
            </p>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">
              {connected ? "XPM OAuth active" : "Connect XPM to start syncing"}
            </p>
          )}
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            Last Sync
          </p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            {statusLoading ? "…" : (status?.lastSyncAt || status?.lastSync) ? new Date((status.lastSyncAt || status.lastSync)!).toLocaleDateString("en-AU", { timeZone: "Australia/Sydney" }) : "—"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {(status?.lastSyncAt || status?.lastSync) ? new Date((status.lastSyncAt || status.lastSync)!).toLocaleTimeString("en-AU", { timeZone: "Australia/Sydney", hour: "2-digit", minute: "2-digit", hour12: true }) : "No sync yet"}
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            Synced Records
          </p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            {countsLoading ? "…" : `${totalSynced.toLocaleString()} total`}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">Jobs · Clients · Staff · Tasks · Time</p>
        </div>
      </div>

      {/* Per-resource count cards */}
      <div className="grid gap-4 sm:grid-cols-5">
        {[
          { label: "Jobs", q: jobsCount, href: "/marketplace/xpm/jobs" },
          { label: "Clients", q: clientsCount, href: "/marketplace/xpm/clients" },
          { label: "Staff", q: staffCount, href: "/marketplace/xpm/staff" },
          { label: "Tasks", q: tasksCount, href: "/marketplace/xpm/tasks" },
          { label: "Time (12mo)", q: timeCount, href: "/marketplace/xpm/time" },
        ].map(({ label, q, href }) => (
          <Link
            key={href}
            href={href}
            className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm transition-colors hover:border-[#D97706]/40"
          >
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
              {label}
            </p>
            <p className="mt-2 text-xl font-semibold text-foreground">
              {q.data?.total ?? "—"}
            </p>
          </Link>
        ))}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          className="gap-2 bg-[#D97706] text-white hover:bg-[#B45309]"
          disabled={!connected || sync.isPending}
          onClick={() => void runSync()}
        >
          <RefreshCw className={cn("size-4", sync.isPending && "animate-spin")} />
          {sync.isPending ? "Syncing…" : "Run full sync"}
        </Button>
        <Link href="/marketplace/xpm/jobs" className={outlineLinkClass}>
          View jobs
        </Link>
        <Link href="/marketplace/xpm/clients" className={outlineLinkClass}>
          View clients
        </Link>
        <Link href="/marketplace/xpm/staff" className={outlineLinkClass}>
          View staff
        </Link>
        {connected && (
          <Button
            variant="outline"
            className="gap-2 text-destructive border-destructive/40 hover:bg-destructive/10"
            disabled={disconnect.isPending}
            onClick={() => setConfirmDisconnect(true)}
          >
            <Unplug className="size-4" />
            Disconnect XPM
          </Button>
        )}
      </div>

      {sync.isError && (
        <p className="text-sm text-destructive">{apiErrorMessage(sync.error)}</p>
      )}
      {disconnect.isError && (
        <p className="text-sm text-destructive">{apiErrorMessage(disconnect.error)}</p>
      )}

      {/* XPM Groups section */}
      {connected && (
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Users className="size-4 text-[#D97706]" />
              <p className="text-sm font-semibold text-foreground">XPM Groups Sync</p>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={syncGroups.isPending}
              onClick={() => void runGroupsSync()}
              className="gap-1.5 bg-[#D97706] text-white hover:bg-[#B45309]"
            >
              <RefreshCw className={cn("size-3.5", syncGroups.isPending && "animate-spin")} />
              {syncGroups.isPending ? "Syncing…" : "Sync All Groups"}
            </Button>
          </div>
          {groupsSyncHint && (
            <p className="text-xs rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-emerald-700 dark:text-emerald-400">
              {groupsSyncHint}
            </p>
          )}
          {syncGroups.isError && (
            <p className="text-xs text-destructive">{apiErrorMessage(syncGroups.error)}</p>
          )}
          <div className="divide-y divide-border/40">
            {(
              [
                { label: "Client Groups", q: clientGroupsQ, type: "client" },
                { label: "Staff Groups", q: staffGroupsQ, type: "staff" },
                { label: "Task Groups", q: taskGroupsQ, type: "task" },
              ] as const
            ).map(({ label, q, type }) => (
              <div key={type} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                <div>
                  <span className="text-sm text-foreground">{label}</span>
                  {!q.isLoading && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      ({q.data?.length ?? 0} groups)
                    </span>
                  )}
                </div>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={syncGroups.isPending}
                    onClick={() => void runGroupsSync()}
                    className="gap-1 h-7 text-xs"
                  >
                    <RefreshCw className="size-3" />
                    Sync Now
                  </Button>
                  <Link
                    href="/marketplace/xpm/groups"
                    className="inline-flex h-7 items-center justify-center rounded-md border border-input bg-background px-2.5 text-xs font-medium transition-colors hover:bg-accent hover:text-accent-foreground"
                  >
                    View
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-border/60 bg-muted/15 p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">About XPM sync</p>
        <p className="mt-2 leading-relaxed">
          XPM is an independent integration with its own OAuth connection. Click{" "}
          <strong className="text-foreground">Run full sync</strong> to pull jobs, clients, staff,
          tasks, and time entries from Xero Practice Manager into Portal 360.
        </p>
      </div>
    </div>
  );
}
