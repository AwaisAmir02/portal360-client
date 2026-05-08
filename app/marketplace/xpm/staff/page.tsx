"use client";

import * as React from "react";
import { useXpmStaffQuery, useXpmStatusQuery, type XpmStaff } from "@/hooks/use-xpm";
import { XpmDataTable, type XpmColumn } from "@/components/marketplace/XpmDataTable";
import { Input } from "@/components/ui/input";

const COLUMNS: XpmColumn<XpmStaff>[] = [
  { key: "name", header: "Name", render: (r) => r.name },
  {
    key: "email",
    header: "Email",
    render: (r) =>
      r.email ? (
        <a href={`mailto:${r.email}`} className="text-primary hover:underline text-sm">
          {r.email}
        </a>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    key: "role",
    header: "Role",
    render: (r) => r.role ?? <span className="text-muted-foreground">—</span>,
  },
];

export default function MarketplaceXpmStaffPage() {
  const { data: status } = useXpmStatusQuery();
  const connected = Boolean(status?.connected);

  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");

  const q = useXpmStaffQuery({ page, pageSize: 50, q: search, enabled: connected });

  React.useEffect(() => {
    setPage(1);
  }, [search]);

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-muted/10 p-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search staff…"
          className="max-w-md"
        />
      </div>
      <XpmDataTable
        title="Staff"
        description="Practice Manager staff synced from XPM (read-only)."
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
            ? "No staff synced yet. Run a full sync from the XPM overview."
            : "XPM is not connected. Connect from Marketplace first."
        }
      />
    </div>
  );
}
