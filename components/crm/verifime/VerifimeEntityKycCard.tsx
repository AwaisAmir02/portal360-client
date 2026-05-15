"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Loader2, RefreshCw, ShieldCheck, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  useVerifimeConnectionQuery,
  useVerifimeScheduleQuery,
  useVerifimeScheduleResultsQuery,
} from "@/hooks/use-verifime";
import { VerifimeStatusBadge } from "./VerifimeStatusBadge";
import { VerifimeRunModal, type VerifimeRunContext } from "./VerifimeRunModal";
import { useQueryClient } from "@tanstack/react-query";
import { verifimeQk } from "@/hooks/use-verifime";

interface VerifimeEntityKycCardProps {
  crmEntityId: string;
  clientRecordId?: string | null;
}

function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

export function VerifimeEntityKycCard({ crmEntityId, clientRecordId }: VerifimeEntityKycCardProps) {
  const qc = useQueryClient();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [runModalOpen, setRunModalOpen] = useState(false);

  const { data: connection, isLoading: connLoading } = useVerifimeConnectionQuery();
  const { data: schedule, isLoading: schedLoading } = useVerifimeScheduleQuery(
    connection?.isConnected ? crmEntityId : null,
  );
  const { data: resultsData, isLoading: resultsLoading } = useVerifimeScheduleResultsQuery(
    connection?.isConnected ? crmEntityId : null,
    1,
  );

  const results = resultsData?.items ?? [];
  const latest = results[0] ?? null;

  const runContext: VerifimeRunContext = {
    type: "entity",
    crmEntityId,
    clientRecordId: clientRecordId ?? undefined,
  };

  const handleRefresh = () => {
    void qc.invalidateQueries({ queryKey: verifimeQk.schedule(crmEntityId) });
    void qc.invalidateQueries({ queryKey: verifimeQk.scheduleResults(crmEntityId, 1) });
  };

  if (connLoading) {
    return (
      <section className="rounded-xl border border-border/60 bg-background p-4">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          KYC Verification
        </p>
        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" />
          Loading…
        </div>
      </section>
    );
  }

  if (!connection?.isConnected) {
    return (
      <section className="rounded-xl border border-dashed border-indigo-500/30 bg-indigo-500/[0.04] p-4">
        <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
          KYC Verification
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Connect VeriFime in Marketplace to enable KYC / AML verification for this entity.
        </p>
      </section>
    );
  }

  return (
    <>
      <section className="rounded-xl border border-border/60 bg-background p-4">
        {/* Header */}
        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-indigo-600" />
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              KYC Verification
            </p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-7 rounded-lg"
            title="Refresh"
            onClick={handleRefresh}
          >
            <RefreshCw className="size-3.5 text-muted-foreground" />
          </Button>
        </div>

        {/* Schedule status */}
        {schedLoading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3 animate-spin" />
            Loading schedule…
          </div>
        ) : schedule ? (
          <div className="space-y-2 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Schedule</span>
              <VerifimeStatusBadge status={schedule.status} />
            </div>
            {schedule.lastVerificationDate ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Last run</span>
                <span className="font-medium text-foreground">{fmtDate(schedule.lastVerificationDate)}</span>
              </div>
            ) : null}
            {schedule.nextDueDate ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Next due</span>
                <span className="font-medium text-foreground">{fmtDate(schedule.nextDueDate)}</span>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">No schedule configured.</p>
        )}

        {/* Latest result */}
        {latest ? (
          <div className="mt-3 border-t border-border/40 pt-3 text-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Latest result</span>
              <VerifimeStatusBadge status={latest.status} />
            </div>
            {latest.riskRating ? (
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Risk rating</span>
                <span
                  className={cn(
                    "text-xs font-bold",
                    latest.riskRating === "HIGH" && "text-red-600",
                    latest.riskRating === "MEDIUM" && "text-amber-600",
                    latest.riskRating === "LOW" && "text-emerald-600",
                  )}
                >
                  {latest.riskRating}
                </span>
              </div>
            ) : null}
            <div className="mt-1.5 flex items-center justify-between gap-2">
              <span className="text-muted-foreground">Date</span>
              <span className="font-medium text-foreground">{fmtDate(latest.createdAt)}</span>
            </div>
          </div>
        ) : null}

        {/* History toggle */}
        {results.length > 1 ? (
          <button
            type="button"
            className="mt-3 flex w-full items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            onClick={() => setHistoryOpen((v) => !v)}
          >
            {historyOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
            {historyOpen ? "Hide history" : `View ${results.length} results`}
          </button>
        ) : null}

        {historyOpen && results.length > 1 ? (
          <ul className="mt-2 space-y-2">
            {results.slice(1).map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/20 px-3 py-2 text-xs"
              >
                <span className="text-muted-foreground">{fmtDate(r.createdAt)}</span>
                <VerifimeStatusBadge status={r.status} />
              </li>
            ))}
          </ul>
        ) : null}

        {/* Actions */}
        <div className="mt-4 space-y-1.5">
          <Button
            type="button"
            size="sm"
            className="w-full rounded-xl bg-indigo-600 font-semibold text-white hover:bg-indigo-700"
            onClick={() => setRunModalOpen(true)}
            disabled={resultsLoading}
          >
            <Zap className="mr-2 size-3.5" />
            Run Verification
          </Button>
        </div>
      </section>

      <VerifimeRunModal
        open={runModalOpen}
        onClose={() => setRunModalOpen(false)}
        context={runContext}
        onSuccess={handleRefresh}
      />
    </>
  );
}
