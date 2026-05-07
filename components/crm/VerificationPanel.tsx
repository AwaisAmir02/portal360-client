"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { apiErrorMessage } from "@/lib/api-client";
import { CrmModalShell } from "@/components/crm/modals/CrmModalShell";
import { ConfirmDialog } from "@/components/common/AppDialog";
import {
  ShieldCheck,
  Plus,
  RefreshCw,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  Check,
} from "lucide-react";
import {
  useVerifimeConnectionQuery,
  useVerifimeOrgChecksQuery,
  useVerifimeScheduleQuery,
  useVerifimeCreateScheduleMutation,
  useVerifimeRunCheckMutation,
  useVerifimeConfirmCheckMutation,
  useVerifimeScheduleResultsQuery,
  useVerifimeResultDetailQuery,
  type VerifimeScheduleStatus,
  type VerifimeResultStatus,
  type VerifimeScheduleResult,
} from "@/hooks/use-verifime";

// ─── Helpers ──────────────────────────────────────────────────────────────

function formatDate(s: string | null | undefined) {
  if (!s) return "Not scheduled";
  return new Date(s).toLocaleDateString("en-AU", { day: "numeric", month: "short", year: "numeric" });
}

function ScheduleBadge({ status }: { status: VerifimeScheduleStatus }) {
  const cfg: Record<VerifimeScheduleStatus, { label: string; cls: string }> = {
    ACTIVE: { label: "Active", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" },
    PENDING_CONFIRMATION: { label: "Awaiting Your Confirmation", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
    OVERDUE: { label: "Overdue", cls: "bg-red-500/15 text-red-700 dark:text-red-400" },
    ONE_TIME_DONE: { label: "Completed", cls: "bg-muted/60 text-muted-foreground" },
  };
  const c = cfg[status];
  return <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase", c.cls)}>{c.label}</span>;
}

function ResultBadge({ status }: { status: VerifimeResultStatus }) {
  const cfg: Record<VerifimeResultStatus, { label: string; cls: string; Icon: React.ElementType }> = {
    PASS: { label: "Passed", cls: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400", Icon: CheckCircle2 },
    FAIL: { label: "Failed", cls: "bg-red-500/15 text-red-700 dark:text-red-400", Icon: XCircle },
    PARTIAL: { label: "Partial", cls: "bg-amber-500/15 text-amber-700 dark:text-amber-400", Icon: AlertTriangle },
    PROCESSING: { label: "Processing", cls: "bg-blue-500/15 text-blue-700 dark:text-blue-400", Icon: Loader2 },
    EXPIRED: { label: "Expired", cls: "bg-muted/60 text-muted-foreground", Icon: Clock },
  };
  const c = cfg[status];
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase", c.cls)}>
      <c.Icon className={cn("size-2.5", status === "PROCESSING" && "animate-spin")} />
      {c.label}
    </span>
  );
}

function RiskBadge({ level }: { level: "LOW" | "MEDIUM" | "HIGH" | null }) {
  if (!level) return <span className="text-xs text-muted-foreground">—</span>;
  const cls = level === "LOW" ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" :
    level === "MEDIUM" ? "bg-amber-500/15 text-amber-700 dark:text-amber-400" :
    "bg-red-500/15 text-red-700 dark:text-red-400";
  return <span className={cn("inline-block rounded-full px-2 py-0.5 text-[10px] font-bold uppercase", cls)}>{level}</span>;
}

// ─── Schedule Setup Modal ─────────────────────────────────────────────────

function ScheduleSetupModal({
  open,
  onClose,
  entityId,
  prefillEmail,
  prefillName,
}: {
  open: boolean;
  onClose: () => void;
  entityId: string;
  prefillEmail?: string;
  prefillName?: string;
}) {
  const orgChecksQuery = useVerifimeOrgChecksQuery(open ? entityId : null);
  const createMut = useVerifimeCreateScheduleMutation(entityId);

  const [email, setEmail] = React.useState(prefillEmail ?? "");
  const [name, setName] = React.useState(prefillName ?? "");
  const [phone, setPhone] = React.useState("");
  const [selected, setSelected] = React.useState<string[]>([]);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!open) { setEmail(prefillEmail ?? ""); setName(prefillName ?? ""); setPhone(""); setSelected([]); setError(null); }
  }, [open, prefillEmail, prefillName]);

  React.useEffect(() => {
    if (orgChecksQuery.data) {
      const pre = orgChecksQuery.data.currentSelection.length > 0
        ? orgChecksQuery.data.currentSelection
        : orgChecksQuery.data.recommended.map((c) => c.type);
      setSelected(pre);
    }
  }, [orgChecksQuery.data]);

  const toggleCheck = (type: string) => {
    setSelected((prev) => prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]);
  };

  const total = React.useMemo(() => {
    const checks = orgChecksQuery.data;
    if (!checks) return 0;
    const all = [...checks.favorites, ...checks.recommended, ...checks.others];
    return selected.reduce((sum, type) => {
      const item = all.find((c) => c.type === type);
      return sum + (item?.price ?? 0);
    }, 0);
  }, [selected, orgChecksQuery.data]);

  const handleSave = async () => {
    if (!email.trim() || !email.includes("@")) { setError("Valid client email is required"); return; }
    if (selected.length === 0) { setError("Select at least one check"); return; }
    setError(null);
    try {
      await createMut.mutateAsync({
        clientEmail: email.trim(),
        ...(name.trim() ? { clientName: name.trim() } : {}),
        ...(phone.trim() ? { clientPhone: phone.trim() } : {}),
        selectedChecks: selected,
      });
      onClose();
    } catch (e) {
      setError(apiErrorMessage(e));
    }
  };

  const renderGroup = (items: Array<{ type: string; label: string; price: number | null; isPOA: boolean }>, icon: string, groupLabel: string) => {
    if (!items.length) return null;
    return (
      <div className="space-y-1.5">
        <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{icon} {groupLabel}</p>
        {items.map((item) => (
          <button
            key={item.type}
            type="button"
            onClick={() => toggleCheck(item.type)}
            className={cn(
              "flex w-full items-center gap-3 rounded-lg border p-2.5 text-left transition-colors",
              selected.includes(item.type) ? "border-emerald-500/40 bg-emerald-500/8" : "border-border/50 hover:bg-muted/20"
            )}
          >
            <div className={cn("flex size-4 shrink-0 items-center justify-center rounded border-2 transition-colors",
              selected.includes(item.type) ? "border-emerald-600 bg-emerald-600" : "border-border"
            )}>
              {selected.includes(item.type) && <Check className="size-2.5 text-white" />}
            </div>
            <span className="flex-1 text-xs font-medium text-foreground">{item.label}</span>
            <span className={cn("text-xs font-semibold shrink-0", item.isPOA ? "text-muted-foreground" : "text-foreground")}>
              {item.isPOA ? "POA" : `$${item.price!.toFixed(2)}`}
            </span>
          </button>
        ))}
      </div>
    );
  };

  return (
    <CrmModalShell
      open={open}
      title="Set Up Verification Schedule"
      subtitle="Configure recurring verification checks for this client"
      onClose={onClose}
      maxWidth="max-w-lg"
      bodyClassName="max-h-[70vh] overflow-y-auto px-5 py-4 space-y-4"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button
            className="bg-emerald-600 text-white hover:bg-emerald-700 gap-2"
            disabled={createMut.isPending}
            onClick={() => void handleSave()}
          >
            {createMut.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
            Save Schedule
          </Button>
        </>
      }
    >
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Client Email *</label>
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="client@example.com" />
      </div>
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Client Name</label>
        <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
      </div>
      <div className="space-y-1.5">
        <label className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Client Phone</label>
        <Input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+61 4xx xxx xxx" />
      </div>

      {orgChecksQuery.isLoading ? (
        <div className="flex items-center gap-2 py-4 text-muted-foreground text-sm">
          <Loader2 className="size-4 animate-spin" /> Loading available checks…
        </div>
      ) : orgChecksQuery.data ? (
        <div className="space-y-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Select Checks</p>
          {renderGroup(orgChecksQuery.data.favorites, "⭐", "Favorites")}
          {renderGroup(orgChecksQuery.data.recommended, "✅", "Recommended")}
          {renderGroup(orgChecksQuery.data.others, "📋", "Others")}
          <div className="rounded-lg border border-border/50 bg-muted/10 p-2.5 text-xs font-medium text-foreground">
            Total: AUD ${total.toFixed(2)} (+ POA items not included)
          </div>
        </div>
      ) : null}

      {error && (
        <p className="rounded-lg border border-destructive/30 bg-destructive/8 p-2.5 text-xs text-destructive">{error}</p>
      )}
    </CrmModalShell>
  );
}

// ─── Result Detail Modal ──────────────────────────────────────────────────

function ResultDetailModal({ open, onClose, entityId, resultId }: {
  open: boolean; onClose: () => void; entityId: string | null; resultId: string | null;
}) {
  const { data, isLoading } = useVerifimeResultDetailQuery(entityId, resultId);

  return (
    <CrmModalShell
      open={open}
      title="Verification Result"
      subtitle="Detailed check results for this verification"
      onClose={onClose}
      maxWidth="max-w-lg"
      bodyClassName="max-h-[70vh] overflow-y-auto px-5 py-4 space-y-4"
    >
      {isLoading ? (
        <div className="flex items-center gap-2 py-8 justify-center text-muted-foreground">
          <Loader2 className="size-5 animate-spin" />
        </div>
      ) : data ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <ResultBadge status={data.overallStatus} />
            <RiskBadge level={data.riskRating} />
            {data.assessmentStatus && (
              <span className="text-xs text-muted-foreground">{data.assessmentStatus}</span>
            )}
          </div>
          {data.reportUrl && (
            <a href={data.reportUrl} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-emerald-700 hover:underline dark:text-emerald-400">
              View Full Report <ExternalLink className="size-3.5" />
            </a>
          )}
          {data.checks && data.checks.length > 0 && (
            <div className="rounded-xl border border-border/60 overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-muted/40 border-b border-border/60">
                  <tr>
                    <th className="px-3 py-2 text-left text-[10px] font-bold uppercase text-muted-foreground">Check</th>
                    <th className="px-3 py-2 text-left text-[10px] font-bold uppercase text-muted-foreground">Status</th>
                    <th className="px-3 py-2 text-left text-[10px] font-bold uppercase text-muted-foreground">Message</th>
                  </tr>
                </thead>
                <tbody>
                  {data.checks.map((c, i) => (
                    <tr key={i} className="border-b border-border/40 last:border-0">
                      <td className="px-3 py-2 font-medium text-foreground">{c.name}</td>
                      <td className="px-3 py-2">{c.status}</td>
                      <td className="px-3 py-2 text-muted-foreground text-xs">{c.message ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <div className="text-xs text-muted-foreground space-y-0.5">
            <p>Passed: <span className="font-semibold text-emerald-700">{data.passedChecks}</span></p>
            <p>Failed: <span className="font-semibold text-red-700">{data.failedChecks}</span></p>
            {data.completedAt && <p>Completed: {formatDate(data.completedAt)}</p>}
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground py-4">Could not load result details.</p>
      )}
    </CrmModalShell>
  );
}

// ─── Main Panel ───────────────────────────────────────────────────────────

export function VerificationPanel({ entityId }: { entityId: string | null }) {
  const { data: connData } = useVerifimeConnectionQuery();
  const scheduleQuery = useVerifimeScheduleQuery(entityId);
  const resultsQuery = useVerifimeScheduleResultsQuery(entityId);
  const runCheckMut = useVerifimeRunCheckMutation(entityId ?? "");
  const confirmCheckMut = useVerifimeConfirmCheckMutation(entityId ?? "");

  const [showSetup, setShowSetup] = React.useState(false);
  const [showResultDetail, setShowResultDetail] = React.useState(false);
  const [selectedResultId, setSelectedResultId] = React.useState<string | null>(null);
  const [checkBusy, setCheckBusy] = React.useState(false);
  const [toast, setToast] = React.useState<{ type: "success" | "error" | "warning"; text: string } | null>(null);

  const isConnected = connData?.isConnected ?? false;
  const schedule = scheduleQuery.data;

  React.useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(id);
  }, [toast]);

  const handleRunCheck = async (isConfirm: boolean) => {
    if (!entityId) return;
    setCheckBusy(true);
    try {
      const mut = isConfirm ? confirmCheckMut : runCheckMut;
      const result = await mut.mutateAsync();

      if (result.requiresAction && result.clientSecret && result.paymentIntentId) {
        const stripeKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
        const stripeGlobal = (window as unknown as { Stripe?: (key: string) => { confirmCardPayment: (s: string) => Promise<{ error?: { message?: string } }> } }).Stripe;
        if (stripeGlobal && stripeKey) {
          setToast({ type: "warning", text: "Processing payment…" });
          const stripe = stripeGlobal(stripeKey);
          const confirmResult = await stripe.confirmCardPayment(result.clientSecret);
          if (confirmResult.error) {
            setToast({ type: "error", text: confirmResult.error.message ?? "Payment failed" });
            return;
          }
        } else {
          setToast({ type: "error", text: "Payment processing unavailable. Contact support." });
          return;
        }
      }

      if (result.orderId && result.inviteSent) {
        setToast({ type: "success", text: `Verification invite sent to ${schedule?.clientEmail ?? "client"}` });
      } else if (result.orderId && !result.inviteSent) {
        setToast({ type: "warning", text: `Payment taken but invite failed — contact support with reference: ${result.referenceId ?? result.orderId}` });
      }
    } catch (e) {
      setToast({ type: "error", text: apiErrorMessage(e) });
    } finally {
      setCheckBusy(false);
    }
  };

  if (!entityId) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 px-4 py-12 text-center">
        <p className="text-sm text-muted-foreground">No entity selected</p>
      </div>
    );
  }

  if (!isConnected) {
    return (
      <div className="rounded-2xl border border-dashed border-border/70 px-4 py-12 text-center">
        <ShieldCheck className="mx-auto size-10 text-muted-foreground/30 mb-3" strokeWidth={1.2} />
        <p className="text-sm font-medium text-foreground">VerifiMe is not connected</p>
        <p className="mt-2 text-xs text-muted-foreground">
          Go to Marketplace → VerifiMe and connect your account to run verification checks.
        </p>
      </div>
    );
  }

  if (scheduleQuery.isLoading) {
    return <div className="space-y-4">{[1, 2].map((i) => <div key={i} className="h-20 animate-pulse rounded-xl bg-muted" />)}</div>;
  }

  return (
    <div className="space-y-6">
      <ScheduleSetupModal
        open={showSetup}
        onClose={() => setShowSetup(false)}
        entityId={entityId}
      />
      <ResultDetailModal
        open={showResultDetail}
        onClose={() => { setShowResultDetail(false); setSelectedResultId(null); }}
        entityId={entityId}
        resultId={selectedResultId}
      />

      {/* State A: No schedule */}
      {!schedule ? (
        <div className="rounded-2xl border border-dashed border-border/70 px-4 py-12 text-center">
          <ShieldCheck className="mx-auto size-10 text-muted-foreground/30 mb-3" strokeWidth={1.2} />
          <p className="text-sm font-medium text-foreground">No verification schedule set up</p>
          <p className="mt-2 text-xs text-muted-foreground">Set up a verification schedule to run AML/CTF checks for this client.</p>
          <Button
            size="sm"
            className="mt-4 gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
            onClick={() => setShowSetup(true)}
          >
            <Plus className="size-3.5" />
            Set Up Verification
          </Button>
        </div>
      ) : (
        <>
          {/* State B: Schedule exists */}
          <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <ScheduleBadge status={schedule.status} />
                <p className="text-sm font-semibold text-foreground mt-2">{schedule.clientName ?? schedule.clientEmail}</p>
                {schedule.clientName && <p className="text-xs text-muted-foreground">{schedule.clientEmail}</p>}
              </div>
              <div className="text-right space-y-1">
                <p className="text-xs text-muted-foreground">Next due: <span className="font-medium text-foreground">{formatDate(schedule.nextDueDate)}</span></p>
                <p className="text-xs text-muted-foreground">Last verified: <span className="font-medium text-foreground">{formatDate(schedule.lastVerificationDate)}</span></p>
              </div>
            </div>

            {schedule.selectedChecks.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {schedule.selectedChecks.map((c) => (
                  <span key={c} className="rounded-full border border-border/60 bg-muted/30 px-2 py-0.5 text-[10px] font-medium text-muted-foreground">{c}</span>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {(schedule.status === "ACTIVE" || schedule.status === "OVERDUE") && (
                <Button
                  size="sm"
                  className="gap-2 bg-emerald-600 text-white hover:bg-emerald-700"
                  disabled={checkBusy}
                  onClick={() => void handleRunCheck(false)}
                >
                  {checkBusy ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
                  {checkBusy ? "Processing payment…" : "Run Check"}
                </Button>
              )}
              {schedule.status === "PENDING_CONFIRMATION" && (
                <Button
                  size="sm"
                  className="gap-2 bg-amber-600 text-white hover:bg-amber-700"
                  disabled={checkBusy}
                  onClick={() => void handleRunCheck(true)}
                >
                  {checkBusy ? <Loader2 className="size-3.5 animate-spin" /> : <ShieldCheck className="size-3.5" />}
                  {checkBusy ? "Processing payment…" : "Confirm & Run Check"}
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                className="gap-2"
                onClick={() => setShowSetup(true)}
              >
                Edit Schedule
              </Button>
            </div>
          </div>

          {/* Verification History */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-foreground">Verification History</p>
              <Button
                size="sm"
                variant="ghost"
                className="gap-1.5 text-xs"
                disabled={resultsQuery.isFetching}
                onClick={() => void resultsQuery.refetch()}
              >
                <RefreshCw className={cn("size-3.5", resultsQuery.isFetching && "animate-spin")} />
                Refresh
              </Button>
            </div>

            {resultsQuery.isLoading ? (
              <div className="space-y-2">{[1, 2].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-muted" />)}</div>
            ) : !resultsQuery.data?.items.length ? (
              <div className="rounded-2xl border border-dashed border-border/70 px-4 py-8 text-center">
                <p className="text-sm text-muted-foreground">No verification history yet</p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border border-border/60">
                <table className="w-full text-sm">
                  <thead className="border-b border-border/60 bg-muted/40">
                    <tr>
                      <th className="px-3 py-2 text-left text-[10px] font-bold uppercase text-muted-foreground">Date</th>
                      <th className="px-3 py-2 text-left text-[10px] font-bold uppercase text-muted-foreground">Status</th>
                      <th className="px-3 py-2 text-left text-[10px] font-bold uppercase text-muted-foreground">Risk</th>
                      <th className="px-3 py-2 text-right text-[10px] font-bold uppercase text-muted-foreground">Amount</th>
                      <th className="px-3 py-2 text-left text-[10px] font-bold uppercase text-muted-foreground">Triggered By</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {(resultsQuery.data.items as VerifimeScheduleResult[]).map((row) => (
                      <tr key={row.id} className="border-b border-border/40 last:border-0 hover:bg-muted/10 transition-colors">
                        <td className="px-3 py-2 text-muted-foreground whitespace-nowrap">{formatDate(row.createdAt)}</td>
                        <td className="px-3 py-2"><ResultBadge status={row.status} /></td>
                        <td className="px-3 py-2"><RiskBadge level={row.riskRating} /></td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold whitespace-nowrap">
                          ${row.totalAmount.toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-muted-foreground text-xs">{row.triggeredBy ?? "—"}</td>
                        <td className="px-3 py-2">
                          <button
                            type="button"
                            onClick={() => { setSelectedResultId(row.id); setShowResultDetail(true); }}
                            className="inline-flex items-center gap-1 text-xs text-emerald-700 hover:underline dark:text-emerald-400"
                          >
                            View Details <ChevronRight className="size-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* Toast */}
      {toast && (
        <div className={cn(
          "fixed bottom-6 right-6 z-[200] max-w-sm rounded-xl px-4 py-3 text-sm font-medium shadow-xl",
          toast.type === "success" ? "bg-emerald-600 text-white" :
          toast.type === "warning" ? "bg-amber-600 text-white" :
          "bg-red-600 text-white"
        )}>
          {toast.text}
        </div>
      )}
    </div>
  );
}
