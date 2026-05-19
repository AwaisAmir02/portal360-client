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
  XERO_STATUS_REFETCH_MS,
} from "@/hooks/use-integrations-catalog";
import { XeroConnectionStatusBar } from "@/components/marketplace/xero/XeroConnectionStatusBar";
import type { SyncedDataItemRow } from "@/hooks/use-integrations-catalog";
import { apiErrorMessage } from "@/lib/api-client";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Button } from "@/components/ui/button";
import { RefreshCw } from "lucide-react";

export default function MarketplaceXeroContactsPage() {
  const router = useRouter();
  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const status = useXeroConnectionStatusQuery(Boolean(xeroConn), {
    refetchIntervalMs: XERO_STATUS_REFETCH_MS,
  });
  const primaryTenantId = status.data?.tenant?.id ?? xeroConn?.externalOrgId ?? null;
  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [sort, setSort] = React.useState<"A_Z" | "Z_A">("A_Z");
  const pageSize = 25;

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, sort]);

  const q = useXeroCachedRecordsQuery({
    resourceType: "Contacts",
    tenantId: primaryTenantId,
    page,
    pageSize,
    enabled: Boolean(xeroConn) && Boolean(primaryTenantId),
    q: debouncedSearch,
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

  const refreshCache = useXeroRefreshCachedRecordsMutation();
  const [refreshMsg, setRefreshMsg] = React.useState<string | null>(null);

  const pullContactsFromXero = React.useCallback(async () => {
    if (!primaryTenantId) return;
    setRefreshMsg(null);
    try {
      await refreshCache.mutateAsync({ tenantId: primaryTenantId, resourceType: "Contacts" });
      await q.refetch();
      setRefreshMsg("Contacts refreshed from Xero.");
    } catch (e) {
      setRefreshMsg(apiErrorMessage(e));
    }
  }, [primaryTenantId, refreshCache, q]);

  const entityErr =
    createEntityFromXeroSyncedContact.isError && createEntityFromXeroSyncedContact.error
      ? apiErrorMessage(createEntityFromXeroSyncedContact.error)
      : null;

  const showingFiltered = debouncedSearch.trim().length > 0;

  return (
    <div className="space-y-4">
      <XeroConnectionStatusBar
        connected={Boolean(xeroConn)}
        status={status.data}
        lastSyncAt={xeroConn?.lastSyncAt}
        isLoading={status.isLoading}
      />
      {entityErr ? (
        <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          Could not create CRM entity: {entityErr}
        </p>
      ) : null}

      <div className="rounded-xl border border-border/60 bg-muted/10 p-3">
        <div className="grid gap-2 md:grid-cols-[1fr_220px]">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search contacts (name, email, phone)"
          />
          <SelectField value={sort} onChange={(e) => setSort(e.target.value as "A_Z" | "Z_A")}>
            <option value="A_Z">Sort: A to Z</option>
            <option value="Z_A">Sort: Z to A</option>
          </SelectField>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{q.data?.total ?? 0} contacts synced from Xero</p>
      </div>

      <XeroSyncedRecordsTable
        title="Xero contacts"
        description="Synced from Xero. Create a CRM entity to link invoices and client work."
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
              ? "No contacts match this search."
              : "No contacts synced yet. Run a full sync from Overview or refresh from Xero."
            : "Connect Xero first."
        }
        variant="contacts"
        toolbar={
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!primaryTenantId || refreshCache.isPending || q.isFetching}
            onClick={() => void pullContactsFromXero()}
            className="gap-2"
          >
            <RefreshCw
              className={
                refreshCache.isPending || q.isFetching ? "size-3.5 animate-spin" : "size-3.5"
              }
            />
            Refresh from Xero
          </Button>
        }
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
      {refreshMsg ? <p className="text-xs text-muted-foreground">{refreshMsg}</p> : null}
    </div>
  );
}
