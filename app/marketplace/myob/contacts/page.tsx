"use client";

import * as React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import { useIntegrationsQuery } from "@/hooks/use-integrations-catalog";
import {
  useMyobConnectionStatusQuery,
  useMyobContactsQuery,
  useMyobPushEntityMutation,
} from "@/hooks/use-myob";
import { SyncPushButton } from "@/components/marketplace/SyncPushButton";
import { TableSkeleton } from "@/components/marketplace/TableSkeleton";
import { useCrmEntities, useCrmMutations } from "@/hooks/crm/use-crm";
import { apiErrorMessage } from "@/lib/api-client";

export default function MyobContactsPage() {
  const { data: connections = [] } = useIntegrationsQuery();
  const myobConn = connections.find((c) => c.provider === "MYOB");
  const connected = Boolean(myobConn);

  const status = useMyobConnectionStatusQuery(connected);
  const hasCompany = connected && Boolean(status.data?.companyFileId);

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

  const q = useMyobContactsQuery({ page, pageSize, q: debouncedSearch, enabled: hasCompany });
  const push = useMyobPushEntityMutation("contact");
  const total = q.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const { data: entitiesData } = useCrmEntities(undefined, { pageSize: 500 });
  const { createEntityFromMyobSyncedContact } = useCrmMutations();

  const entityIdByMyobExternalId = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const row of entitiesData?.rows ?? []) {
      const mid = (row as { myobContactId?: string | null }).myobContactId;
      if (mid) m.set(mid, row.id);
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
      createEntityFromMyobSyncedContact.mutate(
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
    [createEntityFromMyobSyncedContact],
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
            placeholder="Search contacts (name, email)"
            className="max-w-md"
          />
          <p className="text-xs text-muted-foreground">Auto-refresh on focus. Search is server-side.</p>
        </div>
        <SyncPushButton
          label="Push contacts to MYOB"
          entityLabel="Contacts"
          onSync={() => push.mutateAsync()}
          isPending={push.isPending}
          isError={push.isError}
          error={push.error}
          disabled={!hasCompany}
          buttonClassName="bg-violet-600 text-white hover:bg-violet-700"
          lastSyncAt={status.data?.lastSyncAt}
        />
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">MYOB contacts</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Customers and suppliers synced from your MYOB company file. Create a CRM entity from a row to link
            client work in Portal 360.
          </p>
        </div>

        {!connected ? (
          <div className="rounded-xl border border-dashed border-border/70 px-4 py-10 text-center text-sm text-muted-foreground">
            Connect MYOB from Marketplace first.
          </div>
        ) : !hasCompany ? (
          <div className="rounded-xl border border-dashed border-border/70 px-4 py-10 text-center text-sm text-muted-foreground">
            Select a company file on the Overview tab, then run a sync.
          </div>
        ) : q.isLoading ? (
          <TableSkeleton columns={5} />
        ) : q.isError ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            Could not load contacts. Run a sync from the MYOB overview.
          </p>
        ) : (q.data?.items ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 px-4 py-10 text-center text-sm text-muted-foreground">
            {debouncedSearch.trim()
              ? "No contacts match this search."
              : "No contacts synced yet. Run a sync from the MYOB overview."}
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
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3 text-right">CRM</th>
                  </tr>
                </thead>
                <tbody>
                  {(q.data?.items ?? []).map((row) => {
                    const linkedEntityId =
                      entityIdByMyobExternalId.get(row.externalId) ??
                      localEntityMap.get(row.externalId);
                    const isPending =
                      createEntityFromMyobSyncedContact.isPending &&
                      createEntityFromMyobSyncedContact.variables?.syncedRecordId === row.id;
                    return (
                      <tr key={row.id} className="border-b border-border/40 last:border-0 hover:bg-muted/20">
                        <td className="px-4 py-3 font-medium text-foreground">
                          {row.displayName ?? (`${row.firstName ?? ""} ${row.lastName ?? ""}`.trim() || "—")}
                        </td>
                        <td className="max-w-[12rem] truncate px-4 py-3 text-muted-foreground">{row.email ?? "—"}</td>
                        <td className="px-4 py-3 text-muted-foreground">{row.phone ?? "—"}</td>
                        <td className="px-4 py-3 text-muted-foreground">
                          {row.isCustomer && row.isSupplier
                            ? "Customer & Supplier"
                            : row.isCustomer
                              ? "Customer"
                              : row.isSupplier
                                ? "Supplier"
                                : "Contact"}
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
          <p className="text-xs text-muted-foreground">{total} contact{total === 1 ? "" : "s"} in your workspace.</p>
        ) : null}
      </div>
    </div>
  );
}
