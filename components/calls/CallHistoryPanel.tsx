"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { CallLogRow } from "@/lib/call-log-api";
import { useCallLogsQuery } from "@/hooks/use-call-logs-query";
import { useCallUi, type CallPeer } from "@/contexts/call-ui-context";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { TeamMemberCallPicker } from "@/components/calls/TeamMemberCallPicker";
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
        ? "No answer / failed"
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
    <div className="flex items-center gap-3 rounded-2xl border border-white/8 bg-[#111c2a] px-3 py-3">
      <div
        className={cn(
          "flex size-11 shrink-0 items-center justify-center rounded-2xl bg-[#0c1420]",
          tone,
        )}
      >
        <Icon className="size-5" strokeWidth={2} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-semibold text-white">{row.peerName}</p>
          {row.kind === "video" ? (
            <Video className="size-3.5 shrink-0 text-slate-500" aria-hidden />
          ) : (
            <Phone className="size-3.5 shrink-0 text-slate-500" aria-hidden />
          )}
        </div>
        <p className="text-xs text-slate-400">
          {out ? "Outgoing" : "Incoming"} · {sub}
        </p>
      </div>
      <span className="shrink-0 text-[11px] tabular-nums text-slate-500">
        {formatWhen(row.startedAt)}
      </span>
    </div>
  );
}

export function CallHistoryPanel({
  entityId,
  entityLabel,
}: {
  entityId?: string | null;
  entityLabel?: string;
}) {
  const { data: logs = [], isLoading, isError, refetch, isFetching } = useCallLogsQuery(
    true,
    entityId,
  );
  const { data: session } = usePortalSession();
  const { userId, isClientPortalUser } = React.useMemo(() => derivePortalLabels(session), [session]);
  const callUi = useCallUi();
  const [callPeer, setCallPeer] = React.useState<CallPeer | null>(null);
  const answeredCount = logs.filter((row) => row.outcome === "completed").length;
  const missedCount = logs.filter((row) => row.outcome === "missed").length;

  return (
    <div className="flex min-h-[min(100vh-16rem,720px)] flex-col overflow-hidden rounded-[24px] border border-white/8 bg-[#101926] shadow-[0_28px_80px_-52px_rgba(15,23,42,0.95)]">
      <div className="flex shrink-0 flex-col gap-4 border-b border-white/8 bg-[#111c2a] px-4 py-4 sm:px-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-base font-semibold tracking-tight text-white">Calls</p>
          <p className="mt-0.5 max-w-xl text-[11px] leading-relaxed text-slate-400">
            {entityId
              ? `Internal call history and live calls linked to ${entityLabel ?? "the selected client"}.`
              : "Choose a client first so call history stays attached to one communication workspace."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {callUi ? (
            <>
              <div className="min-w-[200px] max-w-[280px] flex-1">
                <TeamMemberCallPicker
                  currentUserId={userId}
                  enabled={!isClientPortalUser}
                  selected={callPeer}
                  onSelect={setCallPeer}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-1 rounded-xl border-white/10 bg-[#0c1420] text-slate-200 hover:bg-[#162133]"
                disabled={isClientPortalUser || !callPeer || !entityId}
                onClick={() =>
                  callPeer && callUi.startCall("audio", callPeer, { entityId })
                }
              >
                <Phone className="size-3.5" />
                Voice
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 gap-1 rounded-xl border-white/10 bg-[#0c1420] text-slate-200 hover:bg-[#162133]"
                disabled={isClientPortalUser || !callPeer || !entityId}
                onClick={() =>
                  callPeer && callUi.startCall("video", callPeer, { entityId })
                }
              >
                <Video className="size-3.5" />
                Video
              </Button>
            </>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-9 gap-1.5 rounded-xl border-white/10 bg-[#0c1420] text-xs text-slate-200 hover:bg-[#162133]"
            onClick={() => void refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={cn("size-3.5", isFetching && "animate-spin")} />
            Refresh
          </Button>
        </div>
      </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-2xl border border-white/8 bg-[#0c1420] px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Total</p>
            <p className="mt-2 text-lg font-semibold text-white">{logs.length}</p>
          </div>
          <div className="rounded-2xl border border-white/8 bg-[#0c1420] px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Answered</p>
            <p className="mt-2 text-lg font-semibold text-white">{answeredCount}</p>
          </div>
          <div className="rounded-2xl border border-white/8 bg-[#0c1420] px-4 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Missed</p>
            <p className="mt-2 text-lg font-semibold text-white">{missedCount}</p>
          </div>
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto bg-[#0c1420] px-3 py-3 sm:px-4">
        {isLoading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="size-8 animate-spin text-[#6366F1]" />
          </div>
        ) : isError ? (
          <p className="py-12 text-center text-sm text-slate-400">Could not load call history.</p>
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-16 text-center">
            <div className="rounded-3xl border border-white/8 bg-[#111c2a] p-4">
              <Phone className="size-8 text-slate-400" />
            </div>
            <p className="text-sm font-medium text-white">No calls yet</p>
            <p className="max-w-sm text-xs text-slate-400">
              {entityId
                ? "Select a teammate above and start a call. Completed, missed, and incoming/outgoing entries for this client will appear here."
                : "Select a CRM client first, then start a call from this workspace."}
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
