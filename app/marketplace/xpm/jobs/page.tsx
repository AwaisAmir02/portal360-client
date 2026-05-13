"use client";

import * as React from "react";
import { useXpmJobsQuery, useXpmStatusQuery, type XpmJob } from "@/hooks/use-xpm";
import { XpmDataTable, type XpmColumn } from "@/components/marketplace/XpmDataTable";
import { Input } from "@/components/ui/input";

const COLUMNS: XpmColumn<XpmJob>[] = [
  { key: "name", header: "Job", render: (r) => r.name },
  {
    key: "clientName",
    header: "Client",
    render: (r) => r.clientName ?? <span className="text-muted-foreground">—</span>,
  },
  {
    key: "status",
    header: "Status",
    render: (r) =>
      r.status ? (
        <span className="px-2 py-0.5 rounded-full bg-muted text-xs font-medium">{r.status}</span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    key: "startDate",
    header: "Start Date",
    render: (r) =>
      r.startDate ? new Date(r.startDate).toLocaleDateString() : <span className="text-muted-foreground">—</span>,
  },
];

export default function MarketplaceXpmJobsPage() {
  const { data: status } = useXpmStatusQuery();
  const connected = Boolean(status?.connected);

  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");

  const q = useXpmJobsQuery({ page, pageSize: 50, q: search, enabled: connected });

  React.useEffect(() => {
    setPage(1);
  }, [search]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-muted/10 p-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search jobs…"
          className="max-w-md"
        />
      </div>
      <XpmDataTable
        title="Jobs"
        description="Practice Manager jobs synced from XPM (read-only)."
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
            ? "No jobs synced yet. Run a full sync from the XPM overview."
            : "XPM is not connected. Connect from Marketplace first."
        }
      />
    </div>
  );
}
