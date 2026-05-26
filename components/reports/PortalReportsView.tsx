"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useReportSnapshotQuery } from "@/hooks/use-report-snapshot";
import { useCrmLeadsQuery } from "@/hooks/use-crm-leads";
import { useCrmContactsQuery } from "@/hooks/use-crm-contacts";
import { useTasksSummaryQuery } from "@/hooks/use-tasks-summary";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import { ChevronLeft, Loader2, Share2, Table } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

function flattenForCsv(prefix: string, value: unknown, rows: string[][]): void {
  if (value === null || value === undefined) {
    rows.push([prefix, ""]);
    return;
  }
  if (typeof value === "object" && !Array.isArray(value)) {
    for (const [k, v] of Object.entries(value)) {
      const next = prefix ? `${prefix}.${k}` : k;
      flattenForCsv(next, v, rows);
    }
    return;
  }
  if (Array.isArray(value)) {
    if (value.length === 0) {
      rows.push([prefix, "—"]);
      return;
    }
    value.forEach((item, i) => {
      flattenForCsv(`${prefix}[${i}]`, item, rows);
    });
    return;
  }
  rows.push([prefix, String(value)]);
}

function snapshotToCsv(
  snapshot: {
    generatedAt: string;
    client: { name?: string } | null;
    overview: Record<string, unknown>;
  },
  extras: {
    crmEntityRows: Array<{ id: string; name: string; status: string; type: string }>;
    leadCount: number;
    contactCount: number;
    taskCount: number;
  },
) {
  const rows: string[][] = [["Field", "Value"]];
  rows.push(["report.generatedAt", snapshot.generatedAt]);
  if (snapshot.client?.name) rows.push(["workspace.clientName", snapshot.client.name]);
  rows.push(["rollup.crmLeadsTotal", String(extras.leadCount)]);
  rows.push(["rollup.crmContactsTotal", String(extras.contactCount)]);
  rows.push(["rollup.tasksTotal", String(extras.taskCount)]);
  for (const e of extras.crmEntityRows) {
    rows.push([`crm.entity.${e.id}`, `${e.name} · ${e.type} · ${e.status}`]);
  }
  flattenForCsv("overview", snapshot.overview, rows);
  return rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
}

export function PortalReportsView() {
  const router = useRouter();
  const [range, setRange] = React.useState<"daily" | "weekly" | "monthly" | "all">("monthly");
  const [reportTab, setReportTab] = React.useState<"all" | "crm" | "tasks" | "billing" | "files">("all");
  const { data, isLoading, error, refetch } = useReportSnapshotQuery(range);
  const { data: crmLeads = [] } = useCrmLeadsQuery();
  const { data: crmContacts = [] } = useCrmContactsQuery();
  const { data: tasksSummary } = useTasksSummaryQuery();
  const { data: crmEntitiesData } = useCrmEntities();
  const crmEntityRows = React.useMemo(() => {
    const rows = crmEntitiesData?.rows ?? [];
    return rows.map((e) => ({
      id: e.id,
      name: e.entityName,
      status: e.status,
      type: e.entityType,
    }));
  }, [crmEntitiesData?.rows]);

  const downloadCsv = () => {
    if (!data) return;
    const csv = snapshotToCsv(data, {
      crmEntityRows,
      leadCount: crmLeads.length,
      contactCount: crmContacts.length,
      taskCount: tasksSummary?.total ?? 0,
    });
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `portal360-report-${data.generatedAt.slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadPdf = () => {
    if (!data) return;
    const doc = new jsPDF();
    const generatedAt = new Date(data.generatedAt).toLocaleString();
    const clientName = data.client?.name ?? "Portal 360 Client";

    doc.setFillColor(99, 102, 241);
    doc.rect(0, 0, 210, 26, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(16);
    doc.text("Portal 360 Report", 14, 16);
    doc.setFontSize(10);
    doc.text(clientName, 145, 11);
    doc.text(generatedAt, 145, 18);

    doc.setTextColor(20, 24, 35);
    doc.setFontSize(12);
    doc.text("Executive summary", 14, 36);

    const summaryRows: Array<[string, string]> = [];
    const overview = (data.overview ?? {}) as Record<string, unknown>;
    for (const [section, sectionVal] of Object.entries(overview)) {
      if (sectionVal && typeof sectionVal === "object" && !Array.isArray(sectionVal)) {
        const obj = sectionVal as Record<string, unknown>;
        for (const [k, v] of Object.entries(obj)) {
          if (typeof v === "number" || typeof v === "string") {
            summaryRows.push([`${section}.${k}`, String(v)]);
          }
        }
      }
    }

    autoTable(doc, {
      startY: 40,
      head: [["Metric", "Value"]],
      body: summaryRows.slice(0, 60),
      styles: { fontSize: 9, cellPadding: 2.2 },
      headStyles: { fillColor: [99, 102, 241] },
      alternateRowStyles: { fillColor: [247, 248, 252] },
    });

    const y1 = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 110;
    doc.setFontSize(12);
    doc.text("CRM performance", 14, y1 + 10);
    autoTable(doc, {
      startY: y1 + 14,
      head: [["Lead Stage", "Count"]],
      body: Object.entries(bucketBy(crmLeads.map((l) => l.status || "UNKNOWN"))).map(([k, v]) => [k, String(v)]),
      styles: { fontSize: 9, cellPadding: 2.2 },
      headStyles: { fillColor: [34, 197, 94] },
      alternateRowStyles: { fillColor: [247, 248, 252] },
    });

    const y2 = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y1 + 40;
    doc.setFontSize(12);
    doc.text("Task performance", 14, y2 + 10);
    autoTable(doc, {
      startY: y2 + 14,
      head: [["Task Status", "Count"], ["Task Priority", "Count"]],
      body: mergeColumns(
        Object.entries(tasksSummary?.byStatus ?? {}).map(([k, v]) => [k, String(v)]),
        Object.entries(tasksSummary?.byPriority ?? {}).map(([k, v]) => [k, String(v)]),
      ),
      styles: { fontSize: 9, cellPadding: 2.2 },
      headStyles: { fillColor: [249, 115, 22] },
      alternateRowStyles: { fillColor: [247, 248, 252] },
    });

    const y3 = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y2 + 40;
    doc.setFontSize(12);
    doc.text("Contacts health", 14, y3 + 10);
    autoTable(doc, {
      startY: y3 + 14,
      head: [["Metric", "Value"]],
      body: [
        ["Total contacts", String(crmContacts.length)],
        ["Linked to leads", String(crmContacts.filter((c) => c.crmLeadId).length)],
        ["With email", String(crmContacts.filter((c) => c.email?.trim()).length)],
        ["With phone", String(crmContacts.filter((c) => c.phone?.trim()).length)],
      ],
      styles: { fontSize: 9, cellPadding: 2.2 },
      headStyles: { fillColor: [14, 165, 233] },
      alternateRowStyles: { fillColor: [247, 248, 252] },
    });

    const y4 = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? y3 + 40;
    doc.setFontSize(12);
    doc.text("CRM clients (entities)", 14, y4 + 10);
    autoTable(doc, {
      startY: y4 + 14,
      head: [["Client name", "Type", "Status"]],
      body: crmEntityRows.map((e) => [e.name, String(e.type), String(e.status)]),
      styles: { fontSize: 9, cellPadding: 2.2 },
      headStyles: { fillColor: [99, 102, 241] },
      alternateRowStyles: { fillColor: [247, 248, 252] },
    });

    doc.save(`portal360-report-${data.generatedAt.slice(0, 10)}.pdf`);
  };

  const shareReport = async () => {
    if (!data) return;
    const title = `Portal 360 Report - ${data.client?.name ?? "Workspace"}`;
    const text = `Generated ${new Date(data.generatedAt).toLocaleString()} (${range})`;
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({ title, text, url });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${title}\n${text}\n${url}`);
      }
    } catch {
      // ignore user-cancelled share
    }
  };

  const tasks = data?.overview?.tasks as Record<string, unknown> | undefined;
  const leads = data?.overview?.leads as Record<string, unknown> | undefined;
  const comm = data?.overview?.communication as Record<string, unknown> | undefined;
  const billing = data?.overview?.billing as Record<string, unknown> | undefined;
  const leadsByStage = React.useMemo(() => bucketBy(crmLeads.map((l) => l.status || "UNKNOWN")), [crmLeads]);
  const tasksByStatus = React.useMemo(() => tasksSummary?.byStatus ?? {}, [tasksSummary?.byStatus]);
  const tasksByPriority = React.useMemo(() => tasksSummary?.byPriority ?? {}, [tasksSummary?.byPriority]);
  const topLeads = React.useMemo(
    () => [...crmLeads].sort((a, b) => (b.leadScore ?? 0) - (a.leadScore ?? 0)).slice(0, 5),
    [crmLeads],
  );

  const reportCards = [
    { key: "tasks", title: "Tasks", total: tasks?.total, sub: `Active ${tasks?.active ?? "—"}` },
    { key: "crm", title: "CRM leads", total: leads?.total, sub: leads ? "Totals in selected range" : "Hidden for portal users" },
    { key: "files", title: "Communication files", total: comm?.files, sub: `Folders ${comm?.folders ?? "—"}` },
    { key: "billing", title: "Billing", total: billing?.invoices ?? billing?.amount ?? "—", sub: "Revenue / invoices snapshot" },
  ] as const;

  return (
    <div className="space-y-6 p-6 max-w-[1600px] mx-auto min-h-screen bg-background">

      {/* ── Back button ── */}
      <div>
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-border/60 bg-background px-4 py-2 text-sm font-medium text-muted-foreground shadow-sm transition-all duration-200 hover:border-indigo-500/40 hover:bg-indigo-500/5 hover:text-indigo-600 dark:border-white/10 dark:bg-slate-900/50"
        >
          <ChevronLeft className="size-4" />
          Back
        </button>
      </div>

      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border/60 pb-5">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-indigo-500">Reporting</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground">Workspace reports</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            Workspace-wide metrics, CRM clients, leads, contacts, and tasks — export as PDF or CSV for clients or auditors.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            className="h-11 gap-2 rounded-xl border-border/60 px-5 text-sm font-medium transition-all duration-200"
            onClick={() => void refetch()}
            disabled={isLoading}
          >
            {isLoading ? <Loader2 className="size-4 animate-spin" /> : null}
            Refresh
          </Button>
          <Button
            variant="outline"
            className="h-11 gap-2 rounded-xl border-border/60 px-5 text-sm font-medium transition-all duration-200"
            onClick={shareReport}
            disabled={!data}
          >
            <Share2 className="size-4" /> Share
          </Button>
          <Button
            className="h-11 gap-2 rounded-xl bg-indigo-600 px-5 font-medium text-white shadow-sm hover:bg-indigo-700 transition-all duration-200 cursor-pointer"
            onClick={downloadPdf}
            disabled={!data}
          >
            Export PDF
          </Button>
          <Button
            className="h-11 gap-2 rounded-xl bg-indigo-600 px-5 font-medium text-white shadow-sm hover:bg-indigo-700 transition-all duration-200 cursor-pointer"
            onClick={downloadCsv}
            disabled={!data}
          >
            <Table className="size-4" /> Export CSV
          </Button>
        </div>
      </div>

      {/* ── Filter toolbar ── */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border/60 bg-muted/20 p-4 backdrop-blur-sm dark:border-white/10 dark:bg-slate-900/30">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Range</span>
        {(["daily", "weekly", "monthly", "all"] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRange(r)}
            className={cn(
              "h-9 rounded-xl border px-4 text-xs font-semibold uppercase tracking-wide transition-all duration-200",
              range === r
                ? "border-indigo-500/40 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400"
                : "border-border/60 bg-background text-muted-foreground hover:bg-muted/50",
            )}
          >
            {r}
          </button>
        ))}

        <div className="mx-2 h-5 w-px bg-border/60" />

        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">View</span>
        <div className="inline-flex rounded-xl border border-border/60 bg-background/60 p-1 dark:border-white/10">
          {(["all", "crm", "tasks", "billing", "files"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setReportTab(t)}
              className={cn(
                "rounded-lg px-4 py-1.5 text-xs font-semibold uppercase tracking-wide transition-all duration-200",
                reportTab === t
                  ? "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {/* ── Error ── */}
      {error ? (
        <div className="rounded-2xl border border-destructive/30 bg-destructive/5 px-5 py-4" role="alert">
          <p className="text-sm font-medium text-destructive">{(error as Error).message}</p>
        </div>
      ) : null}

      {/* ── KPI cards ── */}
      {isLoading ? (
        <div className="flex min-h-[200px] items-center justify-center rounded-2xl border border-border/60 bg-card dark:border-white/10">
          <Loader2 className="size-10 animate-spin text-indigo-500" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          {reportCards
            .filter((c) => reportTab === "all" || reportTab === c.key)
            .map((card) => (
              <div
                key={card.title}
                className="rounded-2xl border border-border/60 bg-card p-6 shadow-sm transition-all duration-200 hover:shadow-md dark:border-white/10 dark:bg-slate-900/50"
              >
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{card.title}</p>
                <p className="mt-1 text-3xl font-bold tracking-tight text-foreground">
                  {card.total != null ? String(card.total) : "—"}
                </p>
                <p className="mt-1.5 text-xs text-muted-foreground">{card.sub}</p>
              </div>
            ))}
        </div>
      )}

      {/* ── Detail grid ── */}
      <div className="grid gap-4 lg:grid-cols-2">

        {/* CRM clients */}
        <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm dark:border-white/10 dark:bg-slate-900/40">
          <div className="border-b border-border/60 bg-muted/40 px-5 py-3.5 dark:border-white/10">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">CRM clients (entities)</p>
          </div>
          <div className="divide-y divide-border/40 text-sm">
            {crmEntityRows.length === 0 ? (
              <p className="px-5 py-4 text-muted-foreground">No CRM entities yet.</p>
            ) : (
              crmEntityRows.map((e) => (
                <div
                  key={e.id}
                  className="flex h-14 items-center justify-between px-5 transition-colors hover:bg-muted/30 last:border-0"
                >
                  <span className="min-w-0 truncate font-medium text-foreground/90">{e.name}</span>
                  <span className="shrink-0 rounded-lg border border-border/60 bg-muted/40 px-2 py-0.5 text-xs text-muted-foreground">
                    {e.type} · {e.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Lead stage distribution */}
        <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm dark:border-white/10 dark:bg-slate-900/40">
          <div className="border-b border-border/60 bg-muted/40 px-5 py-3.5 dark:border-white/10">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Lead stage distribution</p>
          </div>
          <div className="divide-y divide-border/40 text-sm">
            {Object.entries(leadsByStage).map(([k, v]) => (
              <div key={k} className="flex h-14 items-center justify-between px-5 transition-colors hover:bg-muted/30">
                <span className="text-foreground/90">{k}</span>
                <span className="rounded-lg border border-indigo-500/20 bg-indigo-500/10 px-3 py-0.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">{v}</span>
              </div>
            ))}
            {Object.keys(leadsByStage).length === 0 ? (
              <p className="px-5 py-4 text-muted-foreground">No lead data</p>
            ) : null}
          </div>
        </div>

        {/* Task execution */}
        <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm dark:border-white/10 dark:bg-slate-900/40">
          <div className="border-b border-border/60 bg-muted/40 px-5 py-3.5 dark:border-white/10">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Task execution</p>
          </div>
          <div className="divide-y divide-border/40 text-sm">
            {Object.entries(tasksByStatus).map(([k, v]) => (
              <div key={k} className="flex h-14 items-center justify-between px-5 transition-colors hover:bg-muted/30">
                <span className="text-foreground/90">{k}</span>
                <span className="rounded-lg border border-border/60 bg-muted/40 px-3 py-0.5 text-xs font-semibold text-foreground">{v}</span>
              </div>
            ))}
            {Object.keys(tasksByStatus).length === 0 ? (
              <p className="px-5 py-4 text-muted-foreground">No task data</p>
            ) : null}
          </div>
        </div>

        {/* Top leads by score */}
        <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm dark:border-white/10 dark:bg-slate-900/40">
          <div className="border-b border-border/60 bg-muted/40 px-5 py-3.5 dark:border-white/10">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Top leads by score</p>
          </div>
          <div className="divide-y divide-border/40 text-sm">
            {topLeads.map((lead) => (
              <div key={lead.id} className="flex h-14 items-center justify-between px-5 transition-colors hover:bg-muted/30">
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground/90">{lead.title}</p>
                  <p className="text-xs text-muted-foreground">{lead.companyName || "No company"}</p>
                </div>
                <span className="ml-4 shrink-0 rounded-lg border border-indigo-500/20 bg-indigo-500/10 px-3 py-0.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  {lead.leadScore ?? 0}
                </span>
              </div>
            ))}
            {topLeads.length === 0 ? (
              <p className="px-5 py-4 text-muted-foreground">No lead scoring data</p>
            ) : null}
          </div>
        </div>
      </div>

      {/* ── Workspace metrics deep-dive ── */}
      {data ? (
        <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-sm dark:border-white/10 dark:bg-slate-900/40">
          <div className="flex flex-col gap-0.5 border-b border-border/60 bg-muted/40 px-6 py-4 dark:border-white/10">
            <p className="text-sm font-semibold text-foreground">Workspace metrics</p>
            <p className="text-xs text-muted-foreground">
              Generated {new Date(data.generatedAt).toLocaleString()} · {data.client?.name ?? "Workspace"}
            </p>
          </div>
          <div className="p-6">
            <div className="grid gap-4 md:grid-cols-2">
              {Object.entries(data.overview ?? {}).map(([sectionKey, sectionVal]) => {
                const sectionObj =
                  sectionVal && typeof sectionVal === "object" && !Array.isArray(sectionVal)
                    ? (sectionVal as Record<string, unknown>)
                    : null;
                return (
                  <div key={sectionKey} className="rounded-xl border border-border/60 bg-muted/20 p-4 dark:border-white/10">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      {sectionKey.replace(/_/g, " ")}
                    </p>
                    {sectionObj ? (
                      <div className="mt-3 space-y-2">
                        {Object.entries(sectionObj)
                          .slice(0, 12)
                          .map(([k, v]) => (
                            <div key={k} className="flex items-center justify-between gap-2 border-b border-border/40 pb-2 last:border-0 last:pb-0 text-xs">
                              <span className="text-muted-foreground">{k.replace(/_/g, " ")}</span>
                              <span className="font-semibold text-foreground">
                                {typeof v === "number" || typeof v === "string" ? String(v) : "—"}
                              </span>
                            </div>
                          ))}
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-muted-foreground">No metrics in this section</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function bucketBy(values: string[]) {
  const out: Record<string, number> = {};
  for (const v of values) out[v] = (out[v] ?? 0) + 1;
  return out;
}

function mergeColumns(
  left: string[][],
  right: string[][],
): string[][] {
  const max = Math.max(left.length, right.length);
  const rows: string[][] = [];
  for (let i = 0; i < max; i += 1) {
    rows.push([
      left[i]?.[0] ?? "",
      left[i]?.[1] ?? "",
      right[i]?.[0] ?? "",
      right[i]?.[1] ?? "",
    ]);
  }
  return rows;
}
