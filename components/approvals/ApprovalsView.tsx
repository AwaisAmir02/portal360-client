"use client";
import * as React from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  CheckCircle2, XCircle, Clock, RefreshCw,
  Users, Shield, FileSignature, Loader2,
  ChevronDown, ChevronUp, MessageSquare,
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

// ─── Stat card ────────────────────────────────────────────────────────────
function StatCard({
  label, value, color,
}: { label: string; value: number; color: string }) {
  return (
    <div className={cn(
      "rounded-2xl border bg-white dark:bg-slate-900 p-4 shadow-sm",
      "border-b-4", color
    )}>
      <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">
        {label}
      </p>
      <p className="text-2xl font-black text-slate-900 dark:text-white">{value}</p>
    </div>
  );
}

// ─── Rejection modal ──────────────────────────────────────────────────────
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
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="bg-white dark:bg-zinc-900 rounded-2xl p-6 w-full max-w-md shadow-2xl border border-border/40"
      >
        <h3 className="font-bold text-lg mb-1">Reject task</h3>
        <p className="text-sm text-muted-foreground mb-4 truncate">"{taskName}"</p>
        <textarea
          className="w-full rounded-xl border border-border/60 bg-background p-3 text-sm resize-none min-h-[100px] outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500/50"
          placeholder="Reason for rejection (required)..."
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          autoFocus
        />
        <div className="flex gap-2 mt-4">
          <Button variant="outline" className="flex-1" onClick={onCancel} disabled={isPending}>
            Cancel
          </Button>
          <Button
            className="flex-1 bg-red-600 hover:bg-red-700 text-white"
            disabled={!comment.trim() || isPending}
            onClick={() => onConfirm(comment.trim())}
          >
            {isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : "Reject"}
          </Button>
        </div>
      </motion.div>
    </div>
  );
}

// ─── Single task row ──────────────────────────────────────────────────────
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

  const assigneeNames = task.assignees
    ?.map((a) => a.user?.fullName || a.user?.firstName || a.user?.email || "—")
    .join(", ") || "Unassigned";

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="border border-border/40 rounded-2xl bg-white/80 dark:bg-zinc-900/80 overflow-hidden"
    >
      <div className="flex items-start gap-4 p-4">
        {/* Status dot */}
        <div className={cn(
          "mt-1 w-2.5 h-2.5 rounded-full shrink-0",
          approval === null && "bg-amber-400",
          approval === true && "bg-emerald-400",
          approval === false && "bg-red-400",
        )} />

        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">{task.title}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">
                {task.worksheet?.name ?? "—"} · {assigneeNames}
              </p>
            </div>

            {/* Status badge */}
            <Badge
              variant="outline"
              className={cn(
                "text-[10px] font-bold uppercase rounded-full px-2.5 shrink-0",
                approval === null && "border-amber-400/50 bg-amber-50 text-amber-700 dark:bg-amber-900/20 dark:text-amber-300",
                approval === true && "border-emerald-400/50 bg-emerald-50 text-emerald-700 dark:bg-emerald-900/20 dark:text-emerald-300",
                approval === false && "border-red-400/50 bg-red-50 text-red-700 dark:bg-red-900/20 dark:text-red-300",
              )}
            >
              {approval === null ? "Pending" : approval ? "Approved" : "Rejected"}
            </Badge>
          </div>

          {/* Expand/collapse description */}
          {task.description && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="mt-2 flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground"
            >
              {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              {expanded ? "Hide" : "Details"}
            </button>
          )}
          <AnimatePresence>
            {expanded && task.description && (
              <motion.p
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="text-xs text-muted-foreground mt-2 overflow-hidden"
              >
                {task.description}
              </motion.p>
            )}
          </AnimatePresence>
        </div>

        {/* Action buttons — only show for pending */}
        {approval === null && (
          <div className="flex gap-2 shrink-0">
            <Button
              size="sm"
              className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 gap-1.5 text-xs"
              disabled={isMutating}
              onClick={() => onApprove(task.id)}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Approve
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="border-red-400/50 text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 h-8 gap-1.5 text-xs"
              disabled={isMutating}
              onClick={() => onReject(task)}
            >
              <XCircle className="w-3.5 h-3.5" />
              Reject
            </Button>
          </div>
        )}
      </div>
    </motion.div>
  );
}

// ─── Task list panel ──────────────────────────────────────────────────────
function TaskPanel({
  tasks,
  approvalType,
  filter,
  isLoading,
}: {
  tasks: ApprovalTask[];
  approvalType: "client" | "internal";
  filter: FilterType;
  isLoading: boolean;
}) {
  const approveMut = useApproveTaskMutation();
  const [rejectTarget, setRejectTarget] = React.useState<ApprovalTask | null>(null);

  const filtered = React.useMemo(() => {
    if (filter === "all") return tasks;
    const approvalKey = approvalType === "client" ? "clientApproval" : "internalApproval";
    if (filter === "pending") return tasks.filter((t) => t[approvalKey] === null);
    if (filter === "approved") return tasks.filter((t) => t[approvalKey] === true);
    if (filter === "rejected") return tasks.filter((t) => t[approvalKey] === false);
    return tasks;
  }, [tasks, filter, approvalType]);

  const handleApprove = (taskId: string) => {
    approveMut.mutate({ taskId, isApproved: true });
  };

  const handleRejectConfirm = (comment: string) => {
    if (!rejectTarget) return;
    approveMut.mutate(
      { taskId: rejectTarget.id, isApproved: false, rejectionComment: comment },
      { onSuccess: () => setRejectTarget(null) }
    );
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20 gap-2 text-muted-foreground">
        <Loader2 className="w-5 h-5 animate-spin" />
        <span className="text-sm">Loading...</span>
      </div>
    );
  }

  if (filtered.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <CheckCircle2 className="w-12 h-12 text-muted-foreground/30 mb-3" />
        <p className="text-sm font-medium text-muted-foreground">No tasks to show</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-3">
        {filtered.map((task, i) => (
          <motion.div key={task.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }}>
            <ApprovalRow
              task={task}
              approvalType={approvalType}
              onApprove={handleApprove}
              onReject={setRejectTarget}
              isMutating={approveMut.isPending}
            />
          </motion.div>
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

// ─── Main view ────────────────────────────────────────────────────────────
export function ApprovalsView() {
  const [activeTab, setActiveTab] = React.useState<TabId>("client");
  const [filter, setFilter] = React.useState<FilterType>("all");

  const clientQuery = useClientApprovalsQuery();
  const internalQuery = useInternalApprovalsQuery();

  const clientTasks = clientQuery.data ?? [];
  const internalTasks = internalQuery.data ?? [];

  const tasks = activeTab === "client" ? clientTasks : internalTasks;
  const isLoading = activeTab === "client" ? clientQuery.isLoading : internalQuery.isLoading;

  const approvalKey = activeTab === "client" ? "clientApproval" : "internalApproval";
  const pendingCount = tasks.filter((t) => t[approvalKey] === null).length;
  const approvedCount = tasks.filter((t) => t[approvalKey] === true).length;
  const rejectedCount = tasks.filter((t) => t[approvalKey] === false).length;

  const handleRefresh = () => {
    void clientQuery.refetch();
    void internalQuery.refetch();
  };

  const tabs = [
    { id: "client" as TabId, label: "Client Approvals", icon: Users,
      count: clientTasks.filter((t) => t.clientApproval === null).length },
    { id: "internal" as TabId, label: "Internal Approvals", icon: Shield,
      count: internalTasks.filter((t) => t.internalApproval === null).length },
    { id: "signature" as TabId, label: "Signature", icon: FileSignature, count: 0 },
  ];

  const filters: { id: FilterType; label: string }[] = [
    { id: "all", label: "All" },
    { id: "pending", label: "Pending" },
    { id: "approved", label: "Approved" },
    { id: "rejected", label: "Rejected" },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50/30 dark:from-zinc-950 dark:to-zinc-900 p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-white dark:bg-zinc-900 rounded-2xl shadow-lg border border-border/50">
              <CheckCircle2 className="w-7 h-7 text-primary" />
            </div>
            <div>
              <h1 className="text-3xl font-black uppercase italic tracking-tight">Approvals</h1>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-bold">
                Review and manage task approvals
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            className="gap-2 text-[10px] font-black uppercase tracking-wider"
            disabled={clientQuery.isFetching || internalQuery.isFetching}
          >
            <RefreshCw className={cn("w-3.5 h-3.5", (clientQuery.isFetching || internalQuery.isFetching) && "animate-spin")} />
            Refresh
          </Button>
        </div>

        {/* Tabs */}
        <div className="border-b border-border/40">
          <div className="flex gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => { setActiveTab(tab.id); setFilter("all"); }}
                className={cn(
                  "relative flex items-center gap-2 px-5 py-3 text-[10px] font-black uppercase tracking-widest transition-colors rounded-t-xl",
                  activeTab === tab.id
                    ? "text-primary bg-primary/5"
                    : "text-muted-foreground/60 hover:text-foreground hover:bg-accent/40"
                )}
              >
                <tab.icon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{tab.label}</span>
                {tab.count > 0 && (
                  <span className="bg-primary/10 text-primary px-1.5 py-0.5 rounded text-[8px] font-black">
                    {tab.count}
                  </span>
                )}
                {activeTab === tab.id && (
                  <span className="absolute bottom-0 left-4 right-4 h-0.5 bg-primary rounded-full" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Stats — only for client/internal tabs */}
        {activeTab !== "signature" && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatCard label="Total" value={tasks.length} color="border-blue-500" />
            <StatCard label="Pending" value={pendingCount} color="border-amber-500" />
            <StatCard label="Approved" value={approvedCount} color="border-emerald-500" />
            <StatCard label="Rejected" value={rejectedCount} color="border-red-500" />
          </div>
        )}

        {/* Content */}
        <div className="bg-white/80 dark:bg-zinc-900/80 backdrop-blur-xl border border-border/40 rounded-3xl p-6 md:p-8 min-h-[400px]">

          {activeTab === "signature" ? (
            <ESignListView />
          ) : (
            <>
              {/* Filter pills */}
              <div className="flex items-center gap-2 mb-6 flex-wrap">
                <span className="text-[10px] uppercase font-black tracking-widest text-muted-foreground">
                  Filter:
                </span>
                {filters.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className={cn(
                      "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border transition-all",
                      filter === f.id
                        ? "bg-primary text-primary-foreground border-primary"
                        : "border-border/50 text-muted-foreground hover:border-primary/50 hover:text-foreground"
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Task list */}
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <TaskPanel
                    tasks={tasks}
                    approvalType={activeTab}
                    filter={filter}
                    isLoading={isLoading}
                  />
                </motion.div>
              </AnimatePresence>
            </>
          )}
        </div>
      </div>
    </div>
  );
}