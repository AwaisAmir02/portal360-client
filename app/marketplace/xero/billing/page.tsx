"use client";

import * as React from "react";
import Link from "next/link";
import { XeroSyncedRecordsTable } from "@/components/marketplace/XeroSyncedRecordsTable";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import {
  useCreateXeroInvoiceMutation,
  useIntegrationsQuery,
  useXeroCachedRecordsQuery,
  useXeroConnectionStatusQuery,
  useXeroRefreshCachedRecordsMutation,
} from "@/hooks/use-integrations-catalog";
import type { SyncedDataItemRow } from "@/hooks/use-integrations-catalog";
import { SelectField } from "@/components/ui/select-field";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { apiErrorMessage } from "@/lib/api-client";
import { useXeroPushEntityMutation, useXeroStatusQuery } from "@/hooks/use-xero";
import { SyncPushButton } from "@/components/marketplace/SyncPushButton";
import { RefreshCw, X } from "lucide-react";

export default function MarketplaceXeroBillingPage() {
  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const status = useXeroConnectionStatusQuery(Boolean(xeroConn), { refetchIntervalMs: 10_000 });
  const primaryTenantId = status.data?.tenant?.id ?? xeroConn?.externalOrgId ?? null;
  const [page, setPage] = React.useState(1);
  const pageSize = 50;
  const [filterXeroContactId, setFilterXeroContactId] = React.useState<string>("");
  const [search, setSearch] = React.useState("");
  const [sort, setSort] = React.useState<"A_Z" | "Z_A" | "AMOUNT_DESC" | "AMOUNT_ASC">("A_Z");
  const [createContactId, setCreateContactId] = React.useState("");
  const [createAmount, setCreateAmount] = React.useState("");
  const [createDescription, setCreateDescription] = React.useState("");
  const [createDueDate, setCreateDueDate] = React.useState("");
  const [createReference, setCreateReference] = React.useState("");
  const [selectedInvoice, setSelectedInvoice] = React.useState<SyncedDataItemRow | null>(null);
  const [createSuccess, setCreateSuccess] = React.useState<string | null>(null);
  const createInvoice = useCreateXeroInvoiceMutation();
  const pushInvoices = useXeroPushEntityMutation("invoice");
  const { data: xeroStatus } = useXeroStatusQuery(Boolean(xeroConn));
  const refreshCache = useXeroRefreshCachedRecordsMutation();
  React.useEffect(() => {
    setPage(1);
  }, [filterXeroContactId, search, sort]);

  const q = useXeroCachedRecordsQuery({
    resourceType: "Invoices",
    page,
    pageSize,
    tenantId: primaryTenantId,
    enabled: Boolean(xeroConn) && Boolean(primaryTenantId),
    refetchIntervalMs: xeroConn ? 12_000 : undefined,
    q: search,
    sortBy: sort === "AMOUNT_DESC" || sort === "AMOUNT_ASC" ? "amount" : "label",
    sortDir: sort === "A_Z" || sort === "AMOUNT_ASC" ? "asc" : "desc",
  });
  const contactsQ = useXeroCachedRecordsQuery({
    resourceType: "Contacts",
    page: 1,
    pageSize: 100,
    tenantId: primaryTenantId,
    enabled: Boolean(xeroConn) && Boolean(primaryTenantId),
    sortBy: "label",
    sortDir: "asc",
  });

  const { data: entitiesData } = useCrmEntities(undefined, { pageSize: 500 });
  const xeroLinkedEntities = React.useMemo(() => {
    const rows = entitiesData?.rows ?? [];
    return rows.filter((e) => Boolean((e as { xeroContactId?: string | null }).xeroContactId));
  }, [entitiesData?.rows]);

  const rawItems = q.data?.items ?? [];
  const filteredItems = React.useMemo(() => {
    if (!filterXeroContactId) return rawItems;
    return rawItems.filter(
      (row) => row.detail?.xeroInvoice?.contact?.contactId === filterXeroContactId,
    );
  }, [rawItems, filterXeroContactId]);

  const visibleItems = filteredItems;
  const showingFiltered = Boolean(filterXeroContactId) || search.trim().length > 0;
  const contactOptions = React.useMemo(() => {
    return (contactsQ.data?.items ?? [])
      .map((row) => row.detail?.xeroContact)
      .filter(
        (
          c,
        ): c is {
          name?: string;
          email?: string;
          contactId?: string;
        } => Boolean(c),
      )
      .map((c, idx) => ({
        id: (contactsQ.data?.items?.[idx]?.externalId ?? "").trim(),
        label: c.name || c.email || "Unnamed contact",
      }))
      .filter((c) => Boolean(c.id))
      .reduce<Array<{ id: string; label: string }>>((acc, c) => {
        if (acc.some((x) => x.id === c.id)) return acc;
        acc.push(c);
        return acc;
      }, []);
  }, [contactsQ.data?.items]);

  const onCreateInvoice = async () => {
    if (!createContactId || !createAmount || !createDescription.trim()) return;
    const created = await createInvoice.mutateAsync({
      contactId: createContactId,
      amount: Number(createAmount),
      description: createDescription.trim(),
      dueDate: createDueDate || undefined,
      reference: createReference.trim() || undefined,
    });
    setCreateSuccess(
      `Invoice created in Xero${created.invoiceNumber ? ` (${created.invoiceNumber})` : ""}.`,
    );
    setCreateAmount("");
    setCreateDescription("");
    setCreateDueDate("");
    setCreateReference("");
    setSelectedInvoice(null);
  };

  const lineItems = React.useMemo(() => {
    const payload = selectedInvoice?.payload as Record<string, unknown> | undefined;
    const raw = (payload?.LineItems ?? payload?.lineItems) as unknown;
    if (!Array.isArray(raw)) return [] as Array<{
      description: string;
      qty: number | null;
      unitAmount: number | null;
      lineAmount: number | null;
      taxAmount: number | null;
    }>;
    return raw
      .map((item) => {
        const r = (item ?? {}) as Record<string, unknown>;
        const toNum = (v: unknown) => (typeof v === "number" ? v : null);
        const desc =
          (typeof r.Description === "string" ? r.Description : undefined) ??
          (typeof r.description === "string" ? r.description : undefined) ??
          "—";
        return {
          description: desc,
          qty: toNum(r.Quantity ?? r.quantity),
          unitAmount: toNum(r.UnitAmount ?? r.unitAmount),
          lineAmount: toNum(r.LineAmount ?? r.lineAmount),
          taxAmount: toNum(r.TaxAmount ?? r.taxAmount),
        };
      })
      .filter((x) => x.description !== "—" || x.lineAmount != null);
  }, [selectedInvoice]);

  const handleInvoiceSelect = React.useCallback((row: SyncedDataItemRow) => {
    setSelectedInvoice(row);
  }, []);

  React.useEffect(() => {
    if (!selectedInvoice) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [selectedInvoice]);

  return (
    <div className="space-y-4">
      {xeroConn ? (
        <div className="flex flex-col gap-2 rounded-xl border border-border/60 bg-muted/10 px-4 py-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 flex-1 space-y-1">
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Filter by CRM entity (Xero-linked)
            </label>
            <SelectField
              value={filterXeroContactId}
              onChange={(e) => setFilterXeroContactId(e.target.value)}
              className="max-w-md"
            >
              <option value="">All invoices on this page</option>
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
            <p className="text-xs text-muted-foreground">
              Only CRM entities created from Xero contacts appear here.{" "}
              <Link href="/marketplace/xero/contacts" className="text-primary underline-offset-4 hover:underline">
                Create entities from contacts
              </Link>{" "}
              first, then filter invoices that reference the same Xero contact. Filter applies to the current result page.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!primaryTenantId || refreshCache.isPending}
            onClick={() => {
              if (!primaryTenantId) return;
              refreshCache.mutate(
                { tenantId: primaryTenantId, resourceType: "Invoices" },
                {
                  onSuccess: () => {
                    void q.refetch();
                    void contactsQ.refetch();
                  },
                },
              );
            }}
            className="gap-2"
          >
            <RefreshCw className={refreshCache.isPending ? "size-3.5 animate-spin" : "size-3.5"} />
            Refresh from Xero
          </Button>
        </div>
      ) : null}
      <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
        <p className="mb-2 text-sm font-medium text-foreground">Create invoice in Xero (draft)</p>
        <div className="grid gap-2 md:grid-cols-2">
          <SelectField value={createContactId} onChange={(e) => setCreateContactId(e.target.value)}>
            <option value="">Select Xero contact</option>
            {contactOptions.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </SelectField>
          <Input
            type="number"
            min="0"
            step="0.01"
            value={createAmount}
            onChange={(e) => setCreateAmount(e.target.value)}
            placeholder="Amount"
          />
          <Input
            value={createDescription}
            onChange={(e) => setCreateDescription(e.target.value)}
            placeholder="Description"
          />
          <Input
            type="date"
            value={createDueDate}
            onChange={(e) => setCreateDueDate(e.target.value)}
          />
          <Input
            value={createReference}
            onChange={(e) => setCreateReference(e.target.value)}
            placeholder="Reference (optional)"
          />
          <div className="flex items-center justify-end">
            <Button
              type="button"
              disabled={createInvoice.isPending || !createContactId || !createAmount || !createDescription.trim()}
              onClick={() => void onCreateInvoice()}
            >
              {createInvoice.isPending ? "Creating..." : "Create in Xero"}
            </Button>
          </div>
        </div>
        {createInvoice.isError ? (
          <p className="mt-2 text-xs text-destructive">{apiErrorMessage(createInvoice.error)}</p>
        ) : null}
        {createSuccess ? <p className="mt-2 text-xs text-emerald-700">{createSuccess}</p> : null}
      </div>
      <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
        <div className="grid gap-2 md:grid-cols-[1fr_240px]">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search invoices (number, contact, status)"
          />
          <SelectField
            value={sort}
            onChange={(e) =>
              setSort(e.target.value as "A_Z" | "Z_A" | "AMOUNT_DESC" | "AMOUNT_ASC")
            }
          >
            <option value="A_Z">Sort: A to Z</option>
            <option value="Z_A">Sort: Z to A</option>
            <option value="AMOUNT_DESC">Sort: Amount high to low</option>
            <option value="AMOUNT_ASC">Sort: Amount low to high</option>
          </SelectField>
        </div>
        <div className="mt-3 flex items-center justify-between flex-wrap gap-2">
          <p className="text-xs text-muted-foreground">
            Auto-refresh every 12s. Entity filter is local to current page; search/sort is server-side.
          </p>
          <SyncPushButton
            label="Push invoices to Xero"
            entityLabel="Invoices"
            onSync={() => pushInvoices.mutateAsync()}
            isPending={pushInvoices.isPending}
            isError={pushInvoices.isError}
            error={pushInvoices.error}
            disabled={!xeroConn}
            buttonClassName="bg-[#13B5EA] text-white hover:bg-[#0E96C4]"
            lastSyncAt={xeroStatus?.lastSyncAt}
          />
        </div>
      </div>

      <XeroSyncedRecordsTable
        title="Xero invoices"
        description="Invoice totals and status from your last sync. Creating or editing invoices still happens in Xero; Portal 360 shows the synced copy."
        items={visibleItems}
        total={filterXeroContactId ? visibleItems.length : q.data?.total ?? 0}
        page={page}
        pageSize={pageSize}
        onPageChange={setPage}
        isLoading={q.isLoading}
        isError={q.isError}
        emptyLabel={
          xeroConn
            ? showingFiltered
              ? "No invoices match this filter/search on the current page."
              : "No invoices synced yet. Run a full sync from the Xero overview."
            : "Connect Xero first, then run a sync."
        }
        variant="invoices"
        onInvoiceSelect={handleInvoiceSelect}
      />
      {selectedInvoice ? (
        <div className="fixed inset-0 z-[300] flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 bg-black/55 backdrop-blur-sm"
            aria-label="Close"
            onClick={() => setSelectedInvoice(null)}
          />
          <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-border/60 bg-card p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-lg font-semibold text-foreground">Invoice detail</p>
                <p className="text-sm text-muted-foreground">{selectedInvoice.summary.label}</p>
              </div>
              <button
                type="button"
                className="rounded-lg p-1 text-muted-foreground transition hover:bg-muted hover:text-foreground"
                onClick={() => setSelectedInvoice(null)}
                aria-label="Close"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Status</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{selectedInvoice.summary.status ?? "—"}</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Amount</p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {(selectedInvoice.summary.amount ?? 0).toLocaleString()} {selectedInvoice.summary.currency ?? ""}
                </p>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">External ID</p>
                <p className="mt-1 break-all text-sm font-semibold text-foreground">{selectedInvoice.externalId}</p>
              </div>
            </div>
            <div className="mt-3 grid gap-3 text-sm text-muted-foreground md:grid-cols-2">
              <p><span className="font-medium text-foreground">Detail:</span> {selectedInvoice.summary.sublabel ?? "—"}</p>
              <p><span className="font-medium text-foreground">Contact:</span> {selectedInvoice.detail?.xeroInvoice?.contact?.name ?? "—"}</p>
              <p><span className="font-medium text-foreground">Email:</span> {selectedInvoice.detail?.xeroInvoice?.contact?.email ?? "—"}</p>
              <p><span className="font-medium text-foreground">Contact ID:</span> {selectedInvoice.detail?.xeroInvoice?.contact?.contactId ?? "—"}</p>
              <p><span className="font-medium text-foreground">Invoice Date:</span> {selectedInvoice.detail?.xeroInvoice?.date ?? "—"}</p>
              <p><span className="font-medium text-foreground">Due Date:</span> {selectedInvoice.detail?.xeroInvoice?.dueDate ?? "—"}</p>
              <p><span className="font-medium text-foreground">Reference:</span> {selectedInvoice.detail?.xeroInvoice?.reference ?? "—"}</p>
              <p><span className="font-medium text-foreground">Type:</span> {selectedInvoice.detail?.xeroInvoice?.type ?? "—"}</p>
            </div>
            <div className="mt-4 rounded-xl border border-border/60">
              <div className="border-b border-border/60 bg-muted/30 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Line items
              </div>
              {lineItems.length === 0 ? (
                <p className="px-3 py-3 text-sm text-muted-foreground">
                  Line item description not available in current synced payload.
                </p>
              ) : (
                <div className="overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left">Description</th>
                        <th className="px-3 py-2 text-right">Qty</th>
                        <th className="px-3 py-2 text-right">Unit</th>
                        <th className="px-3 py-2 text-right">Tax</th>
                        <th className="px-3 py-2 text-right">Line total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lineItems.map((li, idx) => (
                        <tr key={`${li.description}-${idx}`} className="border-t border-border/40">
                          <td className="px-3 py-2">{li.description}</td>
                          <td className="px-3 py-2 text-right">{li.qty ?? "—"}</td>
                          <td className="px-3 py-2 text-right">{li.unitAmount ?? "—"}</td>
                          <td className="px-3 py-2 text-right">{li.taxAmount ?? "—"}</td>
                          <td className="px-3 py-2 text-right">{li.lineAmount ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-3">
              <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Sub total</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{selectedInvoice.detail?.xeroInvoice?.subTotal ?? "—"}</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Tax total</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{selectedInvoice.detail?.xeroInvoice?.totalTax ?? "—"}</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Amount due</p>
                <p className="mt-1 text-sm font-semibold text-foreground">{selectedInvoice.detail?.xeroInvoice?.amountDue ?? "—"}</p>
              </div>
            </div>
            <div className="mt-6 flex justify-end">
              <Button type="button" variant="outline" onClick={() => setSelectedInvoice(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
