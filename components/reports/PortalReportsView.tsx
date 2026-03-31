"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useReportSnapshotQuery } from "@/hooks/use-report-snapshot";
import { FileJson, Loader2, Table } from "lucide-react";
import { cn } from "@/lib/utils";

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
    rows.push([prefix, JSON.stringify(value)]);
    return;
  }
  rows.push([prefix, String(value)]);
}

function snapshotToCsv(snapshot: {
  generatedAt: string;
  client: { name?: string } | null;
  overview: Record<string, unknown>;
}) {
  const rows: string[][] = [["Field", "Value"]];
  rows.push(["generatedAt", snapshot.generatedAt]);
  if (snapshot.client?.name) rows.push(["client.name", snapshot.client.name]);
  flattenForCsv("overview", snapshot.overview, rows);
  return rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(",")).join("\n");
}

export function PortalReportsView() {
  const [range, setRange] = React.useState<"daily" | "weekly" | "monthly" | "all">("monthly");
  const { data, isLoading, error, refetch } = useReportSnapshotQuery(range);

  const downloadJson = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `portal360-report-${data.generatedAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadCsv = () => {
    if (!data) return;
    const csv = snapshotToCsv(data);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `portal360-report-${data.generatedAt.slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const tasks = data?.overview?.tasks as Record<string, unknown> | undefined;
  const leads = data?.overview?.leads as Record<string, unknown> | undefined;
  const comm = data?.overview?.communication as Record<string, unknown> | undefined;

  return (
    <div className="mx-auto max-w-[1100px] space-y-6 p-4 md:p-8">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#6366F1]">Reporting</p>
        <h1 className="mt-1 text-3xl font-black tracking-tight">Workspace reports</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Full snapshot from <code className="rounded bg-muted px-1 text-xs">GET /api/reports/snapshot</code> — same
          metrics as the dashboard (tasks, CRM, files, trends). Export JSON or CSV for auditors or BI tools.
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
        <Button size="sm" className="gap-1 bg-[#6366F1] text-white" onClick={downloadJson} disabled={!data}>
          <FileJson className="size-3.5" /> JSON
        </Button>
        <Button size="sm" variant="secondary" className="gap-1" onClick={downloadCsv} disabled={!data}>
          <Table className="size-3.5" /> CSV
        </Button>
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
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Card className="border-border/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Tasks</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              <p className="text-2xl font-bold tabular-nums text-foreground">
                {tasks?.total != null ? String(tasks.total) : "—"}
              </p>
              <p className="mt-1">Total · Active {tasks?.active != null ? String(tasks.active) : "—"}</p>
            </CardContent>
          </Card>
          <Card className="border-border/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">CRM leads</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              <p className="text-2xl font-bold tabular-nums text-foreground">
                {leads?.total != null ? String(leads.total) : "—"}
              </p>
              <p className="mt-1">{leads ? "Totals in selected range" : "Hidden for client portal users"}</p>
            </CardContent>
          </Card>
          <Card className="border-border/60">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Communication files</CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              <p className="text-2xl font-bold tabular-nums text-foreground">
                {comm?.files != null ? String(comm.files) : "—"}
              </p>
              <p className="mt-1">Folders {comm?.folders != null ? String(comm.folders) : "—"}</p>
            </CardContent>
          </Card>
        </div>
      )}

      {data ? (
        <Card className="border-border/60">
          <CardHeader>
            <CardTitle className="text-sm font-medium">Raw snapshot preview</CardTitle>
            <p className="text-xs text-muted-foreground">
              Generated {new Date(data.generatedAt).toLocaleString()} · {data.client?.name ?? "Client"}
            </p>
          </CardHeader>
          <CardContent>
            <pre className="max-h-[360px] overflow-auto rounded-xl bg-muted/40 p-4 text-[11px] leading-relaxed">
              {JSON.stringify(data.overview, null, 2)}
            </pre>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
