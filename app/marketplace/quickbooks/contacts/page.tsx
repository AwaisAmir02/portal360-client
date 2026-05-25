"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import { useIntegrationsQuery } from "@/hooks/use-integrations-catalog";
import { useQBContactsQuery, useQBConnectionStatusQuery, useQBPushEntityMutation } from "@/hooks/use-quickbooks";
import { SyncPushButton } from "@/components/marketplace/SyncPushButton";
import { TableSkeleton } from "@/components/marketplace/TableSkeleton";
import { useCrmEntities, useCrmMutations } from "@/hooks/crm/use-crm";
import { apiErrorMessage } from "@/lib/api-client";

function formatMoney(amount?: number, currency?: string) {
  if (amount == null || Number.isNaN(amount)) return "—";
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency && currency.length === 3 ? currency : "AUD",
      minimumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${amount} ${currency ?? ""}`.trim();
  }
}

export default function QBContactsPage() {
  const { data: connections = [], isLoading: connLoading } = useIntegrationsQuery();
  const qbConn = connections.find((c) => c.provider === "QUICKBOOKS");
  const connected = Boolean(qbConn);

  const { data: qbStatus } = useQBConnectionStatusQuery(connected);

  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const pageSize = 50;

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const q = useQBContactsQuery({
    page,
    pageSize,
    q: debouncedSearch,
    enabled: !connLoading,
  });
  const push = useQBPushEntityMutation("customer");
  const total = q.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const { data: entitiesData } = useCrmEntities(undefined, { pageSize: 500 });
  const { createEntityFromQuickbooksSyncedContact } = useCrmMutations();

  const entityIdByQBExternalId = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const row of entitiesData?.rows ?? []) {
      const qid = (row as { quickbooksContactId?: string | null }).quickbooksContactId;
      if (qid) m.set(qid, row.id);
    }
    return m;
  }, [entitiesData?.rows]);

  const [localEntityMap, setLocalEntityMap] = React.useState<Map<string, string>>(new Map());
  const [createResult, setCreateResult] = React.useState<{
    message: string;
    isError: boolean;
  } | null>(null);

  const handleCreate = React.useCallback(
    (rowId: string, rowExternalId: string) => {
      createEntityFromQuickbooksSyncedContact.mutate(
        { syncedRecordId: rowId },
        {
          onSuccess: (res) => {
            setLocalEntityMap((prev) => new Map(prev).set(rowExternalId, res.entityId));
            setCreateResult({
              message: res.alreadyLinked
                ? "Entity already exists and is linked"
                : "Entity created successfully",
              isError: false,
            });
          },
          onError: (err) => {
            setCreateResult({ message: apiErrorMessage(err), isError: true });
          },
        },
      );
    },
    [createEntityFromQuickbooksSyncedContact],
  );

  return (
    <div className="space-y-4">
      {createResult ? (
        <p
          className={`rounded-xl border px-4 py-3 text-sm ${
            createResult.isError
              ? "border-destructive/30 bg-destructive/10 text-destructive"
              : "border-emerald-300/50 bg-emerald-50/60 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300"
          }`}
        >
          {createResult.message}
        </p>
      ) : null}

      <div className="rounded-xl border border-border/60 bg-muted/10 p-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex-1 space-y-2">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search customers (name, email)"
            className="max-w-md"
          />
          <p className="text-xs text-muted-foreground">Auto-refresh on focus. Search is server-side.</p>
        </div>
        <SyncPushButton
          label="Push customers to QB"
          entityLabel="Customers"
          onSync={() => push.mutateAsync()}
          isPending={push.isPending}
          isError={push.isError}
          error={push.error}
          disabled={!connected}
          buttonClassName="bg-[#2CA01C] text-white hover:bg-[#248A18]"
          lastSyncAt={qbStatus?.lastSyncAt}
        />
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">QuickBooks customers</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Customers synced from QuickBooks Online into your workspace database. Create a CRM entity from a row
            to link client work in Portal 360.
          </p>
        </div>

        {q.isLoading ? (
          <TableSkeleton columns={6} />
        ) : q.isError ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            Could not load customers. Run a sync from the QuickBooks overview.
          </p>
        ) : (q.data?.items ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 px-4 py-10 text-center text-sm text-muted-foreground">
            {connLoading
              ? "Loading…"
              : connected
                ? debouncedSearch.trim()
                  ? "No customers match this search."
                  : "No customers synced yet. Run a sync from the QuickBooks overview."
                : "Connect QuickBooks first, then run a sync."}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border/60">
            <div className="max-h-[62vh] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 z-10 border-b border-border/60 bg-muted/60 backdrop-blur text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">CRM</th>
                  </tr>
                </thead>
                <tbody>
                  {(q.data?.items ?? []).map((row) => {
                    const linkedEntityId =
                      entityIdByQBExternalId.get(row.externalId) ??
                      localEntityMap.get(row.externalId);
                    const isPending =
                      createEntityFromQuickbooksSyncedContact.isPending &&
                      createEntityFromQuickbooksSyncedContact.variables?.syncedRecordId === row.id;
                    return (
                      <tr key={row.id} className="border-b border-border/40 last:border-0 hover:bg-muted/20">
                        <td className="px-4 py-3 font-medium text-foreground">{row.displayName ?? "—"}</td>
                        <td className="max-w-[12rem] truncate px-4 py-3 text-muted-foreground">{row.email ?? "—"}</td>
                        <td className="px-4 py-3 text-muted-foreground">{row.phone ?? "—"}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{formatMoney(row.balance, row.currency)}</td>
                        <td className="px-4 py-3">
                          <span className={row.active !== false ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}>
                            {row.active !== false ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {linkedEntityId ? (
                            <Link
                              href={`/crm/entities?entity=${encodeURIComponent(linkedEntityId)}`}
                              className="inline-flex h-8 items-center justify-center rounded-md bg-secondary px-3 text-xs font-medium text-secondary-foreground ring-offset-background transition-colors hover:bg-secondary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                            >
                              Open in CRM
                            </Link>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={isPending}
                              onClick={() => handleCreate(row.id, row.externalId)}
                            >
                              {isPending ? (
                                <>
                                  <Loader2 className="mr-1 size-3 animate-spin" />
                                  Creating…
                                </>
                              ) : (
                                "Create entity"
                              )}
                            </Button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {!q.isLoading && !q.isError && total > pageSize ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              Page {page} of {totalPages} · {total} records
            </p>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Previous
              </Button>
              <Button type="button" variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
                Next
              </Button>
            </div>
          </div>
        ) : !q.isLoading && !q.isError && total > 0 ? (
          <p className="text-xs text-muted-foreground">{total} record{total === 1 ? "" : "s"} in your workspace.</p>
        ) : null}
      </div>
    </div>
  );
}
