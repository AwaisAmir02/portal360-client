"use client";

import * as React from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export type SyncPushResult = {
  synced?: number;
  message?: string;
  queued?: boolean;
};

interface SyncPushButtonProps {
  label: string;
  entityLabel: string;
  onSync: () => Promise<SyncPushResult | undefined>;
  isPending: boolean;
  isError: boolean;
  error?: unknown;
  disabled?: boolean;
  buttonClassName?: string;
  lastSyncAt?: string | null;
}

function formatAUDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-AU", {
    timeZone: "Australia/Sydney",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export function SyncPushButton({
  label,
  entityLabel,
  onSync,
  isPending,
  isError,
  error,
  disabled,
  buttonClassName,
  lastSyncAt,
}: SyncPushButtonProps) {
  const [successMsg, setSuccessMsg] = React.useState<string | null>(null);

  const handleSync = React.useCallback(async () => {
    setSuccessMsg(null);
    try {
      const res = await onSync();
      if (res) {
        const count = res.synced != null ? ` (${res.synced} records)` : "";
        setSuccessMsg(res.message ?? `${entityLabel} synced successfully${count}`);
      }
    } catch {
      // error surfaced via isError
    }
  }, [onSync, entityLabel]);

  React.useEffect(() => {
    if (!successMsg) return;
    const t = setTimeout(() => setSuccessMsg(null), 6000);
    return () => clearTimeout(t);
  }, [successMsg]);

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2 flex-wrap">
        <Button
          type="button"
          size="sm"
          disabled={disabled || isPending}
          onClick={() => void handleSync()}
          className={cn("gap-1.5", buttonClassName)}
        >
          <RefreshCw className={cn("size-3.5", isPending && "animate-spin")} />
          {isPending ? "Syncing…" : label}
        </Button>
        {lastSyncAt && !isPending && !successMsg && (
          <span className="text-xs text-muted-foreground">
            Last sync: {formatAUDateTime(lastSyncAt)}
          </span>
        )}
      </div>
      {successMsg && (
        <p className="text-xs text-emerald-700 dark:text-emerald-400 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5">
          {successMsg}
        </p>
      )}
      {isError && !!error && (
        <p className="text-xs text-destructive">{apiErrorMessage(error)}</p>
      )}
    </div>
  );
}
