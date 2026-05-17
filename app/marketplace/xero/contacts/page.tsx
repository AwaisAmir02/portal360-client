"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { XeroSyncedRecordsTable } from "@/components/marketplace/XeroSyncedRecordsTable";
import { useCrmEntities, useCrmMutations } from "@/hooks/crm/use-crm";
import {
  useIntegrationsQuery,
  useXeroCachedRecordsQuery,
  useXeroConnectionStatusQuery,
  useXeroRefreshCachedRecordsMutation,
} from "@/hooks/use-integrations-catalog";
import type { SyncedDataItemRow } from "@/hooks/use-integrations-catalog";
import { apiErrorMessage } from "@/lib/api-client";
import { useXeroPushEntityMutation, useXeroStatusQuery } from "@/hooks/use-xero";
import { SyncPushButton } from "@/components/marketplace/SyncPushButton";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

export default function MarketplaceXeroContactsPage() {
  const router = useRouter();
  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const status = useXeroConnectionStatusQuery(Boolean(xeroConn), { refetchIntervalMs: 10_000 });
  const primaryTenantId = status.data?.tenant?.id ?? xeroConn?.externalOrgId ?? null;
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [sort, setSort] = React.useState<"A_Z" | "Z_A">("A_Z");
  const pageSize = 50;

  const q = useXeroCachedRecordsQuery({
    resourceType: "Contacts",
    page,
    pageSize,
    tenantId: primaryTenantId,
    enabled: Boolean(xeroConn) && Boolean(primaryTenantId),
    refetchIntervalMs: xeroConn ? 12_000 : undefined,
    q: search,
    sortBy: "label",
    sortDir: sort === "A_Z" ? "asc" : "desc",
  });

  const { data: entitiesData } = useCrmEntities(undefined, { pageSize: 500 });
  const { createEntityFromXeroSyncedContact } = useCrmMutations();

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
              router.push(`/crm/entities?entity=${encodeURIComponent(res.entityId)}`);
            }
          },
        },
      );
    },
    [createEntityFromXeroSyncedContact, router],
  );

  const pushContacts = useXeroPushEntityMutation("contact");
  const { data: xeroStatus } = useXeroStatusQuery(Boolean(xeroConn));
  const refreshCache = useXeroRefreshCachedRecordsMutation();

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
        <div className="mt-3 flex items-center justify-between flex-wrap gap-2">
          <p className="text-xs text-muted-foreground">
            Auto-refresh every 12s. Search/sort works on the current page.
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!primaryTenantId || refreshCache.isPending}
              onClick={() => {
                if (!primaryTenantId) return;
                refreshCache.mutate(
                  { tenantId: primaryTenantId, resourceType: "Contacts" },
                  { onSuccess: () => void q.refetch() },
                );
              }}
              className="gap-2"
            >
              <RefreshCw className={refreshCache.isPending ? "size-3.5 animate-spin" : "size-3.5"} />
              Refresh from Xero
            </Button>
            <SyncPushButton
              label="Push contacts to Xero"
              entityLabel="Contacts"
              onSync={() => pushContacts.mutateAsync()}
              isPending={pushContacts.isPending}
              isError={pushContacts.isError}
              error={pushContacts.error}
              disabled={!xeroConn}
              buttonClassName="bg-[#13B5EA] text-white hover:bg-[#0E96C4]"
              lastSyncAt={xeroStatus?.lastSyncAt}
            />
          </div>
        </div>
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
