"use client";

import * as React from "react";
import { useXpmTasksQuery, useXpmStatusQuery, type XpmTask } from "@/hooks/use-xpm";
import { XpmDataTable, type XpmColumn } from "@/components/marketplace/XpmDataTable";
import { Input } from "@/components/ui/input";

const COLUMNS: XpmColumn<XpmTask>[] = [
  { key: "name", header: "Task", render: (r) => r.name },
  {
    key: "jobName",
    header: "Job",
    render: (r) => r.jobName ?? <span className="text-muted-foreground">—</span>,
  },
  {
    key: "estimatedHours",
    header: "Est. Hours",
    render: (r) =>
      r.estimatedHours != null ? (
        <span>{r.estimatedHours.toLocaleString()}h</span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
    className: "text-right",
  },
];

export default function MarketplaceXpmTasksPage() {
  const { data: status } = useXpmStatusQuery();
  const connected = Boolean(status?.connected);

  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");

  const q = useXpmTasksQuery({ page, pageSize: 50, q: search, enabled: connected });

  React.useEffect(() => {
    setPage(1);
  }, [search]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-muted/10 p-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tasks…"
          className="max-w-md"
        />
      </div>
      <XpmDataTable
        title="Tasks"
        description="Practice Manager tasks synced from XPM (read-only)."
        columns={COLUMNS}
        rows={q.data?.data ?? []}
        total={q.data?.total ?? 0}
        page={page}
        pageSize={50}
        onPageChange={setPage}
        isLoading={q.isLoading}
        isError={q.isError}
        emptyLabel={
          connected
            ? "No tasks synced yet. Run a full sync from the XPM overview."
            : "XPM is not connected. Connect from Marketplace first."
        }
      />
    </div>
  );
}
