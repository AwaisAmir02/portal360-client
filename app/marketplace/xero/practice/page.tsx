"use client";

import * as React from "react";
import { XeroSyncedRecordsTable } from "@/components/marketplace/XeroSyncedRecordsTable";
import { useIntegrationsQuery, useXeroConnectionStatusQuery, useXeroSyncedRecordsQuery } from "@/hooks/use-integrations-catalog";
import { Input } from "@/components/ui/input";

const PM_TABS = [
  { id: "PM_Jobs" as const, label: "Jobs" },
  { id: "PM_Clients" as const, label: "Clients" },
  { id: "PM_Staff" as const, label: "Staff" },
  { id: "PM_Tasks" as const, label: "Tasks" },
  { id: "PM_Time" as const, label: "Time (12 mo.)" },
];

export default function MarketplaceXeroPracticePage() {
  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const status = useXeroConnectionStatusQuery(Boolean(xeroConn), { refetchIntervalMs: 12_000 });
  const [tab, setTab] = React.useState<(typeof PM_TABS)[number]["id"]>("PM_Jobs");
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const pageSize = 50;

  const q = useXeroSyncedRecordsQuery({
    resourceType: tab,
    page,
    pageSize,
    enabled: Boolean(xeroConn),
    refetchIntervalMs: xeroConn ? 12_000 : undefined,
    q: search,
    sortBy: "label",
    sortDir: "asc",
  });

  React.useEffect(() => {
    setPage(1);
  }, [search, tab]);

  const pmReady = status.data?.readiness.practiceManager;

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-muted/10 p-4 text-sm leading-relaxed text-muted-foreground">
        <p className="font-medium text-foreground">Xero Practice Manager (XPM 3.1)</p>
        <p className="mt-2">
          Jobs, clients, staff, tasks, and time entries are pulled from the Practice Manager API after each full sync and
          stored in your workspace. You need{" "}
          <strong className="text-foreground">Practice Manager OAuth scopes</strong> on your Xero app (and usually Xero
          partner approval). Set <code className="rounded bg-muted px-1">XERO_INCLUDE_PM_SCOPES=true</code> (or add scopes
          to <code className="rounded bg-muted px-1">XERO_SCOPES</code>), then reconnect Xero.
        </p>
        <p className="mt-2">
          Status:{" "}
          <span className="text-foreground">
            {status.isLoading
              ? "Checking connection..."
              : pmReady
                ? "Practice Manager sync is connected."
                : "Practice Manager is not connected for this workspace yet."}
          </span>
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {PM_TABS.map((t) => {
          const active = t.id === tab;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={
                active
                  ? "rounded-full border border-[#6366F1]/40 bg-[#6366F1]/10 px-4 py-2 text-sm font-medium text-[#6366F1]"
                  : "rounded-full border border-border/60 bg-background px-4 py-2 text-sm font-medium text-muted-foreground hover:bg-muted"
              }
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div className="rounded-xl border border-border/60 bg-muted/10 p-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search this list…"
          className="max-w-md"
        />
      </div>

      <XeroSyncedRecordsTable
        title={PM_TABS.find((t) => t.id === tab)?.label ?? "Practice Manager"}
        description="Data from synced XPM records (read-only in Portal 360)."
        items={q.data?.items ?? []}
        total={q.data?.total ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        isLoading={q.isLoading}
        isError={q.isError}
        emptyLabel={
          pmReady
            ? "No rows yet for this tab. Run a full sync from the overview, or your XPM org may be empty."
            : "Practice Manager is not ready yet (403 from XPM or missing scopes). Reconnect Xero with PM read scopes."
        }
        variant="contacts"
      />
    </div>
  );
}
