"use client";

import * as React from "react";
import { RefreshCw, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────

export type SyncStatus = "synced" | "not_linked" | "failed" | "syncing";

export type IntegrationSyncEntry = {
  provider: string;
  label: string;
  color: string;
  status: SyncStatus;
  externalId?: string | null;
  lastSyncAt?: string | null;
  errorMessage?: string | null;
  onPush: () => Promise<void>;
  isPushing: boolean;
  pushError?: unknown;
};

interface IntegrationSyncStatusCardProps {
  title?: string;
  entries: IntegrationSyncEntry[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function formatAUDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-AU", {
    timeZone: "Australia/Sydney",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function StatusBadge({ status }: { status: SyncStatus }) {
  if (status === "synced") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
        <span className="size-2 rounded-full bg-emerald-500" />
        Synced
      </span>
    );
  }
  if (status === "syncing") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-400">
        <Loader2 className="size-3 animate-spin" />
        Syncing…
      </span>
    );
  }
  if (status === "failed") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-destructive">
        <span className="size-2 rounded-full bg-destructive" />
        Last sync failed
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
      <span className="size-2 rounded-full bg-border" />
      Not linked
    </span>
  );
}

// ─── Row ──────────────────────────────────────────────────────────────────────

function SyncRow({ entry }: { entry: IntegrationSyncEntry }) {
  const [successHint, setSuccessHint] = React.useState<string | null>(null);

  const handlePush = async () => {
    setSuccessHint(null);
    await entry.onPush();
    setSuccessHint(`Pushed to ${entry.label}`);
  };

  React.useEffect(() => {
    if (!successHint) return;
    const t = setTimeout(() => setSuccessHint(null), 5000);
    return () => clearTimeout(t);
  }, [successHint]);

  return (
    <div className="flex flex-col gap-1 border-b border-border/40 px-4 py-3 last:border-0 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-sm font-medium text-foreground">{entry.label}</span>
          <StatusBadge status={entry.isPushing ? "syncing" : entry.status} />
          {entry.externalId && (
            <span className="text-xs text-muted-foreground">ID: {entry.externalId}</span>
          )}
        </div>
        {entry.lastSyncAt && (
          <p className="text-xs text-muted-foreground">
            Last: {formatAUDateTime(entry.lastSyncAt)}
          </p>
        )}
        {entry.status === "failed" && entry.errorMessage && (
          <p className="text-xs text-destructive truncate max-w-xs">{entry.errorMessage}</p>
        )}
        {!!entry.pushError && (
          <p className="text-xs text-destructive">{apiErrorMessage(entry.pushError)}</p>
        )}
        {successHint && (
          <p className="text-xs text-emerald-700 dark:text-emerald-400">{successHint}</p>
        )}
      </div>
      <div className="shrink-0">
        {entry.status === "failed" ? (
          <div className="flex gap-1.5">
            <Button
              type="button"
              size="sm"
              disabled={entry.isPushing}
              onClick={() => void handlePush()}
              className={cn("gap-1.5 text-white", entry.color)}
            >
              <RefreshCw className={cn("size-3.5", entry.isPushing && "animate-spin")} />
              Retry
            </Button>
          </div>
        ) : (
          <Button
            type="button"
            size="sm"
            disabled={entry.isPushing || entry.status === "syncing"}
            onClick={() => void handlePush()}
            className={cn("gap-1.5 text-white", entry.color)}
          >
            <RefreshCw className={cn("size-3.5", entry.isPushing && "animate-spin")} />
            {entry.isPushing ? "Pushing…" : `Push to ${entry.label}`}
          </Button>
        )}
      </div>
    </div>
  );
}

// ─── Card ──────────────────────────────────────────────────────────────────────

export function IntegrationSyncStatusCard({
  title = "Integration Sync Status",
  entries,
}: IntegrationSyncStatusCardProps) {
  return (
    <div className="rounded-2xl border border-border/60 bg-card shadow-sm overflow-hidden">
      <div className="border-b border-border/60 px-4 py-3">
        <p className="text-sm font-semibold text-foreground">{title}</p>
      </div>
      {entries.length === 0 ? (
        <p className="px-4 py-6 text-sm text-muted-foreground text-center">
          No integrations configured.
        </p>
      ) : (
        entries.map((entry) => <SyncRow key={entry.provider} entry={entry} />)
      )}
    </div>
  );
}
