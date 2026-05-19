"use client";

import * as React from "react";
import { XeroSyncedRecordsTable } from "@/components/marketplace/XeroSyncedRecordsTable";
import { XeroItemComposer } from "@/components/marketplace/xero/XeroItemComposer";
import { XeroHubFormModal } from "@/components/marketplace/xero/XeroHubFormModal";
import { XeroConnectionStatusBar } from "@/components/marketplace/xero/XeroConnectionStatusBar";
import {
  useIntegrationsQuery,
  useXeroCachedRecordsQuery,
  useXeroConnectionStatusQuery,
  useXeroRefreshCachedRecordsMutation,
  XERO_STATUS_REFETCH_MS,
} from "@/hooks/use-integrations-catalog";
import { apiErrorMessage } from "@/lib/api-client";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Button } from "@/components/ui/button";
import { Plus, RefreshCw } from "lucide-react";

export default function MarketplaceXeroItemsPage() {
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
  const [itemModalOpen, setItemModalOpen] = React.useState(false);
  const pageSize = 25;

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, sort]);

  const q = useXeroCachedRecordsQuery({
    resourceType: "Items",
    tenantId: primaryTenantId,
    page,
    pageSize,
    enabled: Boolean(xeroConn) && Boolean(primaryTenantId),
    q: debouncedSearch,
    sortBy: "label",
    sortDir: sort === "A_Z" ? "asc" : "desc",
  });

  const refreshCache = useXeroRefreshCachedRecordsMutation();
  const [refreshMsg, setRefreshMsg] = React.useState<string | null>(null);

  const pullItemsFromXero = React.useCallback(async () => {
    if (!primaryTenantId) return;
    setRefreshMsg(null);
    try {
      await refreshCache.mutateAsync({ tenantId: primaryTenantId, resourceType: "Items" });
      await q.refetch();
      setRefreshMsg("Items refreshed from Xero.");
    } catch (e) {
      setRefreshMsg(apiErrorMessage(e));
    }
  }, [primaryTenantId, refreshCache, q]);

  const showingFiltered = debouncedSearch.length > 0;

  return (
    <div className="space-y-4">
      <XeroConnectionStatusBar
        connected={Boolean(xeroConn)}
        status={status.data}
        lastSyncAt={xeroConn?.lastSyncAt}
        isLoading={status.isLoading}
      />

      <div className="rounded-xl border border-border/60 bg-muted/10 p-3">
        <div className="grid gap-2 md:grid-cols-[1fr_220px]">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search items (code, name)"
          />
          <SelectField value={sort} onChange={(e) => setSort(e.target.value as "A_Z" | "Z_A")}>
            <option value="A_Z">Sort: A to Z</option>
            <option value="Z_A">Sort: Z to A</option>
          </SelectField>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">{q.data?.total ?? 0} items synced from Xero</p>
      </div>

      <XeroSyncedRecordsTable
        title="Inventory items"
        description="Products and services from Xero. Use these codes on invoice lines."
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
              ? "No items match this search."
              : "No items yet. Create one or refresh from Xero."
            : "Connect Xero first."
        }
        variant="items"
        toolbar={
          <>
            <Button
              type="button"
              size="sm"
              className="gap-2 bg-[#13B5EA] text-white hover:bg-[#0fa3d4]"
              disabled={!xeroConn}
              onClick={() => setItemModalOpen(true)}
            >
              <Plus className="size-3.5" />
              New item
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={!primaryTenantId || refreshCache.isPending || q.isFetching}
              onClick={() => void pullItemsFromXero()}
              className="gap-2"
            >
              <RefreshCw
                className={
                  refreshCache.isPending || q.isFetching ? "size-3.5 animate-spin" : "size-3.5"
                }
              />
              Refresh
            </Button>
          </>
        }
      />
      {refreshMsg ? <p className="text-xs text-muted-foreground">{refreshMsg}</p> : null}

      <XeroHubFormModal
        open={itemModalOpen}
        onOpenChange={setItemModalOpen}
        title="New inventory item"
        description="Creates a product or service in Xero for use on invoices."
      >
        <XeroItemComposer
          embedded
          enabled={Boolean(xeroConn)}
          onCreated={() => {
            void q.refetch();
            setItemModalOpen(false);
          }}
        />
      </XeroHubFormModal>
    </div>
  );
}
