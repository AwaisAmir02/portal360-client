"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2, XCircle, Clock, Loader2, RefreshCw, Search,
  Shield, ChevronDown, BellRing, AlertCircle, Users, FileSignature,
  ThumbsUp, ThumbsDown, X, MessageSquare, CalendarDays, ArrowRight,
} from "lucide-react";
import { ESignListView } from "@/components/esign/ESignListView";
import {
  useClientApprovalsQuery,
  useInternalApprovalsQuery,
  useVoteApprovalMutation,
  useCancelApprovalMutation,
  useRemindApprovalMutation,
  type ApprovalRequest,
  type ApproverVote,
} from "@/hooks/use-approvals";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

// ─── Approval state pill ──────────────────────────────────────────────────────
const STATE_CONFIG = {
  PENDING:   { label: "Pending",   bg: "bg-amber-500/10",   text: "text-amber-700 dark:text-amber-300",   border: "border-amber-500/20",  dot: "bg-amber-500",   icon: Clock },
  APPROVED:  { label: "Approved",  bg: "bg-emerald-500/10", text: "text-emerald-700 dark:text-emerald-300", border: "border-emerald-500/20", dot: "bg-emerald-500", icon: CheckCircle2 },
  REJECTED:  { label: "Rejected",  bg: "bg-red-500/10",     text: "text-red-700 dark:text-red-300",        border: "border-red-500/20",    dot: "bg-red-500",     icon: XCircle },
  CANCELLED: { label: "Cancelled", bg: "bg-slate-500/10",   text: "text-slate-600 dark:text-slate-400",   border: "border-slate-400/20",  dot: "bg-slate-400",   icon: AlertCircle },
} as const;

function StatePill({ state }: { state: ApprovalRequest["state"] }) {
  const cfg = STATE_CONFIG[state];
  const Icon = cfg.icon;
  return (
    <span className={cn(
      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
      cfg.bg, cfg.text, cfg.border,
    )}>
      <Icon className="size-3" />
      {cfg.label}
    </span>
  );
}

// ─── Approver row ─────────────────────────────────────────────────────────────
function ApproverRow({ approver }: { approver: ApproverVote }) {
  const stateIcon = {
    APPROVED: <CheckCircle2 className="size-3.5 text-emerald-500" />,
    REJECTED: <XCircle className="size-3.5 text-red-500" />,
    PENDING: <Clock className="size-3.5 text-amber-500" />,
  }[approver.state];

  return (
    <div className="flex items-center gap-2.5 py-1.5">
      <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-[11px] font-bold text-muted-foreground">
        {approver.user.firstName?.[0]}{approver.user.lastName?.[0]}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium leading-none">
          {approver.user.firstName} {approver.user.lastName}
        </p>
        <p className="mt-0.5 text-[11px] text-muted-foreground truncate">{approver.user.email}</p>
      </div>
      <div className="flex items-center gap-1.5">
        {stateIcon}
        {approver.comment && (
          <span className="max-w-[140px] truncate text-[11px] italic text-muted-foreground" title={approver.comment}>
            &ldquo;{approver.comment}&rdquo;
          </span>
        )}
      </div>
    </div>
  );
}

// ─── Vote sheet ───────────────────────────────────────────────────────────────
function VoteSheet({
  request,
  onClose,
}: {
  request: ApprovalRequest;
  onClose: () => void;
}) {
  const vote = useVoteApprovalMutation();
  const [decision, setDecision] = React.useState<"approve" | "reject" | null>(null);
  const [comment, setComment] = React.useState("");

  async function submit() {
    if (!decision) return;
    await vote.mutateAsync({ requestId: request.id, approved: decision === "approve", comment: comment.trim() || undefined });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 backdrop-blur-sm md:items-center p-4" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card shadow-2xl dark:border-white/[0.08] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border/60 bg-muted/40 px-5 py-4 dark:border-white/[0.06]">
          <div className="flex items-center gap-3">
            <div className="flex size-8 items-center justify-center rounded-lg bg-indigo-500/10">
              <Shield className="size-4 text-indigo-500" />
            </div>
            <div>
              <p className="text-sm font-semibold text-foreground">Cast your vote</p>
              <p className="text-xs text-muted-foreground truncate max-w-[240px]">{request.task.title}</p>
            </div>
          </div>
          <button onClick={onClose} className="flex size-7 items-center justify-center rounded-lg hover:bg-muted/60 text-muted-foreground transition-colors">
            <X className="size-4" />
          </button>
        </div>

        {/* Status context */}
        <div className="mx-5 mt-4 flex items-center gap-2 rounded-lg border border-border/40 bg-muted/30 px-3 py-2.5 dark:border-white/[0.06]">
          <div className="size-2 rounded-full shrink-0" style={{ backgroundColor: request.triggerStatus.color }} />
          <span className="text-xs text-muted-foreground">Status trigger:</span>
          <span className="text-xs font-semibold" style={{ color: request.triggerStatus.color }}>{request.triggerStatus.name}</span>
          <span className="ml-auto text-[10px] text-muted-foreground uppercase tracking-wide">Rule: {request.rule.replace("_", " ")}</span>
        </div>

        {/* Decision buttons */}
        <div className="flex gap-3 px-5 pt-4">
          <button
            type="button"
            onClick={() => setDecision("approve")}
            className={cn(
              "flex flex-1 flex-col items-center gap-2 rounded-xl border-2 py-4 transition-all",
              decision === "approve"
                ? "border-emerald-500 bg-emerald-500/10"
                : "border-border/60 hover:border-emerald-400/60 hover:bg-emerald-500/5 dark:border-white/[0.08]",
            )}
          >
            <div className={cn("flex size-9 items-center justify-center rounded-full", decision === "approve" ? "bg-emerald-500 text-white" : "bg-emerald-500/10 text-emerald-600")}>
              <ThumbsUp className="size-4" />
            </div>
            <span className={cn("text-sm font-semibold", decision === "approve" ? "text-emerald-700 dark:text-emerald-300" : "text-foreground")}>Approve</span>
          </button>
          <button
            type="button"
            onClick={() => setDecision("reject")}
            className={cn(
              "flex flex-1 flex-col items-center gap-2 rounded-xl border-2 py-4 transition-all",
              decision === "reject"
                ? "border-red-500 bg-red-500/10"
                : "border-border/60 hover:border-red-400/60 hover:bg-red-500/5 dark:border-white/[0.08]",
            )}
          >
            <div className={cn("flex size-9 items-center justify-center rounded-full", decision === "reject" ? "bg-red-500 text-white" : "bg-red-500/10 text-red-600")}>
              <ThumbsDown className="size-4" />
            </div>
            <span className={cn("text-sm font-semibold", decision === "reject" ? "text-red-700 dark:text-red-300" : "text-foreground")}>Reject</span>
          </button>
        </div>

        {/* Comment */}
        <div className="px-5 pt-3 pb-4 space-y-1">
          <label className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
            <MessageSquare className="size-3" />
            Comment
            {decision === "reject" && <span className="text-red-500 ml-0.5">*</span>}
            {decision === "approve" && <span className="text-muted-foreground/60">(optional)</span>}
          </label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={decision === "reject" ? "Reason for rejection (required)…" : "Add a note for the task owner…"}
            className="w-full resize-none rounded-xl border border-border/60 bg-background px-3 py-2.5 text-sm placeholder:text-muted-foreground/50 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 dark:border-white/[0.08] min-h-[72px]"
          />
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-border/60 px-5 py-3.5 dark:border-white/[0.06]">
          <Button variant="ghost" size="sm" className="h-8 text-xs" onClick={onClose}>Cancel</Button>
          <Button
            size="sm"
            disabled={!decision || (decision === "reject" && !comment.trim()) || vote.isPending}
            onClick={() => void submit()}
            className={cn(
              "h-8 gap-1.5 text-xs",
              decision === "approve" && "bg-emerald-600 hover:bg-emerald-700 text-white",
              decision === "reject" && "bg-red-600 hover:bg-red-700 text-white",
              !decision && "opacity-50",
            )}
          >
            {vote.isPending ? <Loader2 className="size-3.5 animate-spin" /> : decision === "approve" ? <CheckCircle2 className="size-3.5" /> : decision === "reject" ? <XCircle className="size-3.5" /> : null}
            {vote.isPending ? "Submitting…" : decision === "approve" ? "Confirm Approval" : decision === "reject" ? "Confirm Rejection" : "Select decision"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Request card ─────────────────────────────────────────────────────────────
function RequestCard({
  request,
  myUserId,
  canManageRequestActions,
}: {
  request: ApprovalRequest;
  myUserId?: string;
  canManageRequestActions: boolean;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const [voting, setVoting] = React.useState(false);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const [cancelReason, setCancelReason] = React.useState("");
  const remind = useRemindApprovalMutation();
  const cancel = useCancelApprovalMutation();

  const myVote = request.approvers.find((a) => a.userId === myUserId);
  const canVote = !!myVote && myVote.state === "PENDING" && request.state === "PENDING";

  const approved = request.approvers.filter((a) => a.state === "APPROVED").length;
  const pending  = request.approvers.filter((a) => a.state === "PENDING").length;
  const total    = request.approvers.length;
  const pct      = total > 0 ? Math.round((approved / total) * 100) : 0;

  return (
    <>
      <div className={cn(
        "group rounded-xl border bg-card transition-all dark:bg-white/[0.02]",
        request.state === "PENDING"
          ? "border-border/60 dark:border-white/[0.08]"
          : "border-border/40 opacity-80 dark:border-white/[0.05]",
      )}>
        {/* Main row */}
        <div className="flex items-start gap-3.5 p-4">
          {/* Icon */}
          <div className={cn(
            "mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl",
            request.kind === "INTERNAL" ? "bg-indigo-500/10 text-indigo-500" : "bg-purple-500/10 text-purple-500",
          )}>
            <Shield className="size-4" />
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-foreground truncate">{request.task.title}</p>
              <StatePill state={request.state} />
              <Badge variant="outline" className={cn(
                "h-5 px-2 text-[10px] font-medium",
                request.kind === "INTERNAL"
                  ? "border-indigo-500/30 bg-indigo-500/8 text-indigo-700 dark:text-indigo-300"
                  : "border-purple-500/30 bg-purple-500/8 text-purple-700 dark:text-purple-300",
              )}>
                {request.kind === "INTERNAL" ? "Internal" : "Client"}
              </Badge>
            </div>

            {/* Status trigger + meta */}
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1">
                <span className="size-1.5 rounded-full shrink-0" style={{ backgroundColor: request.triggerStatus.color }} />
                <span style={{ color: request.triggerStatus.color }} className="font-medium">{request.triggerStatus.name}</span>
              </span>
              <span className="flex items-center gap-1">
                <Users className="size-3" />
                {total} approver{total !== 1 ? "s" : ""}
              </span>
              <span className="flex items-center gap-1">
                <CalendarDays className="size-3" />
                {new Date(request.createdAt).toLocaleDateString("en-AU", { day: "numeric", month: "short" })}
              </span>
              <span className="uppercase tracking-wide">{request.rule.replace("_", " ")}</span>
            </div>

            {/* Progress bar (only for PENDING) */}
            {request.state === "PENDING" && total > 0 && (
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-indigo-500 transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                  {approved}/{total} voted
                </span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex shrink-0 items-center gap-1.5">
            {canVote && (
              <Button
                size="sm"
                className="h-7 gap-1.5 bg-indigo-600 text-xs hover:bg-indigo-700"
                onClick={() => setVoting(true)}
              >
                Vote <ArrowRight className="size-3" />
              </Button>
            )}
            {request.state === "PENDING" && myVote?.state === "APPROVED" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                <CheckCircle2 className="size-3" /> Approved
              </span>
            )}
            {request.state === "PENDING" && myVote?.state === "REJECTED" && (
              <span className="inline-flex items-center gap-1 rounded-full bg-red-500/10 px-2.5 py-1 text-[11px] font-medium text-red-700 dark:text-red-300">
                <XCircle className="size-3" /> Rejected
              </span>
            )}
            <button
              type="button"
              onClick={() => setExpanded((x) => !x)}
              className="flex size-7 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted/60 transition-colors"
            >
              <ChevronDown className={cn("size-4 transition-transform duration-200", expanded && "rotate-180")} />
            </button>
          </div>
        </div>

        {/* Expanded detail */}
        {expanded && (
          <div className="border-t border-border/60 px-4 pb-4 pt-3.5 dark:border-white/[0.06]">
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
              Approvers
            </p>
            <div className="divide-y divide-border/40 dark:divide-white/[0.05]">
              {request.approvers.map((a) => (
                <ApproverRow key={a.id} approver={a} />
              ))}
            </div>

            {request.state === "PENDING" && canManageRequestActions && (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 gap-1.5 border-border/60 text-xs dark:border-white/[0.08]"
                  disabled={remind.isPending}
                  onClick={() => void remind.mutate(request.id)}
                >
                  {remind.isPending
                    ? <Loader2 className="size-3 animate-spin" />
                    : <BellRing className="size-3 text-amber-500" />}
                  Remind pending
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 gap-1.5 text-xs text-muted-foreground hover:text-destructive"
                  onClick={() => setCancelOpen(true)}
                >
                  <X className="size-3" /> Cancel request
                </Button>
              </div>
            )}

            {/* Cancel inline form */}
            {cancelOpen && (
              <div className="mt-3 flex flex-col gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3">
                <p className="text-xs font-semibold text-red-700 dark:text-red-300">Cancel approval request</p>
                <Input
                  placeholder="Reason (required, min 5 chars)…"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  className="h-8 text-xs"
                />
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => setCancelOpen(false)}>Back</Button>
                  <Button
                    size="sm"
                    className="h-7 gap-1.5 bg-red-600 text-xs hover:bg-red-700"
                    disabled={cancelReason.length < 5 || cancel.isPending}
                    onClick={async () => {
                      await cancel.mutateAsync({ requestId: request.id, reason: cancelReason });
                      setCancelOpen(false);
                    }}
                  >
                    {cancel.isPending && <Loader2 className="size-3 animate-spin" />}
                    Confirm cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {voting && <VoteSheet request={request} onClose={() => setVoting(false)} />}
    </>
  );
}

// ─── KPI card ─────────────────────────────────────────────────────────────────
function KpiCard({ label, value, icon: Icon, color }: { label: string; value: number; icon: React.ElementType; color: string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-card p-4 dark:border-white/[0.08] dark:bg-white/[0.02]">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <div className="flex size-7 items-center justify-center rounded-lg" style={{ background: `${color}18` }}>
          <Icon className="size-3.5" style={{ color }} />
        </div>
      </div>
      <p className="mt-2 text-2xl font-bold tracking-tight text-foreground">{value}</p>
    </div>
  );
}

// ─── Tab bar ──────────────────────────────────────────────────────────────────
type TopTab = "internal" | "client" | "signature";

function TabBar({
  active,
  onChange,
  isClientPortalUser,
}: {
  active: TopTab;
  onChange: (t: TopTab) => void;
  isClientPortalUser: boolean;
}) {
  const allTabs: { id: TopTab; label: string; icon: React.ElementType }[] = [
    { id: "internal", label: "Internal", icon: Shield },
    { id: "client",   label: "Client",   icon: Users },
    { id: "signature", label: "Signature", icon: FileSignature },
  ];
  const tabs = allTabs.filter((tab) => !(isClientPortalUser && tab.id === "internal"));
  return (
    <div className="flex gap-1 rounded-xl border border-border/60 bg-muted/30 p-1 dark:border-white/[0.08]">
      {tabs.map((t) => {
        const Icon = t.icon;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            className={cn(
              "flex flex-1 items-center justify-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all",
              active === t.id
                ? "bg-card shadow-sm text-indigo-600 dark:bg-white/[0.06] dark:text-indigo-400"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            <Icon className="size-3.5" />
            <span>{t.label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ─── Empty state ──────────────────────────────────────────────────────────────
function EmptyState({ tab }: { tab: "internal" | "client" }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-indigo-500/10">
        <Shield className="size-6 text-indigo-500" />
      </div>
      <p className="font-semibold text-foreground">No pending approvals</p>
      <p className="mt-1 max-w-xs text-sm text-muted-foreground">
        {tab === "internal"
          ? "When a task enters a status requiring internal review, requests will appear here."
          : "When a task requires client sign-off, requests will appear here."}
      </p>
    </div>
  );
}

// ─── Main view ────────────────────────────────────────────────────────────────
export function ApprovalsView() {
  const { data: session } = usePortalSession();
  const { isClientPortalUser, userId } = React.useMemo(
    () => derivePortalLabels(session),
    [session],
  );
  const [activeTab, setActiveTab] = React.useState<TopTab>(
    isClientPortalUser ? "client" : "internal",
  );
  const [query, setQuery] = React.useState("");

  React.useEffect(() => {
    if (isClientPortalUser && activeTab === "internal") {
      setActiveTab("client");
    }
  }, [activeTab, isClientPortalUser]);

  const internal = useInternalApprovalsQuery(!isClientPortalUser);
  const client = useClientApprovalsQuery();

  const isSignature = activeTab === "signature";
  const activeQuery = activeTab === "internal" ? internal : activeTab === "client" ? client : null;
  const requests = (activeQuery?.data ?? []) as ApprovalRequest[];

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return requests;
    return requests.filter(
      (r) => r.task.title.toLowerCase().includes(q) || r.triggerStatus.name.toLowerCase().includes(q),
    );
  }, [requests, query]);

  const stats = React.useMemo(() => ({
    pending:  requests.filter((r) => r.state === "PENDING").length,
    approved: requests.filter((r) => r.state === "APPROVED").length,
    rejected: requests.filter((r) => r.state === "REJECTED").length,
  }), [requests]);

  return (
    <div className="mx-auto max-w-[1200px] space-y-5 p-4 md:p-6">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Approvals</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {isSignature ? "Manage electronic signature envelopes" : "Review and vote on workflow approval requests"}
          </p>
        </div>
        {!isSignature && activeQuery && (
          <Button
            size="sm"
            variant="outline"
            className="h-8 gap-1.5 border-border/60 text-xs dark:border-white/[0.08]"
            disabled={activeQuery.isFetching}
            onClick={() => void activeQuery.refetch()}
          >
            <RefreshCw className={cn("size-3.5", activeQuery.isFetching && "animate-spin")} />
            Refresh
          </Button>
        )}
      </div>

      {/* Tab bar */}
      <TabBar
        active={activeTab}
        onChange={setActiveTab}
        isClientPortalUser={isClientPortalUser}
      />

      {/* Signature section */}
      {isSignature && <ESignListView />}

      {/* Approval sections */}
      {!isSignature && (
        <>
          {/* KPI row */}
          {!activeQuery?.isLoading && (
            <div className="grid grid-cols-3 gap-3">
              <KpiCard label="Pending"  value={stats.pending}  icon={Clock}        color="#f59e0b" />
              <KpiCard label="Approved" value={stats.approved} icon={CheckCircle2} color="#10b981" />
              <KpiCard label="Rejected" value={stats.rejected} icon={XCircle}      color="#ef4444" />
            </div>
          )}

          {/* List */}
          <div className="rounded-xl border border-border/60 bg-muted/20 dark:border-white/[0.08] dark:bg-white/[0.01]">
            {/* Search bar */}
            <div className="flex items-center gap-3 border-b border-border/60 px-4 py-3 dark:border-white/[0.06]">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/50" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={`Search ${activeTab} approvals…`}
                  className="h-8 border-border/60 bg-background pl-9 text-sm placeholder:text-muted-foreground/50 dark:border-white/[0.08]"
                />
              </div>
              {query && (
                <button onClick={() => setQuery("")} className="text-xs text-muted-foreground hover:text-foreground">
                  Clear
                </button>
              )}
            </div>

            {/* Content */}
            <div className="p-4">
              {activeQuery?.isLoading ? (
                <div className="flex items-center justify-center py-16 text-muted-foreground">
                  <Loader2 className="mr-2 size-5 animate-spin" />
                  Loading…
                </div>
              ) : filtered.length === 0 ? (
                query ? (
                  <p className="py-12 text-center text-sm text-muted-foreground">No results for &ldquo;{query}&rdquo;</p>
                ) : (
                  <EmptyState tab={activeTab as "internal" | "client"} />
                )
              ) : (
                <div className="space-y-2.5">
                  {filtered.map((r) => (
                    <RequestCard
                      key={r.id}
                      request={r}
                      myUserId={userId}
                      canManageRequestActions={!isClientPortalUser}
                    />
                  ))}
                </div>
              )}
            </div>

            {filtered.length > 0 && (
              <div className="flex items-center justify-between border-t border-border/60 px-4 py-2.5 dark:border-white/[0.06]">
                <p className="text-[11px] text-muted-foreground">
                  {filtered.length} request{filtered.length !== 1 ? "s" : ""}
                  {query && ` matching "${query}"`}
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {stats.pending} pending · {stats.approved} approved · {stats.rejected} rejected
                </p>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
