"use client";

import * as React from "react";
import {
  useXpmTimeQuery,
  useXpmStatusQuery,
  useXpmPushEntityMutation,
  type XpmTimeEntry,
} from "@/hooks/use-xpm";
import { XpmDataTable, type XpmColumn } from "@/components/marketplace/XpmDataTable";
import { SyncPushButton } from "@/components/marketplace/SyncPushButton";
import { Input } from "@/components/ui/input";

const COLUMNS: XpmColumn<XpmTimeEntry>[] = [
  {
    key: "date",
    header: "Date",
    render: (r) =>
      r.date ? (
        new Date(r.date).toLocaleDateString()
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    key: "staffName",
    header: "Staff",
    render: (r) => r.staffName ?? <span className="text-muted-foreground">—</span>,
  },
  {
    key: "jobName",
    header: "Job",
    render: (r) => r.jobName ?? <span className="text-muted-foreground">—</span>,
  },
  {
    key: "hours",
    header: "Hours",
    render: (r) =>
      r.hours != null ? (
        <span>{r.hours.toLocaleString()}h</span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
    className: "text-right",
  },
  {
    key: "notes",
    header: "Notes",
    render: (r) =>
      r.notes ? (
        <span className="text-sm text-muted-foreground truncate max-w-xs block">{r.notes}</span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
];

export default function MarketplaceXpmTimePage() {
  const { data: status } = useXpmStatusQuery();
  const connected = Boolean(status?.connected);

  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");

  const q = useXpmTimeQuery({ page, pageSize: 50, q: search, enabled: connected });
  const push = useXpmPushEntityMutation("timesheet");

  React.useEffect(() => {
    setPage(1);
  }, [search]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-muted/10 p-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search time entries…"
          className="max-w-md"
        />
        <SyncPushButton
          label="Push timesheets to XPM"
          entityLabel="Timesheets"
          onSync={() => push.mutateAsync()}
          isPending={push.isPending}
          isError={push.isError}
          error={push.error}
          disabled={!connected}
          buttonClassName="bg-[#D97706] text-white hover:bg-[#B45309]"
          lastSyncAt={status?.lastSync}
        />
      </div>
      <XpmDataTable
        title="Time (rolling 12 months)"
        description="Practice Manager time entries from the last 12 months synced from XPM."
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
            ? "No time entries synced yet. Run a full sync from the XPM overview."
            : "XPM is not connected. Connect from Marketplace first."
        }
      />
    </div>
  );
}
