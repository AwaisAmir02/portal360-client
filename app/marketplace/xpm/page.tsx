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
} from "@/hooks/use-xpm";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { RefreshCw, Unplug } from "lucide-react";

const outlineLinkClass = cn(
  "inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium ring-offset-background transition-colors",
  "hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
);

export default function MarketplaceXpmOverviewPage() {
  const { data: status, isLoading: statusLoading } = useXpmStatusQuery();
  const sync = useXpmSyncMutation();
  const disconnect = useXpmDisconnectMutation();
  const [syncHint, setSyncHint] = React.useState<string | null>(null);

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

  const handleDisconnect = React.useCallback(async () => {
    await disconnect.mutateAsync();
  }, [disconnect]);

  return (
    <div className="space-y-6">
      {/* Connection status banner */}
      <div className="rounded-2xl border border-border/60 bg-muted/10 p-4 text-sm leading-relaxed text-muted-foreground">
        <p className="font-medium text-foreground">XPM Connection Status</p>
        <p className="mt-2">
          {statusLoading
            ? "Checking connection…"
            : connected
              ? `Connected${status?.lastSync ? ` · Last sync: ${new Date(status.lastSync).toLocaleString()}` : ""}`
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
          <p className="mt-1 text-xs text-muted-foreground">
            {connected ? "XPM OAuth active" : "Connect XPM to start syncing"}
          </p>
        </div>
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
            Last Sync
          </p>
          <p className="mt-2 text-lg font-semibold text-foreground">
            {statusLoading ? "…" : status?.lastSync ? new Date(status.lastSync).toLocaleDateString() : "—"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {status?.lastSync ? new Date(status.lastSync).toLocaleTimeString() : "No sync yet"}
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
            onClick={() => void handleDisconnect()}
          >
            <Unplug className="size-4" />
            {disconnect.isPending ? "Disconnecting…" : "Disconnect XPM"}
          </Button>
        )}
      </div>

      {sync.isError && (
        <p className="text-sm text-destructive">{apiErrorMessage(sync.error)}</p>
      )}
      {disconnect.isError && (
        <p className="text-sm text-destructive">{apiErrorMessage(disconnect.error)}</p>
      )}

      <div className="rounded-2xl border border-border/60 bg-muted/15 p-4 text-sm text-muted-foreground">
        <p className="font-medium text-foreground">About XPM sync</p>
        <p className="mt-2 leading-relaxed">
          XPM is now an independent integration with its own OAuth connection. Click{" "}
          <strong className="text-foreground">Run full sync</strong> to pull jobs, clients, staff,
          tasks, and time entries from Xero Practice Manager into Portal 360.
        </p>
      </div>
    </div>
  );
}
