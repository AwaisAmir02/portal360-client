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
    render: (r) => {
      const date = r.payload?.Date as string;
      return date ? (
        new Date(date).toLocaleDateString("en-AU")
      ) : (
        <span className="text-muted-foreground">—</span>
      );
    },
  },
  {
    key: "staffName",
    header: "Staff",
    render: (r) => {
      const staff = r.payload?.Staff as Array<{ Name: string }> | undefined;
      const name = Array.isArray(staff) ? staff[0]?.Name : undefined;
      return name ?? <span className="text-muted-foreground">—</span>;
    },
  },
  {
    key: "jobName",
    header: "Job",
    render: (r) => {
      const job = r.payload?.Job as Array<{ Name: string }> | undefined;
      const name = Array.isArray(job) ? job[0]?.Name : undefined;
      return name ?? <span className="text-muted-foreground">—</span>;
    },
  },
  {
    key: "hours",
    header: "Hours",
    render: (r) => {
      const minutes = r.payload?.Minutes as number | undefined;
      if (minutes == null) return <span className="text-muted-foreground">—</span>;
      const hours = (minutes / 60).toFixed(2);
      return <span>{hours}h</span>;
    },
    className: "text-right",
  },
  {
    key: "notes",
    header: "Notes",
    render: (r) => {
      const note = r.payload?.Note as string | undefined;
      return note ? (
        <span className="text-sm text-muted-foreground truncate max-w-xs block">{note}</span>
      ) : (
        <span className="text-muted-foreground">—</span>
      );
    },
  },
];

export default function MarketplaceXpmTimePage() {
  const { data: status } = useXpmStatusQuery();
  const connected = Boolean(status?.connected);

  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const q = useXpmTimeQuery({ page, pageSize: 50, q: debouncedSearch, enabled: connected });
  const push = useXpmPushEntityMutation("timesheet");

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-muted/10 p-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <Input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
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
          lastSyncAt={status?.lastSyncAt || status?.lastSync}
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
