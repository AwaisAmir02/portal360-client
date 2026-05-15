"use client";

import * as React from "react";
import {
  useXpmTasksQuery,
  useXpmStatusQuery,
  useXpmPushEntityMutation,
  type XpmTask,
} from "@/hooks/use-xpm";
import { XpmDataTable, type XpmColumn } from "@/components/marketplace/XpmDataTable";
import { SyncPushButton } from "@/components/marketplace/SyncPushButton";
import { Input } from "@/components/ui/input";

const COLUMNS: XpmColumn<XpmTask>[] = [
  { key: "name", header: "Task", render: (r) => r.payload?.Name ?? <span className="text-muted-foreground">—</span> },
  {
    key: "description",
    header: "Description",
    render: (r) => r.payload?.Description ?? <span className="text-muted-foreground">—</span>,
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
  const push = useXpmPushEntityMutation("task");

  React.useEffect(() => {
    setPage(1);
  }, [search]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-muted/10 p-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tasks…"
          className="max-w-md"
        />
        <SyncPushButton
          label="Push tasks to XPM"
          entityLabel="Tasks"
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
        title="Tasks"
        description="Practice Manager tasks synced from XPM."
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
