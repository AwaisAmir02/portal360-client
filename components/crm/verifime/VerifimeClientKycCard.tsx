"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Loader2, RefreshCw, ShieldCheck, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  useVerifimeConnectionQuery,
  useVerifimeOrdersByClientRecord,
  verifimeQk,
  type VerifimeOrder,
} from "@/hooks/use-verifime";
import { VerifimeStatusBadge } from "./VerifimeStatusBadge";
import { VerifimeRunModal, type VerifimeRunContext } from "./VerifimeRunModal";
import { useQueryClient } from "@tanstack/react-query";

interface VerifimeClientKycCardProps {
  clientRecordId: string;
  clientName?: string;
  /** Primary entity ID used for fetching org checks. */
  primaryEntityId?: string | null;
}

function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function countByStatus(orders: VerifimeOrder[]) {
  const counts = { total: orders.length, completed: 0, pending: 0, failed: 0, skipped: 0 };
  for (const o of orders) {
    if (o.verifimeStatus === "COMPLETED") counts.completed++;
    else if (o.verifimeStatus === "FAILED" || o.verifimeStatus === "EXPIRED") counts.failed++;
    else counts.pending++;
  }
  return counts;
}

export function VerifimeClientKycCard({
  clientRecordId,
  clientName,
  primaryEntityId,
}: VerifimeClientKycCardProps) {
  const qc = useQueryClient();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [runModalOpen, setRunModalOpen] = useState(false);

  const { data: connection, isLoading: connLoading } = useVerifimeConnectionQuery();
  const { data: orders = [], isLoading: ordersLoading } = useVerifimeOrdersByClientRecord(
    connection?.isConnected ? clientRecordId : null,
  );

  const counts = countByStatus(orders);
  const recentOrders = [...orders]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 10);
  const latestOrder = recentOrders[0] ?? null;

  const runContext: VerifimeRunContext = {
    type: "client",
    clientRecordId,
    primaryEntityId: primaryEntityId ?? undefined,
  };

  const handleRefresh = () => {
    void qc.invalidateQueries({ queryKey: verifimeQk.recordOrders(clientRecordId) });
  };

  if (connLoading) {
    return (
      <div className="rounded-xl border border-border/60 bg-card p-4">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
          KYC Verification
        </p>
        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" />
          Loading…
        </div>
      </div>
    );
  }

  if (!connection?.isConnected) {
    return (
      <div className="rounded-xl border border-dashed border-indigo-500/30 bg-indigo-500/[0.04] p-4">
        <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 dark:text-indigo-300">
          KYC Verification
        </p>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Connect VeriFime in Marketplace to enable KYC / AML verification for this client.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-xl border border-border/60 bg-card p-4 shadow-sm">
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

        {ordersLoading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3 animate-spin" />
            Loading verification data…
          </div>
        ) : (
          <>
            {/* Summary stats */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Total", value: counts.total, cls: "text-foreground" },
                { label: "Completed", value: counts.completed, cls: "text-emerald-600" },
                { label: "Pending", value: counts.pending, cls: "text-amber-600" },
                { label: "Failed", value: counts.failed, cls: "text-red-600" },
              ].map((s) => (
                <div key={s.label} className="rounded-lg border border-border/50 bg-background px-2.5 py-2 text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    {s.label}
                  </p>
                  <p className={cn("mt-0.5 text-base font-bold tabular-nums", s.cls)}>{s.value}</p>
                </div>
              ))}
            </div>

            {/* Latest order */}
            {latestOrder ? (
              <div className="mt-3 space-y-1.5 border-t border-border/40 pt-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Latest</span>
                  <VerifimeStatusBadge status={latestOrder.verifimeStatus} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Email</span>
                  <span className="max-w-[180px] truncate font-medium text-foreground">
                    {latestOrder.endClientEmail || "—"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Date</span>
                  <span className="font-medium text-foreground">{fmtDate(latestOrder.createdAt)}</span>
                </div>
              </div>
            ) : (
              <p className="mt-3 text-xs text-muted-foreground">No verifications run yet.</p>
            )}

            {/* History */}
            {recentOrders.length > 1 ? (
              <>
                <button
                  type="button"
                  className="mt-3 flex w-full items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                  onClick={() => setHistoryOpen((v) => !v)}
                >
                  {historyOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
                  {historyOpen ? "Hide history" : `View ${recentOrders.length} recent orders`}
                </button>
                {historyOpen ? (
                  <ul className="mt-2 space-y-2">
                    {recentOrders.slice(1).map((o) => (
                      <li
                        key={o.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/20 px-3 py-2 text-xs"
                      >
                        <span className="max-w-[140px] truncate text-muted-foreground">
                          {o.endClientEmail || "—"}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="text-muted-foreground">{fmtDate(o.createdAt)}</span>
                          <VerifimeStatusBadge status={o.verifimeStatus} />
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            ) : null}
          </>
        )}

        {/* Actions */}
        <div className="mt-4 space-y-1.5">
          <Button
            type="button"
            size="sm"
            className="w-full rounded-xl bg-indigo-600 font-semibold text-white hover:bg-indigo-700"
            onClick={() => setRunModalOpen(true)}
          >
            <Zap className="mr-2 size-3.5" />
            Run Bulk Verification
          </Button>
        </div>
      </div>

      <VerifimeRunModal
        open={runModalOpen}
        onClose={() => setRunModalOpen(false)}
        context={runContext}
        onSuccess={handleRefresh}
      />
    </>
  );
}
