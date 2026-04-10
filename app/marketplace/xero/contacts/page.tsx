"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { XeroSyncedRecordsTable } from "@/components/marketplace/XeroSyncedRecordsTable";
import { useCrmV2Entities, useCrmV2Mutations } from "@/hooks/crm-v2/use-crm-v2";
import { useIntegrationsQuery, useXeroSyncedRecordsQuery } from "@/hooks/use-integrations-catalog";
import type { SyncedDataItemRow } from "@/hooks/use-integrations-catalog";
import { apiErrorMessage } from "@/lib/api-client";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";

export default function MarketplaceXeroContactsPage() {
  const router = useRouter();
  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [sort, setSort] = React.useState<"A_Z" | "Z_A">("A_Z");
  const pageSize = 50;

  const q = useXeroSyncedRecordsQuery({
    resourceType: "Contacts",
    page,
    pageSize,
    enabled: Boolean(xeroConn),
    refetchIntervalMs: xeroConn ? 12_000 : undefined,
    q: search,
    sortBy: "label",
    sortDir: sort === "A_Z" ? "asc" : "desc",
  });

  const { data: entitiesData } = useCrmV2Entities(undefined, { pageSize: 500 });
  const { createEntityFromXeroSyncedContact } = useCrmV2Mutations();

  const entityIdByXeroExternalId = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const row of entitiesData?.rows ?? []) {
      const xid = (row as { xeroContactId?: string | null }).xeroContactId;
      if (xid) m.set(xid, row.id);
    }
    return m;
  }, [entitiesData?.rows]);

  const handleCreate = React.useCallback(
    (row: SyncedDataItemRow) => {
      createEntityFromXeroSyncedContact.mutate(
        { syncedRecordId: row.id },
        {
          onSuccess: (res) => {
            if (res.entityId) {
              router.push(`/crm-v2?entity=${encodeURIComponent(res.entityId)}`);
            }
          },
        },
      );
    },
    [createEntityFromXeroSyncedContact, router],
  );

  const entityErr =
    createEntityFromXeroSyncedContact.isError && createEntityFromXeroSyncedContact.error
      ? apiErrorMessage(createEntityFromXeroSyncedContact.error)
      : null;
  React.useEffect(() => {
    setPage(1);
  }, [search, sort]);

  const showingFiltered = search.trim().length > 0;

  return (
    <div className="space-y-4">
      {entityErr ? (
        <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Could not create CRM entity: {entityErr}. If this mentions a database column, run the latest backend migration
          (adds <code className="rounded bg-muted px-1">xeroContactId</code> on CRM entities).
        </p>
      ) : null}
      <div className="rounded-xl border border-border/60 bg-muted/10 p-3">
        <div className="grid gap-2 md:grid-cols-[1fr_220px]">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search contacts (name, email, phone, status)"
          />
          <SelectField value={sort} onChange={(e) => setSort(e.target.value as "A_Z" | "Z_A")}>
            <option value="A_Z">Sort: A to Z</option>
            <option value="Z_A">Sort: Z to A</option>
          </SelectField>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Auto-refresh every 12s. Search/sort works on the current page.
        </p>
      </div>
    <XeroSyncedRecordsTable
      title="Xero contacts"
      description="Synced from Xero and stored in your tenant database. Create a CRM entity from a row to link invoices and client work in Portal 360."
      items={q.data?.items ?? []}
      total={q.data?.total ?? 0}
      page={page}
      pageSize={pageSize}
      onPageChange={setPage}
      isLoading={q.isLoading}
      isError={q.isError}
      emptyLabel={
        xeroConn
          ? showingFiltered
            ? "No contacts match this search on the current page."
            : "No contacts synced yet. Run a sync from the Xero overview."
          : "Connect Xero first, then run a sync."
      }
      variant="contacts"
      crmFromXero={
        xeroConn
          ? {
              onCreateEntity: handleCreate,
              pendingSyncedRecordId:
                createEntityFromXeroSyncedContact.isPending &&
                createEntityFromXeroSyncedContact.variables?.syncedRecordId
                  ? createEntityFromXeroSyncedContact.variables.syncedRecordId
                  : null,
              entityIdByXeroExternalId,
            }
          : undefined
      }
    />
    </div>
  );
}
