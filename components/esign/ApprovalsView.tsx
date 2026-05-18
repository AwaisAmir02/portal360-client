"use client";
import * as React from "react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useTasksListItemsQuery, type ApiTaskRow } from "@/hooks/use-tasks-list";
import {
  CheckCircle2, CircleDashed, Clock3, FileText,
  Filter, Loader2, RefreshCw, Search, Send,
} from "lucide-react";
import { ESignListView } from "@/components/esign/ESignListView";

type ApprovalStatus = "in_progress" | "sent" | "completed" | "draft";
type ApprovalDoc = {
  id: string; title: string; code: string; progress: number;
  status: ApprovalStatus; signers: string; date: string;
};

function mapTaskToApproval(t: ApiTaskRow): ApprovalDoc {
  let status: ApprovalStatus = "in_progress";
  if (t.status === "COMPLETED") status = "completed";
  else if (t.status === "TODO") status = "draft";
  else if (t.internalApproval === false || t.clientApproval === false) status = "sent";
  return {
    id: t.id, title: t.title, code: t.id.slice(0, 10).toUpperCase(),
    progress: t.status === "COMPLETED" ? 100 : t.status === "REVIEW" ? 75 : t.status === "IN_PROGRESS" ? 45 : 20,
    status, signers: t.assignees?.length ? `${t.assignees.length} assignee(s)` : "Unassigned",
    date: new Date(t.updatedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }),
  };
}

const statusMeta: Record<ApprovalStatus, { label: string; chip: string; Icon: React.ElementType }> = {
  in_progress: { label: "In progress", chip: "bg-amber-500/15 text-amber-700 dark:text-amber-300", Icon: CircleDashed },
  sent: { label: "Awaiting approval", chip: "bg-sky-500/15 text-sky-700 dark:text-sky-300", Icon: Send },
  completed: { label: "Completed", chip: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300", Icon: CheckCircle2 },
  draft: { label: "Draft", chip: "bg-slate-500/15 text-slate-700 dark:text-slate-300", Icon: FileText },
};

export function ApprovalsView() {
  const { data: tasks = [], isLoading, refetch, isFetching } = useTasksListItemsQuery({
    pageSize: 500,
  });
  const [query, setQuery] = React.useState("");
  const [activeTopTab, setActiveTopTab] = React.useState<"client" | "internal" | "signature">("signature");
  const [statusFilter, setStatusFilter] = React.useState<"all" | ApprovalStatus>("all");

  const approvalDocs = React.useMemo(() => tasks.map(mapTaskToApproval), [tasks]);
  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return approvalDocs.filter(d => {
      if (q && !d.title.toLowerCase().includes(q) && !d.code.toLowerCase().includes(q)) return false;
      if (statusFilter !== "all" && d.status !== statusFilter) return false;
      return true;
    });
  }, [approvalDocs, query, statusFilter]);

  const totals = React.useMemo(() => ({
    total: approvalDocs.length,
    completed: approvalDocs.filter(x => x.status === "completed").length,
    awaiting: approvalDocs.filter(x => x.status === "in_progress" || x.status === "sent").length,
    draft: approvalDocs.filter(x => x.status === "draft").length,
  }), [approvalDocs]);

  if (activeTopTab === "signature") {
    return (
      <div className="mx-auto max-w-[1380px] space-y-5 p-4 md:p-6 lg:p-8">
        <section className="rounded-3xl border border-border/60 bg-white/90 p-5 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
          <div className="flex flex-wrap items-start justify-between gap-4 mb-4">
            <div>
              <p className="text-3xl font-black uppercase italic tracking-tight text-foreground dark:text-white">Approvals</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl border border-border/60 bg-muted/25 p-1 dark:border-white/10">
            {[
              { id: "client", label: "Client approvals" },
              { id: "internal", label: "Internal approvals" },
              { id: "signature", label: "Signature" },
            ].map(tab => (
              <button key={tab.id} type="button" onClick={() => setActiveTopTab(tab.id as typeof activeTopTab)}
                className={cn("rounded-lg px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide transition",
                  activeTopTab === tab.id ? "bg-[#6366F1]/15 text-[#6366F1]" : "text-muted-foreground hover:bg-background hover:text-foreground")}>
                {tab.label}
              </button>
            ))}
          </div>
        </section>
        <ESignListView />
      </div>
    );
  }

  if (isLoading) return (
    <div className="flex min-h-[320px] items-center justify-center gap-2 p-8">
      <Loader2 className="size-8 animate-spin text-[#6366F1]" />
      <span className="text-sm text-muted-foreground">Loading approvals…</span>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1380px] space-y-5 p-4 md:p-6 lg:p-8">
      <section className="rounded-3xl border border-border/60 bg-white/90 p-5 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-3xl font-black uppercase italic tracking-tight text-foreground dark:text-white">Approvals</p>
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
              Driven by live tasks from GET /api/tasks
            </p>
          </div>
          <Button variant="outline" size="sm" className="h-8 gap-1.5 rounded-lg text-xs" disabled={isFetching} onClick={() => void refetch()}>
            <RefreshCw className={cn("size-3.5", isFetching && "animate-spin")} /> Refresh
          </Button>
        </div>
        <div className="mt-4 flex flex-wrap gap-1 rounded-xl border border-border/60 bg-muted/25 p-1 dark:border-white/10">
          {[{ id: "client", label: "Client approvals" }, { id: "internal", label: "Internal approvals" }, { id: "signature", label: "Signature" }].map(tab => (
            <button key={tab.id} type="button" onClick={() => setActiveTopTab(tab.id as typeof activeTopTab)}
              className={cn("rounded-lg px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide transition",
                activeTopTab === tab.id ? "bg-[#6366F1]/15 text-[#6366F1]" : "text-muted-foreground hover:bg-background hover:text-foreground")}>
              {tab.label}
            </button>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <KpiCard label="Total items" value={totals.total} tone="from-indigo-500/10 to-indigo-500/5" />
          <KpiCard label="Completed" value={totals.completed} tone="from-emerald-500/10 to-emerald-500/5" />
          <KpiCard label="Awaiting" value={totals.awaiting} tone="from-amber-500/10 to-amber-500/5" />
          <KpiCard label="Drafts" value={totals.draft} tone="from-slate-500/10 to-slate-500/5" />
        </div>
      </section>

      <section className="rounded-3xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/85">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xl font-bold tracking-tight text-foreground dark:text-white">Task-linked approvals</p>
            <p className="text-xs text-muted-foreground">
              {activeTopTab === "client" ? "Client approval tasks" : "Internal approval tasks"}
            </p>
          </div>
        </div>
        <div className="mb-3 flex flex-wrap gap-2">
          <div className="relative min-w-[240px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search by title or ID..."
              className="h-9 rounded-lg border-border/60 bg-background pl-9 text-sm" />
          </div>
          <select className="h-9 rounded-lg border border-border/60 bg-background px-3 text-sm"
            value={statusFilter} onChange={e => setStatusFilter(e.target.value as "all" | ApprovalStatus)}>
            <option value="all">All status</option>
            <option value="in_progress">In progress</option>
            <option value="sent">Awaiting approval</option>
            <option value="completed">Completed</option>
            <option value="draft">Draft</option>
          </select>
        </div>
        <div className="overflow-hidden rounded-2xl border border-border/60 dark:border-white/10">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead>
              <tr className="border-b border-border/60 bg-muted/35 text-[10px] font-bold uppercase tracking-wide text-muted-foreground dark:border-white/10">
                <th className="px-4 py-2">Task</th>
                <th className="px-4 py-2">Status</th>
                <th className="px-4 py-2">Assignees</th>
                <th className="px-4 py-2">Updated</th>
                <th className="px-4 py-2 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((doc, i) => {
                const meta = statusMeta[doc.status];
                return (
                  <motion.tr key={doc.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.02, duration: 0.2 }}
                    className="border-b border-border/40 hover:bg-muted/30 dark:border-white/5">
                    <td className="px-4 py-3">
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#6366F1]/12 text-[#6366F1]">
                          <FileText className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">{doc.title}</p>
                          <p className="text-[11px] text-muted-foreground">{doc.code}</p>
                          <div className="mt-1 h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                            <div className="h-full rounded-full bg-[#6366F1]" style={{ width: `${doc.progress}%` }} />
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge className={cn("gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase", meta.chip)} variant="outline">
                        <meta.Icon className="size-3" />{meta.label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{doc.signers}</td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">{doc.date}</td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="outline" size="sm" className="font-semibold">View</Button>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {filtered.length === 0 && <p className="mt-4 text-center text-sm text-muted-foreground">No tasks to show.</p>}
        <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
          <p>Showing {filtered.length} of {approvalDocs.length} tasks</p>
          <p className="inline-flex items-center gap-1"><Clock3 className="size-3.5" />Data from API</p>
        </div>
      </section>
    </div>
  );
}

function KpiCard({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <div className={cn("rounded-2xl border border-border/60 bg-gradient-to-br p-3 shadow-sm dark:border-white/10", tone)}>
      <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-3xl font-black tracking-tight text-foreground dark:text-white">{value}</p>
    </div>
  );
}