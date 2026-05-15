"use client";

import { useState } from "react";
import { AlertCircle, ChevronDown, ChevronUp, Loader2, MailX, RefreshCw, ShieldCheck, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  useVerifimeConnectionQuery,
  useVerifimeOrdersQuery,
  verifimeQk,
  type VerifimeOrder,
} from "@/hooks/use-verifime";
import { VerifimeStatusBadge } from "./VerifimeStatusBadge";
import { VerifimeRunModal, type VerifimeRunContext } from "./VerifimeRunModal";
import { useQueryClient } from "@tanstack/react-query";

interface VerifimeContactKycPanelProps {
  /** The CRM entity this contact belongs to — used for API calls. */
  crmEntityId: string | null | undefined;
  contactId: string;
  contactEmail: string | null | undefined;
  clientRecordId?: string | null;
}

function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
}

function filterByEmail(orders: VerifimeOrder[], email: string) {
  const lower = email.trim().toLowerCase();
  return orders.filter((o) => o.endClientEmail?.trim().toLowerCase() === lower);
}

export function VerifimeContactKycPanel({
  crmEntityId,
  contactId,
  contactEmail,
  clientRecordId,
}: VerifimeContactKycPanelProps) {
  const qc = useQueryClient();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [runModalOpen, setRunModalOpen] = useState(false);

  const { data: connection, isLoading: connLoading } = useVerifimeConnectionQuery();
  const { data: allEntityOrders = [], isLoading: ordersLoading } = useVerifimeOrdersQuery(
    connection?.isConnected && crmEntityId ? crmEntityId : null,
  );

  const contactOrders = contactEmail
    ? filterByEmail(allEntityOrders, contactEmail)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    : [];

  const latestOrder = contactOrders[0] ?? null;

  const runContext: VerifimeRunContext = {
    type: "contact",
    crmEntityId: crmEntityId ?? "",
    contactId,
    contactEmail: contactEmail ?? undefined,
    clientRecordId: clientRecordId ?? undefined,
  };

  const handleRefresh = () => {
    if (crmEntityId) {
      void qc.invalidateQueries({ queryKey: verifimeQk.orders(crmEntityId) });
    }
  };

  // ── Not connected ──────────────────────────────────────────────────────
  if (connLoading) {
    return (
      <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
        <Loader2 className="size-3.5 animate-spin" />
        Loading VeriFime status…
      </div>
    );
  }

  if (!connection?.isConnected) {
    return (
      <div className="rounded-xl border border-dashed border-indigo-500/30 bg-indigo-500/[0.04] p-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-indigo-600" />
          <p className="text-xs font-bold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
            VeriFime KYC / AML
          </p>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Connect VeriFime in Marketplace to run digital KYC / AML verification for this contact.
        </p>
      </div>
    );
  }

  // ── No entity context ──────────────────────────────────────────────────
  if (!crmEntityId) {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-4 text-xs text-amber-800 dark:text-amber-200">
        <AlertCircle className="mb-1 size-4" />
        VeriFime verification requires this contact to be linked to an entity.
      </div>
    );
  }

  // ── No email ───────────────────────────────────────────────────────────
  const hasEmail = Boolean(contactEmail?.trim());

  return (
    <>
      <div className="space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-4 text-indigo-600" />
            <p className="text-sm font-bold text-foreground">VeriFime Verification</p>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 rounded-lg"
            title="Refresh"
            onClick={handleRefresh}
          >
            <RefreshCw className="size-3.5 text-muted-foreground" />
          </Button>
        </div>

        {/* Email warning */}
        {!hasEmail ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-3 text-sm text-amber-800 dark:text-amber-200">
            <MailX className="mt-0.5 size-4 shrink-0" />
            <div>
              <p className="font-semibold">Email address required</p>
              <p className="mt-0.5 text-xs text-amber-700 dark:text-amber-300">
                Add an email on the Contact tab to run VeriFime verification.
              </p>
            </div>
          </div>
        ) : null}

        {/* Latest order */}
        {ordersLoading ? (
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Loader2 className="size-3 animate-spin" />
            Loading verification history…
          </div>
        ) : latestOrder ? (
          <div className="rounded-xl border border-border/60 bg-muted/20 p-4">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-muted-foreground">
              Latest verification
            </p>
            <div className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Status</span>
                <VerifimeStatusBadge status={latestOrder.verifimeStatus} />
              </div>
              {latestOrder.assessmentStatus ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Assessment</span>
                  <VerifimeStatusBadge status={latestOrder.assessmentStatus} />
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Invite sent</span>
                <span className={cn("text-xs font-semibold", latestOrder.inviteSentAt ? "text-emerald-600" : "text-muted-foreground")}>
                  {latestOrder.inviteSentAt ? fmtDate(latestOrder.inviteSentAt) : "Not sent"}
                </span>
              </div>
              {latestOrder.completedAt ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Completed</span>
                  <span className="font-medium text-foreground">{fmtDate(latestOrder.completedAt)}</span>
                </div>
              ) : null}
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Created</span>
                <span className="font-medium text-foreground">{fmtDate(latestOrder.createdAt)}</span>
              </div>
              {latestOrder.verificationReportUrl ? (
                <div className="pt-1">
                  <a
                    href={latestOrder.verificationReportUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-semibold text-indigo-600 underline underline-offset-2 dark:text-indigo-400"
                  >
                    View verification report →
                  </a>
                </div>
              ) : null}
            </div>
          </div>
        ) : hasEmail ? (
          <div className="rounded-xl border border-dashed border-border/60 px-4 py-6 text-center text-xs text-muted-foreground">
            No verification runs yet for this contact.
          </div>
        ) : null}

        {/* History */}
        {contactOrders.length > 1 ? (
          <>
            <button
              type="button"
              className="flex w-full items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              onClick={() => setHistoryOpen((v) => !v)}
            >
              {historyOpen ? <ChevronUp className="size-3.5" /> : <ChevronDown className="size-3.5" />}
              {historyOpen ? "Hide history" : `View all ${contactOrders.length} runs`}
            </button>
            {historyOpen ? (
              <ul className="space-y-2">
                {contactOrders.slice(1).map((o) => (
                  <li
                    key={o.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/50 bg-muted/20 px-3 py-2 text-xs"
                  >
                    <span className="text-muted-foreground">{fmtDate(o.createdAt)}</span>
                    <VerifimeStatusBadge status={o.verifimeStatus} />
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        ) : null}

        {/* Run verification action */}
        <Button
          type="button"
          size="sm"
          className="w-full rounded-xl bg-indigo-600 font-semibold text-white hover:bg-indigo-700"
          disabled={!hasEmail}
          onClick={() => setRunModalOpen(true)}
        >
          <Zap className="mr-2 size-3.5" />
          Run Verification
        </Button>
      </div>

      {hasEmail ? (
        <VerifimeRunModal
          open={runModalOpen}
          onClose={() => setRunModalOpen(false)}
          context={runContext}
          onSuccess={handleRefresh}
        />
      ) : null}
    </>
  );
}
