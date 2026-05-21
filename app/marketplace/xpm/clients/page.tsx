"use client";

import * as React from "react";
import Link from "next/link";
import {
  useXpmClientsQuery,
  useXpmStatusQuery,
  useXpmPushEntityMutation,
  type XpmClient,
} from "@/hooks/use-xpm";
import { XpmDataTable, type XpmColumn } from "@/components/marketplace/XpmDataTable";
import { SyncPushButton } from "@/components/marketplace/SyncPushButton";
import { Input } from "@/components/ui/input";

const COLUMNS: XpmColumn<XpmClient>[] = [
  {
    key: "name",
    header: "Name",
    render: (r) => {
      const name = (r.payload?.Name as string) ?? "—";
      return name !== "—" ? (
        <Link
          href={`/marketplace/xpm/jobs?q=${encodeURIComponent(name)}`}
          className="text-primary hover:underline text-sm font-medium"
          title={`View jobs for ${name}`}
        >
          {name}
        </Link>
      ) : (
        <span className="text-muted-foreground">—</span>
      );
    },
  },
  {
    key: "email",
    header: "Email",
    render: (r) => {
      const email = r.payload?.Email as string;
      return email ? (
        <a href={`mailto:${email}`} className="text-primary hover:underline text-sm">
          {email}
        </a>
      ) : (
        <span className="text-muted-foreground">—</span>
      );
    },
  },
  {
    key: "phone",
    header: "Phone",
    render: (r) => (r.payload?.Phone as string) || <span className="text-muted-foreground">—</span>,
  },
];

export default function MarketplaceXpmClientsPage() {
  const { data: status } = useXpmStatusQuery();
  const connected = Boolean(status?.connected);

  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  const q = useXpmClientsQuery({ page, pageSize: 50, q: debouncedSearch, enabled: connected });
  const push = useXpmPushEntityMutation("client");

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-muted/10 p-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <Input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search clients…"
          className="max-w-md"
        />
        <SyncPushButton
          label="Push clients to XPM"
          entityLabel="Clients"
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
        title="Clients"
        description="Practice Manager clients synced from XPM. Click a client name to view their jobs."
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
            ? "No clients synced yet. Run a full sync from the XPM overview."
            : "XPM is not connected. Connect from Marketplace first."
        }
      />
    </div>
  );
}
