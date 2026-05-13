"use client";
import * as React from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  CheckCircle2, XCircle, RefreshCw,
  Users, Shield, FileSignature, Loader2,
  ChevronDown, ChevronUp, Search, ShieldCheck, X,
} from "lucide-react";
import {
  useClientApprovalsQuery,
  useInternalApprovalsQuery,
  useApproveTaskMutation,
  type ApprovalTask,
} from "@/hooks/use-approvals";
import { ESignListView } from "@/components/esign/ESignListView";

type TabId = "client" | "internal" | "signature";
type FilterType = "all" | "pending" | "approved" | "rejected";

// ─── Stat card ────────────────────────────────────────────────────────────────
function StatCard({ label, value, tone }: { label: string; value: number; tone: "neutral" | "warning" | "ok" | "danger" }) {
  const accent = {
    neutral: "text-foreground",
    warning: "text-amber-600 dark:text-amber-400",
    ok: "text-emerald-600 dark:text-emerald-400",
    danger: "text-red-600 dark:text-red-400",
  }[tone];
  return (
    <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      <p className={cn("mt-2 text-2xl font-semibold", accent)}>{value}</p>
    </div>
  );
}

// ─── Rejection modal ──────────────────────────────────────────────────────────
function RejectionModal({
  taskName,
  onConfirm,
  onCancel,
  isPending,
}: {
  taskName: string;
  onConfirm: (comment: string) => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  const [comment, setComment] = React.useState("");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-border/60 bg-card p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground">Reject task</h3>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">{taskName}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="shrink-0 rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X className="size-4" />
          </button>
        </div>
        <textarea
          className="mt-4 w-full rounded-xl border border-border/60 bg-background p-3 text-sm resize-none min-h-[100px] outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500/50"
          placeholder="Reason for rejection (required)…"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          autoFocus
        />
        <div className="mt-4 flex gap-2">
          <Button variant="outline" className="flex-1 rounded-xl" onClick={onCancel} disabled={isPending}>
            Cancel
          </Button>
          <Button
            className="flex-1 rounded-xl bg-red-600 text-white hover:bg-red-700"
            disabled={!comment.trim() || isPending}
            onClick={() => onConfirm(comment.trim())}
          >
            {isPending ? <Loader2 className="size-4 animate-spin" /> : "Reject"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Single task row ──────────────────────────────────────────────────────────
function ApprovalRow({
  task,
  approvalType,
  onApprove,
  onReject,
  isMutating,
}: {
  task: ApprovalTask;
  approvalType: "client" | "internal";
  onApprove: (id: string) => void;
  onReject: (task: ApprovalTask) => void;
  isMutating: boolean;
}) {
  const approval = approvalType === "client" ? task.clientApproval : task.internalApproval;
  const [expanded, setExpanded] = React.useState(false);

  const assigneeNames =
    task.assignees
      ?.map((a) => a.user?.fullName || a.user?.firstName || a.user?.email || "—")
      .join(", ") || "Unassigned";

  return (
    <div className="rounded-2xl border border-border/60 bg-card overflow-hidden transition-shadow hover:shadow-sm">
      <div className="flex items-start gap-4 p-4">
        {/* Status indicator */}
        <div
          className={cn(
            "mt-1 size-2.5 shrink-0 rounded-full",
            approval === null && "bg-amber-400",
            approval === true && "bg-emerald-500",
            approval === false && "bg-red-500",
          )}
        />

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{task.title}</p>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                {task.worksheet?.name ?? "—"} · {assigneeNames}
              </p>
            </div>
            <Badge
              variant="outline"
              className={cn(
                "shrink-0 rounded-full px-2.5 text-[10px] font-bold uppercase tracking-wide",
                approval === null && "border-amber-400/50 bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300",
                approval === true && "border-emerald-500/40 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300",
                approval === false && "border-red-400/50 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300",
              )}
            >
              {approval === null ? "Pending" : approval ? "Approved" : "Rejected"}
            </Badge>
          </div>

          {task.description && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
            >
              {expanded ? <ChevronUp className="size-3" /> : <ChevronDown className="size-3" />}
              {expanded ? "Hide details" : "Show details"}
            </button>
          )}
          {expanded && task.description && (
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{task.description}</p>
          )}
        </div>

        {/* Actions — only for pending */}
        {approval === null && (
          <div className="flex shrink-0 gap-2">
            <Button
              size="sm"
              className="h-8 gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs text-white hover:bg-emerald-700"
              disabled={isMutating}
              onClick={() => onApprove(task.id)}
            >
              <CheckCircle2 className="size-3.5" />
              Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 rounded-lg border-red-400/50 px-3 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20"
              disabled={isMutating}
              onClick={() => onReject(task)}
            >
              <XCircle className="size-3.5" />
              Reject
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Task list panel ──────────────────────────────────────────────────────────
function TaskPanel({
  tasks,
  approvalType,
  filter,
  search,
  isLoading,
}: {
  tasks: ApprovalTask[];
  approvalType: "client" | "internal";
  filter: FilterType;
  search: string;
  isLoading: boolean;
}) {
  const approveMut = useApproveTaskMutation();
  const [rejectTarget, setRejectTarget] = React.useState<ApprovalTask | null>(null);

  const filtered = React.useMemo(() => {
    const approvalKey = approvalType === "client" ? "clientApproval" : "internalApproval";
    let result = tasks;
    if (filter === "pending") result = result.filter((t) => t[approvalKey] === null);
    else if (filter === "approved") result = result.filter((t) => t[approvalKey] === true);
    else if (filter === "rejected") result = result.filter((t) => t[approvalKey] === false);
    const q = search.trim().toLowerCase();
    if (q) result = result.filter((t) => t.title.toLowerCase().includes(q) || (t.worksheet?.name ?? "").toLowerCase().includes(q));
    return result;
  }, [tasks, filter, approvalType, search]);

  const handleApprove = (taskId: string) => {
    approveMut.mutate({ taskId, isApproved: true });
  };
  const handleRejectConfirm = (comment: string) => {
    if (!rejectTarget) return;
    approveMut.mutate(
      { taskId: rejectTarget.id, isApproved: false, rejectionComment: comment },
      { onSuccess: () => setRejectTarget(null) },
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
        <Loader2 className="size-5 animate-spin" />
        <span className="text-sm">Loading…</span>
      </div>
    );
  }

  if (filtered.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <CheckCircle2 className="mb-3 size-10 text-muted-foreground/30" />
        <p className="text-sm font-medium text-muted-foreground">No tasks to show</p>
        <p className="mt-1 text-xs text-muted-foreground">Try adjusting the filter or search.</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {filtered.map((task) => (
          <ApprovalRow
            key={task.id}
            task={task}
            approvalType={approvalType}
            onApprove={handleApprove}
            onReject={setRejectTarget}
            isMutating={approveMut.isPending}
          />
        ))}
      </div>

      {rejectTarget && (
        <RejectionModal
          taskName={rejectTarget.title}
          onConfirm={handleRejectConfirm}
          onCancel={() => setRejectTarget(null)}
          isPending={approveMut.isPending}
        />
      )}
    </>
  );
}

// ─── Main view ────────────────────────────────────────────────────────────────
export function ApprovalsView() {
  const [activeTab, setActiveTab] = React.useState<TabId>("client");
  const [filter, setFilter] = React.useState<FilterType>("all");
  const [search, setSearch] = React.useState("");

  const clientQuery = useClientApprovalsQuery();
  const internalQuery = useInternalApprovalsQuery();

  const clientTasks = clientQuery.data ?? [];
  const internalTasks = internalQuery.data ?? [];

  const tasks = activeTab === "client" ? clientTasks : internalTasks;
  const isLoading = activeTab === "client" ? clientQuery.isLoading : internalQuery.isLoading;
  const isFetching = clientQuery.isFetching || internalQuery.isFetching;

  const approvalKey = activeTab === "client" ? "clientApproval" : "internalApproval";
  const pendingCount = tasks.filter((t) => t[approvalKey] === null).length;
  const approvedCount = tasks.filter((t) => t[approvalKey] === true).length;
  const rejectedCount = tasks.filter((t) => t[approvalKey] === false).length;

  const handleRefresh = () => {
    void clientQuery.refetch();
    void internalQuery.refetch();
  };

  const tabs = [
    {
      id: "client" as TabId,
      label: "Client Approvals",
      icon: Users,
      count: clientTasks.filter((t) => t.clientApproval === null).length,
    },
    {
      id: "internal" as TabId,
      label: "Internal Approvals",
      icon: Shield,
      count: internalTasks.filter((t) => t.internalApproval === null).length,
    },
    { id: "signature" as TabId, label: "Signature", icon: FileSignature, count: 0 },
  ];

  const filters: { id: FilterType; label: string }[] = [
    { id: "all", label: "All" },
    { id: "pending", label: "Pending" },
    { id: "approved", label: "Approved" },
    { id: "rejected", label: "Rejected" },
  ];

  return (
    <div className="flex w-full flex-col">

      {/* ── Top navigation bar — same pattern as CrmHub ───────────────── */}
      <div className="flex h-12 shrink-0 items-center gap-2 border-b border-border/60 bg-background px-3 dark:border-white/[0.08] dark:bg-neutral-950/80">
        {/* Logo mark */}
        <div className="mr-1 flex size-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-white">
          <ShieldCheck className="size-3.5" />
        </div>

        {/* Primary tabs */}
        <nav className="flex gap-0.5 overflow-x-auto">
          {tabs.map(({ id, label, icon: Icon, count }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setActiveTab(id);
                setFilter("all");
                setSearch("");
              }}
              className={cn(
                "flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                activeTab === id
                  ? "bg-indigo-500/10 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground dark:hover:bg-white/[0.05]",
              )}
            >
              <Icon className="size-3.5 shrink-0" />
              <span className="hidden sm:inline">{label}</span>
              {count > 0 && (
                <span className={cn(
                  "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                  activeTab === id
                    ? "bg-indigo-500/15 text-indigo-700 dark:text-indigo-300"
                    : "bg-muted text-muted-foreground",
                )}>
                  {count}
                </span>
              )}
            </button>
          ))}
        </nav>

        <div className="flex-1" />

        {/* Refresh button in top-right */}
        <Button
          variant="outline"
          size="sm"
          className="h-7 gap-1.5 text-xs"
          onClick={handleRefresh}
          disabled={isFetching}
        >
          <RefreshCw className={cn("size-3", isFetching && "animate-spin")} />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      </div>

      {/* ── Body ─────────────────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto px-4 py-5">

        {/* Stats — only for client/internal tabs */}
        {activeTab !== "signature" && (
          <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard label="Total" value={tasks.length} tone="neutral" />
            <StatCard label="Pending" value={pendingCount} tone="warning" />
            <StatCard label="Approved" value={approvedCount} tone="ok" />
            <StatCard label="Rejected" value={rejectedCount} tone="danger" />
          </div>
        )}

        {/* Content panel */}
        <div className="rounded-2xl border border-border/60 bg-muted/10 p-5">
          {activeTab === "signature" ? (
            <ESignListView />
          ) : (
            <>
              {/* Toolbar: search + filter */}
              <div className="mb-5 flex flex-wrap items-center gap-3">
                <div className="relative max-w-xs flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search tasks…"
                    className="h-9 rounded-xl border-border/70 bg-background pl-9 pr-9 text-sm"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  {filters.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilter(f.id)}
                      className={cn(
                        "h-9 rounded-xl border px-3 text-xs font-medium transition-colors",
                        filter === f.id
                          ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300"
                          : "border-border/60 text-muted-foreground hover:border-border hover:text-foreground",
                      )}
                    >
                      {f.label}
                      {f.id === "pending" && pendingCount > 0 && (
                        <span className="ml-1.5 rounded-full bg-amber-100 px-1 text-[10px] font-bold text-amber-700 dark:bg-amber-900/30 dark:text-amber-300">
                          {pendingCount}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Task list */}
              <TaskPanel
                tasks={tasks}
                approvalType={activeTab}
                filter={filter}
                search={search}
                isLoading={isLoading}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}