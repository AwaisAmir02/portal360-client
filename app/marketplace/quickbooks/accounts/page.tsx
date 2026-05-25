"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { Loader2 } from "lucide-react";
import { useIntegrationsQuery } from "@/hooks/use-integrations-catalog";
import { useQBAccountsQuery } from "@/hooks/use-quickbooks";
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

const ACCOUNT_TYPES = [
  { value: "", label: "All types" },
  { value: "Bank", label: "Bank" },
  { value: "Accounts Receivable", label: "Accounts Receivable" },
  { value: "Accounts Payable", label: "Accounts Payable" },
  { value: "Credit Card", label: "Credit Card" },
  { value: "Equity", label: "Equity" },
  { value: "Expense", label: "Expense" },
  { value: "Income", label: "Income" },
  { value: "Long Term Liability", label: "Long Term Liability" },
  { value: "Other Asset", label: "Other Asset" },
  { value: "Other Current Asset", label: "Other Current Asset" },
  { value: "Other Current Liability", label: "Other Current Liability" },
  { value: "Other Expense", label: "Other Expense" },
  { value: "Other Income", label: "Other Income" },
];

export default function QBAccountsPage() {
  const { data: connections = [], isLoading: connLoading } = useIntegrationsQuery();
  const qbConn = connections.find((c) => c.provider === "QUICKBOOKS");
  const connected = Boolean(qbConn);

  const [page, setPage] = React.useState(1);
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [accountType, setAccountType] = React.useState("");
  const pageSize = 50;

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(searchInput.trim()), 350);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, accountType]);

  const q = useQBAccountsQuery({ page, pageSize, q: debouncedSearch, type: accountType || undefined, enabled: !connLoading });
  const total = q.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-border/60 bg-muted/10 p-3">
        <div className="grid gap-2 md:grid-cols-[1fr_220px]">
          <Input
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search accounts (name)"
          />
          <SelectField value={accountType} onChange={(e) => setAccountType(e.target.value)}>
            {ACCOUNT_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </SelectField>
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          Filter by account type. Search is server-side.
        </p>
      </div>

      <div className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground">QuickBooks accounts</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Chart of accounts synced from QuickBooks Online.
          </p>
        </div>

        {q.isLoading ? (
          <TableSkeleton columns={5} />
        ) : q.isError ? (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive">
            Could not load accounts. Run a sync from the QuickBooks overview.
          </p>
        ) : (q.data?.items ?? []).length === 0 ? (
          <div className="rounded-xl border border-dashed border-border/70 px-4 py-10 text-center text-sm text-muted-foreground">
            {connected
              ? debouncedSearch.trim() || accountType
                ? "No accounts match this filter."
                : "No accounts synced yet. Run a sync from the QuickBooks overview."
              : "Connect QuickBooks first, then run a sync."}
          </div>
        ) : (
          <div className="overflow-hidden rounded-xl border border-border/60">
            <div className="max-h-[62vh] overflow-auto">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 z-10 border-b border-border/60 bg-muted/60 backdrop-blur text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3">Name</th>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Sub-type</th>
                    <th className="px-4 py-3 text-right">Balance</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(q.data?.items ?? []).map((row) => (
                    <tr key={row.id} className="border-b border-border/40 last:border-0 hover:bg-muted/20">
                      <td className="px-4 py-3 font-medium text-foreground">{row.name ?? "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.accountType ?? "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">{row.accountSubType ?? "—"}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatMoney(row.currentBalance, row.currency)}
                      </td>
                      <td className="px-4 py-3">
                        <span className={row.active !== false ? "text-emerald-700 dark:text-emerald-400" : "text-muted-foreground"}>
                          {row.active !== false ? "Active" : "Inactive"}
                        </span>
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
          <p className="text-xs text-muted-foreground">{total} account{total === 1 ? "" : "s"} in your workspace.</p>
        ) : null}
      </div>
    </div>
  );
}
