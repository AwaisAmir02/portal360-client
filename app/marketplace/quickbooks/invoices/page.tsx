"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2, X } from "lucide-react";
import { useIntegrationsQuery } from "@/hooks/use-integrations-catalog";
import {
  useQBInvoicesQuery,
  useQBContactsQuery,
  useCreateQBInvoiceMutation,
  useQBConnectionStatusQuery,
  useQBPushEntityMutation,
} from "@/hooks/use-quickbooks";
import { SyncPushButton } from "@/components/marketplace/SyncPushButton";
import { TableSkeleton } from "@/components/marketplace/TableSkeleton";
import type { QBInvoice } from "@/hooks/use-quickbooks";
import { apiErrorMessage } from "@/lib/api-client";
import { SelectField } from "@/components/ui/select-field";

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

export default function QBInvoicesPage() {
  const { data: connections = [] } = useIntegrationsQuery();
  const qbConn = connections.find((c) => c.provider === "QUICKBOOKS");
  const connected = Boolean(qbConn);

  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [selectedInvoice, setSelectedInvoice] = React.useState<QBInvoice | null>(null);
  const pageSize = 50;

  const [createCustomerId, setCreateCustomerId] = React.useState("");
  const [createDescription, setCreateDescription] = React.useState("");
  const [createAmount, setCreateAmount] = React.useState("");
  const [createDueDate, setCreateDueDate] = React.useState("");
  const [createSuccess, setCreateSuccess] = React.useState<string | null>(null);
  const createInvoice = useCreateQBInvoiceMutation();
  const { data: qbStatus } = useQBConnectionStatusQuery(connected);
  const pushInvoices = useQBPushEntityMutation("invoice");

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  React.useEffect(() => {
    if (!selectedInvoice) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [selectedInvoice]);

  const q = useQBInvoicesQuery({ page, pageSize, q: debouncedSearch, enabled: connected });
  const contactsQ = useQBContactsQuery({ page: 1, pageSize: 100, enabled: connected });

  const total = q.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  const onCreateInvoice = async () => {
    if (!createCustomerId || !createAmount || !createDescription.trim()) return;
    const res = await createInvoice.mutateAsync({
      customerId: createCustomerId,
      lineItems: [{ description: createDescription.trim(), amount: Number(createAmount) }],
      dueDate: createDueDate || undefined,
    });
    setCreateSuccess(
      `Invoice created in QuickBooks${res.docNumber ? ` (#${res.docNumber})` : ""}.`,
    );
    setCreateCustomerId("");
    setCreateDescription("");
    setCreateAmount("");
    setCreateDueDate("");
  };

  return (
    <div className="space-y-4">
      {connected ? (
        <div className="rounded-2xl border border-border/60 bg-card p-4 shadow-sm">
          <p className="mb-2 text-sm font-medium text-foreground">Create invoice in QuickBooks (draft)</p>
          <div className="grid gap-2 md:grid-cols-2">
            <SelectField value={createCustomerId} onChange={(e) => setCreateCustomerId(e.target.value)}>
              <option value="">Select customer</option>
              {(contactsQ.data?.items ?? []).map((c) => (
                <option key={c.externalId} value={c.externalId}>
                  {c.displayName ?? c.externalId}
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
            <div className="flex items-center justify-end md:col-span-2">
              <Button
                type="button"
                disabled={createInvoice.isPending || !createCustomerId || !createAmount || !createDescription.trim()}
                className="bg-[#2CA01C] text-white hover:bg-[#248A18]"
                onClick={() => void onCreateInvoice()}
              >
                {createInvoice.isPending ? "Creating…" : "Create in QuickBooks"}
              </Button>
            </div>
          </div>
          {createInvoice.isError ? (
            <p className="mt-2 text-xs text-destructive">{apiErrorMessage(createInvoice.error)}</p>
          ) : null}
          {createSuccess ? <p className="mt-2 text-xs text-emerald-700">{createSuccess}</p> : null}
        </div>
      ) : null}

      <div className="rounded-xl border border-border/60 bg-muted/10 p-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <Input
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search invoices (number, customer, status)"
          className="max-w-md"
        />
        <SyncPushButton
          label="Push invoices to QB"
          entityLabel="Invoices"
          onSync={() => pushInvoices.mutateAsync()}
          isPending={pushInvoices.isPending}
          isError={pushInvoices.isError}
          error={pushInvoices.error}
          disabled={!connected}
          buttonClassName="bg-[#2CA01C] text-white hover:bg-[#248A18]"
          lastSyncAt={qbStatus?.lastSyncAt}
        />
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">QuickBooks invoices</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Invoice totals and status from your last sync.
          </p>
        </div>

        {q.isLoading ? (
          <TableSkeleton columns={8} />
        ) : q.isError ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            Could not load invoices. Run a sync from the QuickBooks overview.
          </p>
        ) : (q.data?.items ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 px-4 py-10 text-center text-sm text-muted-foreground">
            {connected
              ? debouncedSearch.trim()
                ? "No invoices match this search."
                : "No invoices synced yet. Run a sync from the QuickBooks overview."
              : "Connect QuickBooks first, then run a sync."}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border/60">
            <div className="max-h-[62vh] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 z-10 border-b border-border/60 bg-muted/60 backdrop-blur text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Number</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Due date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {(q.data?.items ?? []).map((row) => (
                    <tr key={row.id} className="border-b border-border/40 last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-3 font-medium text-foreground">{row.docNumber ?? "—"}</td>
                      <td className="max-w-[10rem] truncate px-4 py-3 text-muted-foreground">{row.customerName ?? "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.txnDate ?? "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.dueDate ?? "—"}</td>
                      <td className="px-4 py-3">{row.status ?? "—"}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatMoney(row.totalAmt, row.currency)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatMoney(row.balance, row.currency)}</td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedInvoice(row)}
                        >
                          View
                        </Button>
                      </td>
                    </tr>
                  ))}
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
          <p className="text-xs text-muted-foreground">{total} invoice{total === 1 ? "" : "s"} in your workspace.</p>
        ) : null}
      </div>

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
                <p className="text-sm text-muted-foreground">
                  {selectedInvoice.docNumber ? `#${selectedInvoice.docNumber}` : selectedInvoice.externalId}
                </p>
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
                <p className="mt-1 text-sm font-semibold text-foreground">{selectedInvoice.status ?? "—"}</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Total</p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {formatMoney(selectedInvoice.totalAmt, selectedInvoice.currency)}
                </p>
              </div>
              <div className="rounded-lg border border-border/60 bg-muted/10 p-3">
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">Balance due</p>
                <p className="mt-1 text-sm font-semibold text-foreground">
                  {formatMoney(selectedInvoice.balance, selectedInvoice.currency)}
                </p>
              </div>
            </div>
            <div className="mt-3 grid gap-3 text-sm text-muted-foreground md:grid-cols-2">
              <p><span className="font-medium text-foreground">Customer:</span> {selectedInvoice.customerName ?? "—"}</p>
              <p><span className="font-medium text-foreground">Invoice date:</span> {selectedInvoice.txnDate ?? "—"}</p>
              <p><span className="font-medium text-foreground">Due date:</span> {selectedInvoice.dueDate ?? "—"}</p>
              <p><span className="font-medium text-foreground">QB ID:</span> {selectedInvoice.externalId}</p>
            </div>
            {(selectedInvoice.lineItems ?? []).length > 0 ? (
              <div className="mt-4 rounded-xl border border-border/60">
                <div className="border-b border-border/60 bg-muted/30 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Line items
                </div>
                <div className="overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 text-left">Description</th>
                        <th className="px-3 py-2 text-right">Qty</th>
                        <th className="px-3 py-2 text-right">Unit</th>
                        <th className="px-3 py-2 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selectedInvoice.lineItems ?? []).map((li, idx) => (
                        <tr key={idx} className="border-t border-border/40">
                          <td className="px-3 py-2">{li.description ?? "—"}</td>
                          <td className="px-3 py-2 text-right">{li.qty ?? "—"}</td>
                          <td className="px-3 py-2 text-right">{li.unitPrice ?? "—"}</td>
                          <td className="px-3 py-2 text-right">{formatMoney(li.amount, selectedInvoice.currency)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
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
