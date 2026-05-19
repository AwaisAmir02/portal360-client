"use client";

import * as React from "react";
import { XeroSyncedRecordsTable } from "@/components/marketplace/XeroSyncedRecordsTable";
import { XeroConnectionStatusBar } from "@/components/marketplace/xero/XeroConnectionStatusBar";
import { XeroInvoiceComposer } from "@/components/marketplace/xero/XeroInvoiceComposer";
import { XeroInvoiceDetailModal } from "@/components/marketplace/xero/XeroInvoiceDetailModal";
import { XeroHubFormModal } from "@/components/marketplace/xero/XeroHubFormModal";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import {
  useIntegrationsQuery,
  useXeroConnectionStatusQuery,
  useXeroCachedRecordsQuery,
  useXeroRefreshCachedRecordsMutation,
  XERO_STATUS_REFETCH_MS,
} from "@/hooks/use-integrations-catalog";
import type { SyncedDataItemRow } from "@/hooks/use-integrations-catalog";
import { SelectField } from "@/components/ui/select-field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Plus, RefreshCw } from "lucide-react";

function contactOptionsFromRows(items: SyncedDataItemRow[]) {
  return items
    .map((row) => {
      const c = row.detail?.xeroContact;
      const name = c?.name ?? row.summary.label;
      const email = c?.email;
      const label = email ? `${name} (${email})` : name;
      return { id: row.externalId, label: label || "Unnamed contact" };
    })
    .filter((c) => c.id)
    .reduce<Array<{ id: string; label: string }>>((acc, c) => {
      if (acc.some((x) => x.id === c.id)) return acc;
      acc.push(c);
      return acc;
    }, []);
}

export default function MarketplaceXeroBillingPage() {
  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const status = useXeroConnectionStatusQuery(Boolean(xeroConn), {
    refetchIntervalMs: XERO_STATUS_REFETCH_MS,
  });
  const [page, setPage] = React.useState(1);
  const pageSize = 25;
  const [filterXeroContactId, setFilterXeroContactId] = React.useState("");
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [sort, setSort] = React.useState<"A_Z" | "Z_A" | "AMOUNT_DESC" | "AMOUNT_ASC">("A_Z");
  const [selectedInvoice, setSelectedInvoice] = React.useState<SyncedDataItemRow | null>(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = React.useState(false);
  const refreshCache = useXeroRefreshCachedRecordsMutation();

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  React.useEffect(() => {
    setPage(1);
  }, [filterXeroContactId, debouncedSearch, sort]);

  const primaryTenantId = status.data?.tenant?.id ?? xeroConn?.externalOrgId ?? null;

  const invoicesQ = useXeroCachedRecordsQuery({
    resourceType: "Invoices",
    tenantId: primaryTenantId,
    page,
    pageSize,
    enabled: Boolean(xeroConn) && Boolean(primaryTenantId),
    q: debouncedSearch,
    sortBy: sort === "AMOUNT_DESC" || sort === "AMOUNT_ASC" ? "amount" : "label",
    sortDir: sort === "A_Z" || sort === "AMOUNT_ASC" ? "asc" : "desc",
  });

  const contactsQ = useXeroCachedRecordsQuery({
    resourceType: "Contacts",
    tenantId: primaryTenantId,
    page: 1,
    pageSize: 200,
    enabled: Boolean(xeroConn) && Boolean(primaryTenantId) && invoiceModalOpen,
    sortBy: "label",
    sortDir: "asc",
  });

  const itemsQ = useXeroCachedRecordsQuery({
    resourceType: "Items",
    tenantId: primaryTenantId,
    page: 1,
    pageSize: 200,
    enabled: Boolean(xeroConn) && Boolean(primaryTenantId) && invoiceModalOpen,
    sortBy: "label",
    sortDir: "asc",
  });

  const { data: entitiesData } = useCrmEntities(undefined, { pageSize: 500 });
  const xeroLinkedEntities = React.useMemo(() => {
    return (entitiesData?.rows ?? []).filter((e) =>
      Boolean((e as { xeroContactId?: string | null }).xeroContactId),
    );
  }, [entitiesData?.rows]);

  const rawItems = invoicesQ.data?.items ?? [];
  const filteredItems = React.useMemo(() => {
    if (!filterXeroContactId) return rawItems;
    return rawItems.filter(
      (row) => row.detail?.xeroInvoice?.contact?.contactId === filterXeroContactId,
    );
  }, [rawItems, filterXeroContactId]);

  const contactOptions = contactOptionsFromRows(contactsQ.data?.items ?? []);
  const showingFiltered = Boolean(filterXeroContactId) || debouncedSearch.length > 0;

  const refreshInvoices = React.useCallback(() => {
    if (!primaryTenantId) return;
    refreshCache.mutate(
      { tenantId: primaryTenantId, resourceType: "Invoices" },
      { onSuccess: () => void invoicesQ.refetch() },
    );
  }, [primaryTenantId, refreshCache, invoicesQ]);

  return (
    <div className="space-y-4">
      <XeroConnectionStatusBar
        connected={Boolean(xeroConn)}
        status={status.data}
        lastSyncAt={xeroConn?.lastSyncAt}
        isLoading={status.isLoading}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          className="gap-2 bg-[#13B5EA] text-white hover:bg-[#0fa3d4]"
          disabled={!xeroConn}
          onClick={() => setInvoiceModalOpen(true)}
        >
          <Plus className="size-4" />
          New sales invoice
        </Button>
        {xeroConn ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!primaryTenantId || refreshCache.isPending}
            onClick={refreshInvoices}
            className="gap-2"
          >
            <RefreshCw className={refreshCache.isPending ? "size-3.5 animate-spin" : "size-3.5"} />
            Refresh from Xero
          </Button>
        ) : null}
      </div>

      {xeroConn ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-muted/10 px-4 py-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Filter by CRM client (Xero-linked)
            </label>
            <SelectField
              value={filterXeroContactId}
              onChange={(e) => setFilterXeroContactId(e.target.value)}
              className="max-w-md"
            >
              <option value="">All invoices</option>
              {xeroLinkedEntities.map((e) => {
                const xid = (e as { xeroContactId?: string | null }).xeroContactId;
                if (!xid) return null;
                return (
                  <option key={e.id} value={xid}>
                    {e.entityName}
                  </option>
                );
              })}
            </SelectField>
          </div>
        </div>
      ) : null}

      <div className="rounded-xl border border-border/60 bg-muted/10 p-3">
        <div className="grid gap-2 md:grid-cols-[1fr_240px]">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by invoice number, contact, or status"
          />
          <SelectField
            value={sort}
            onChange={(e) =>
              setSort(e.target.value as "A_Z" | "Z_A" | "AMOUNT_DESC" | "AMOUNT_ASC")
            }
          >
            <option value="A_Z">Sort: A to Z</option>
            <option value="Z_A">Sort: Z to A</option>
            <option value="AMOUNT_DESC">Amount: high to low</option>
            <option value="AMOUNT_ASC">Amount: low to high</option>
          </SelectField>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {invoicesQ.data?.total ?? 0} invoices · use Refresh to pull latest from Xero
        </p>
      </div>

      <XeroSyncedRecordsTable
        title="Invoices"
        description="Sales invoices synced from Xero. Open a row to view line items and totals."
        items={filteredItems}
        total={filterXeroContactId ? filteredItems.length : invoicesQ.data?.total ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        isLoading={invoicesQ.isLoading}
        isError={invoicesQ.isError}
        emptyLabel={
          xeroConn
            ? showingFiltered
              ? "No invoices match this filter."
              : "No invoices yet. Create one with New sales invoice or add invoices in Xero."
            : "Connect Xero from the Marketplace first."
        }
        variant="invoices"
        onInvoiceSelect={setSelectedInvoice}
      />

      <XeroHubFormModal
        open={invoiceModalOpen}
        onOpenChange={setInvoiceModalOpen}
        title="New sales invoice (draft)"
        description="Creates a draft ACCREC invoice in your connected Xero organisation."
        wide
      >
        <XeroInvoiceComposer
          embedded
          enabled={Boolean(xeroConn)}
          contactOptions={contactOptions}
          onCreated={() => {
            void invoicesQ.refetch();
            void contactsQ.refetch();
            void itemsQ.refetch();
            setInvoiceModalOpen(false);
          }}
        />
      </XeroHubFormModal>

      {selectedInvoice ? (
        <XeroInvoiceDetailModal invoice={selectedInvoice} onClose={() => setSelectedInvoice(null)} />
      ) : null}
    </div>
  );
}
