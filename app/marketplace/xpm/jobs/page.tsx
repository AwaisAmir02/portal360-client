"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  useXpmJobsQuery,
  useXpmStatusQuery,
  useXpmPushEntityMutation,
  type XpmJob,
} from "@/hooks/use-xpm";
import Link from "next/link";
import { XpmDataTable, type XpmColumn } from "@/components/marketplace/XpmDataTable";
import { SyncPushButton } from "@/components/marketplace/SyncPushButton";
import { Input } from "@/components/ui/input";
import { X } from "lucide-react";

export default function MarketplaceXpmJobsPage() {
  const { data: status } = useXpmStatusQuery();
  const connected = Boolean(status?.connected);
  const router = useRouter();
  const searchParams = useSearchParams();

  // Pre-populate search from ?q= URL param (supports drill-down from clients page)
  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState(() => searchParams.get("q") ?? "");
  const [debouncedSearch, setDebouncedSearch] = React.useState(() => searchParams.get("q") ?? "");

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const q = useXpmJobsQuery({ page, pageSize: 50, q: debouncedSearch, enabled: connected });
  const push = useXpmPushEntityMutation("job");

  const COLUMNS: XpmColumn<XpmJob>[] = [
    {
      key: "name",
      header: "Job",
      render: (r) => (
        <Link
          href={`/marketplace/xpm/tasks?job=${encodeURIComponent(r.name)}`}
          className="text-primary hover:underline text-sm font-medium"
          title={`View tasks for ${r.name}`}
        >
          {r.name}
        </Link>
      ),
    },
    {
      key: "clientName",
      header: "Client",
      render: (r) =>
        r.clientName ? (
          <button
            className="text-primary hover:underline text-sm text-left"
            onClick={() => setSearchInput(r.clientName!)}
            title={`Filter jobs for ${r.clientName}`}
          >
            {r.clientName}
          </button>
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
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
        r.startDate ? (
          new Date(r.startDate).toLocaleDateString()
        ) : (
          <span className="text-muted-foreground">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-muted/10 p-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="relative max-w-md w-full">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search jobs or client name…"
            className="max-w-md pr-8"
          />
          {searchInput && (
            <button
              onClick={() => { setSearchInput(""); setDebouncedSearch(""); router.replace("/marketplace/xpm/jobs"); }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear filter"
            >
              <X className="size-3.5" />
            </button>
          )}
        </div>
        <SyncPushButton
          label="Push jobs to XPM"
          entityLabel="Jobs"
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
          Filtering by: <span className="font-medium text-foreground">&ldquo;{debouncedSearch}&rdquo;</span>
          {" — "}
          <button
            className="text-primary hover:underline"
            onClick={() => { setSearchInput(""); setDebouncedSearch(""); router.replace("/marketplace/xpm/jobs"); }}
          >
            Clear
          </button>
        </p>
      )}
      <XpmDataTable
        title="Jobs"
        description="Practice Manager jobs synced from XPM. Click a client name to filter."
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
