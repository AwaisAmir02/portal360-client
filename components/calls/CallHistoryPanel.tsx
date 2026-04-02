"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CallLogRow } from "@/lib/call-log-api";
import { useCallLogsQuery } from "@/hooks/use-call-logs-query";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Loader2,
  Phone,
  PhoneMissed,
  RefreshCw,
  Video,
} from "lucide-react";

function formatWhen(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const sameDay =
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear();
  if (sameDay) {
    return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDuration(sec: number | null | undefined) {
  if (sec == null || sec <= 0) return null;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function rowMeta(row: CallLogRow) {
  const isMissed = row.outcome === "missed";
  const isCancelled = row.outcome === "cancelled";
  const isFailed = row.outcome === "failed";
  const sub = isMissed
    ? "Missed"
    : isCancelled
      ? "Cancelled"
      : isFailed
        ? "Failed"
        : formatDuration(row.durationSec) ?? "Answered";
  return { isMissed, sub };
}

function CallRow({ row }: { row: CallLogRow }) {
  const out = row.direction === "outgoing";
  const { isMissed, sub } = rowMeta(row);
  const Icon = isMissed ? PhoneMissed : out ? ArrowUpRight : ArrowDownLeft;
  const tone = isMissed
    ? "text-red-600 dark:text-red-400"
    : out
      ? "text-[#6366F1]"
      : "text-emerald-600 dark:text-emerald-400";

  return (
    <div className="flex items-center gap-3 rounded-xl border border-border/50 bg-card/80 px-3 py-2.5 dark:border-white/10">
      <div
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-full bg-muted/80 dark:bg-neutral-800",
          tone,
        )}
      >
        <Icon className="size-5" strokeWidth={2} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold text-foreground">{row.peerName}</p>
          {row.kind === "video" ? (
            <Video className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          ) : (
            <Phone className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {out ? "Outgoing" : "Incoming"} · {sub}
        </p>
      </div>
      <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">
        {formatWhen(row.startedAt)}
      </span>
    </div>
  );
}

export function CallHistoryPanel() {
  const { data: logs = [], isLoading, isError, refetch, isFetching } = useCallLogsQuery(true);

  return (
    <div className="flex min-h-[min(100vh-16rem,720px)] flex-col overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-b from-background to-muted/20 shadow-sm dark:border-white/10 dark:to-neutral-950/80">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border/60 px-4 py-3 dark:border-white/10">
        <div>
          <p className="text-sm font-semibold tracking-tight">Calls</p>
          <p className="text-[11px] text-muted-foreground">Workspace · Like WhatsApp call history</p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 gap-1.5 rounded-lg text-xs"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          <RefreshCw className={cn("size-3.5", isFetching && "animate-spin")} />
          Refresh
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="size-8 animate-spin text-[#6366F1]" />
          </div>
        ) : isError ? (
          <p className="py-12 text-center text-sm text-muted-foreground">Could not load call history.</p>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <div className="rounded-full bg-muted/80 p-4">
              <Phone className="size-8 text-muted-foreground" />
            </div>
            <p className="text-sm font-medium">No calls yet</p>
            <p className="max-w-sm text-xs text-muted-foreground">
              Audio and video calls with your team appear here with time and duration.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {logs.map((row) => (
              <CallRow key={row.id} row={row} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
