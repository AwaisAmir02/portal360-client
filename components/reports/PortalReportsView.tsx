"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useReportSnapshotQuery } from "@/hooks/use-report-snapshot";
import { useCrmLeadsQuery } from "@/hooks/use-crm-leads";
import { useCrmContactsQuery } from "@/hooks/use-crm-contacts";
import { useTasksListQuery } from "@/hooks/use-tasks-list";
import { useCrmV2Entities } from "@/hooks/crm-v2/use-crm-v2";
import { Loader2, Share2, Table } from "lucide-react";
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
  const [range, setRange] = React.useState<"daily" | "weekly" | "monthly" | "all">("monthly");
  const [reportTab, setReportTab] = React.useState<"all" | "crm" | "tasks" | "billing" | "files">("all");
  const { data, isLoading, error, refetch } = useReportSnapshotQuery(range);
  const { data: crmLeads = [] } = useCrmLeadsQuery();
  const { data: crmContacts = [] } = useCrmContactsQuery();
  const { data: tasksList = [] } = useTasksListQuery();
  const { data: crmEntitiesData } = useCrmV2Entities();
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
      taskCount: tasksList.length,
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
        Object.entries(bucketBy(tasksList.map((t) => t.status || "UNKNOWN"))).map(([k, v]) => [k, String(v)]),
        Object.entries(bucketBy(tasksList.map((t) => t.priority || "UNKNOWN"))).map(([k, v]) => [k, String(v)]),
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
  const tasksByStatus = React.useMemo(() => bucketBy(tasksList.map((t) => t.status || "UNKNOWN")), [tasksList]);
  const tasksByPriority = React.useMemo(() => bucketBy(tasksList.map((t) => t.priority || "UNKNOWN")), [tasksList]);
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
    <div className="mx-auto max-w-[1100px] space-y-6 p-4 md:p-8">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#6366F1]">Reporting</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">Workspace reports</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Workspace-wide metrics (same engine as the dashboard), CRM clients, leads, contacts, and tasks — export as
          PDF or CSV for clients or auditors.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["daily", "weekly", "monthly", "all"] as const).map((r) => (
          <button
            key={r}
            type="button"
            onClick={() => setRange(r)}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition",
              range === r
                ? "border-[#6366F1] bg-[#6366F1]/10 text-[#6366F1]"
                : "border-border/60 text-muted-foreground hover:bg-muted/50",
            )}
          >
            {r}
          </button>
        ))}
        <Button variant="outline" size="sm" className="ml-auto gap-1" onClick={() => void refetch()} disabled={isLoading}>
          {isLoading ? <Loader2 className="size-3.5 animate-spin" /> : null}
          Refresh
        </Button>
        <Button size="sm" variant="outline" className="gap-1" onClick={shareReport} disabled={!data}>
          <Share2 className="size-3.5" /> Share
        </Button>
        <Button size="sm" className="gap-1 bg-[#111827] text-white dark:bg-white dark:text-black" onClick={downloadPdf} disabled={!data}>
          PDF
        </Button>
        <Button size="sm" variant="secondary" className="gap-1" onClick={downloadCsv} disabled={!data}>
          <Table className="size-3.5" /> CSV
        </Button>
      </div>

      <div className="inline-flex rounded-xl border border-border/60 bg-muted/20 p-1">
        {(["all", "crm", "tasks", "billing", "files"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setReportTab(t)}
            className={cn(
              "rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wide",
              reportTab === t ? "bg-[#6366F1]/15 text-[#6366F1]" : "text-muted-foreground",
            )}
          >
            {t}
          </button>
        ))}
      </div>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {(error as Error).message}
        </p>
      ) : null}

      {isLoading ? (
        <div className="flex min-h-[200px] items-center justify-center">
          <Loader2 className="size-10 animate-spin text-[#6366F1]" />
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {reportCards
            .filter((c) => reportTab === "all" || reportTab === c.key)
            .map((card) => (
              <Card className="border-border/60" key={card.title}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">{card.title}</CardTitle>
                </CardHeader>
                <CardContent className="text-sm text-muted-foreground">
                  <p className="text-2xl font-bold tabular-nums text-foreground">
                    {card.total != null ? String(card.total) : "—"}
                  </p>
                  <p className="mt-1">{card.sub}</p>
                </CardContent>
              </Card>
            ))}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">CRM clients (entities)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {crmEntityRows.length === 0 ? (
              <p className="text-muted-foreground">No CRM entities yet.</p>
            ) : (
              crmEntityRows.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between rounded-md bg-muted/30 px-2 py-1"
                >
                  <span className="min-w-0 truncate font-medium">{e.name}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {e.type} · {e.status}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Lead stage distribution</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {Object.entries(leadsByStage).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded-md bg-muted/30 px-2 py-1">
                <span className="text-muted-foreground">{k}</span>
                <span className="font-semibold">{v}</span>
              </div>
            ))}
            {Object.keys(leadsByStage).length === 0 ? <p className="text-muted-foreground">No lead data</p> : null}
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Task execution</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {Object.entries(tasksByStatus).map(([k, v]) => (
              <div key={k} className="flex items-center justify-between rounded-md bg-muted/30 px-2 py-1">
                <span className="text-muted-foreground">{k}</span>
                <span className="font-semibold">{v}</span>
              </div>
            ))}
            {Object.keys(tasksByStatus).length === 0 ? <p className="text-muted-foreground">No task data</p> : null}
          </CardContent>
        </Card>

        <Card className="border-border/60">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Top leads by score</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            {topLeads.map((lead) => (
              <div key={lead.id} className="rounded-md bg-muted/30 px-2 py-1">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{lead.title}</span>
                  <span className="font-semibold">{lead.leadScore ?? 0}</span>
                </div>
                <p className="text-xs text-muted-foreground">{lead.companyName || "No company"}</p>
              </div>
            ))}
            {topLeads.length === 0 ? <p className="text-muted-foreground">No lead scoring data</p> : null}
          </CardContent>
        </Card>
      </div>

      {data ? (
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Workspace metrics</CardTitle>
            <p className="text-xs text-muted-foreground">
              Generated {new Date(data.generatedAt).toLocaleString()} · {data.client?.name ?? "Workspace"}
            </p>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2">
              {Object.entries(data.overview ?? {}).map(([sectionKey, sectionVal]) => {
                const sectionObj =
                  sectionVal && typeof sectionVal === "object" && !Array.isArray(sectionVal)
                    ? (sectionVal as Record<string, unknown>)
                    : null;
                return (
                  <div key={sectionKey} className="rounded-xl border border-border/60 bg-muted/20 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      {sectionKey.replace(/_/g, " ")}
                    </p>
                    {sectionObj ? (
                      <div className="mt-2 space-y-1">
                        {Object.entries(sectionObj)
                          .slice(0, 12)
                          .map(([k, v]) => (
                            <div key={k} className="flex items-center justify-between gap-2 text-xs">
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
          </CardContent>
        </Card>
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
