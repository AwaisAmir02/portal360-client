"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Loader2 } from "lucide-react";
import { useIntegrationsQuery } from "@/hooks/use-integrations-catalog";
import {
  useMyobConnectionStatusQuery,
  useMyobInvoicesQuery,
  useMyobPushEntityMutation,
} from "@/hooks/use-myob";
import { SyncPushButton } from "@/components/marketplace/SyncPushButton";
import { TableSkeleton } from "@/components/marketplace/TableSkeleton";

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

export default function MyobInvoicesPage() {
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

  const q = useMyobInvoicesQuery({ page, pageSize, q: debouncedSearch, enabled: hasCompany });
  const push = useMyobPushEntityMutation("invoice");

  const total = q.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-muted/10 p-3 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex-1 space-y-2">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search invoices (number, contact, status)"
            className="max-w-md"
          />
          <p className="text-xs text-muted-foreground">Auto-refresh on focus. Search is server-side.</p>
        </div>
        <SyncPushButton
          label="Push invoices to MYOB"
          entityLabel="Invoices"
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
          <h2 className="text-lg font-semibold text-foreground">MYOB invoices</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Invoices synced from your MYOB company file.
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
          <TableSkeleton columns={7} />
        ) : q.isError ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            Could not load invoices. Run a sync from the MYOB overview.
          </p>
        ) : (q.data?.items ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 px-4 py-10 text-center text-sm text-muted-foreground">
            {debouncedSearch.trim()
              ? "No invoices match this search."
              : "No invoices synced yet. Run a sync from the MYOB overview."}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border/60">
            <div className="max-h-[62vh] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 z-10 border-b border-border/60 bg-muted/60 backdrop-blur text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Number</th>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Due Date</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3 text-right">Amount Due</th>
                  </tr>
                </thead>
                <tbody>
                  {(q.data?.items ?? []).map((row) => (
                    <tr key={row.id} className="border-b border-border/40 last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-3 font-medium text-foreground">{row.invoiceNumber ?? "—"}</td>
                      <td className="max-w-[10rem] truncate px-4 py-3 text-muted-foreground">{row.contactName ?? "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.date ?? "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.dueDate ?? "—"}</td>
                      <td className="px-4 py-3">{row.status ?? "—"}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatMoney(row.totalAmount, row.currency)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{formatMoney(row.amountDue, row.currency)}</td>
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
    </div>
  );
}
