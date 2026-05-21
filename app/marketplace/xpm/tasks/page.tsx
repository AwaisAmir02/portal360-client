"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useXpmTasksQuery,
  useXpmStatusQuery,
  useXpmPushEntityMutation,
  type XpmTask,
} from "@/hooks/use-xpm";
import { XpmDataTable, type XpmColumn } from "@/components/marketplace/XpmDataTable";
import { SyncPushButton } from "@/components/marketplace/SyncPushButton";
import { Input } from "@/components/ui/input";
import { X } from "lucide-react";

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
  const router = useRouter();
  const searchParams = useSearchParams();

  // Pre-populate search from ?job= URL param (drill-down from jobs page)
  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState(() => searchParams.get("job") ?? "");
  const [debouncedSearch, setDebouncedSearch] = React.useState(() => searchParams.get("job") ?? "");

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const q = useXpmTasksQuery({ page, pageSize: 50, q: debouncedSearch, enabled: connected });
  const push = useXpmPushEntityMutation("task");

  const clearFilter = () => {
    setSearchInput("");
    setDebouncedSearch("");
    router.replace("/marketplace/xpm/tasks");
  };

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-muted/10 p-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="relative max-w-md w-full">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search tasks or job name…"
            className="max-w-md pr-8"
          />
          {searchInput && (
            <button
              onClick={clearFilter}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear filter"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <SyncPushButton
          label="Push tasks to XPM"
          entityLabel="Tasks"
          onSync={() => push.mutateAsync()}
          isPending={push.isPending}
          isError={push.isError}
          error={push.error}
          disabled={!connected}
          buttonClassName="bg-[#D97706] text-white hover:bg-[#B45309]"
          lastSyncAt={status?.lastSyncAt || status?.lastSync}
        />
      </div>
      {debouncedSearch && (
        <p className="text-xs text-muted-foreground px-1">
          Filtering by job: <span className="font-medium text-foreground">&ldquo;{debouncedSearch}&rdquo;</span>
          {" — "}
          <button className="text-primary hover:underline" onClick={clearFilter}>
            Clear
          </button>
        </p>
      )}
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
