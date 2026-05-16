"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { SelectField } from "@/components/ui/select-field";
import { cn } from "@/lib/utils";
import { useIntegrationsQuery, useXeroSyncedRecordsQuery } from "@/hooks/use-integrations-catalog";
import {
  useXeroDashboardTenantsQuery,
  useXeroBankTransactionsQuery,
} from "@/hooks/use-xero-dashboard";
import { XeroTenantMultiSelect } from "./XeroTenantMultiSelect";
import type { XeroDashboardBankTransaction } from "@/lib/xero-dashboard-types";

const PAGE_SIZE = 50;

type Tab = "invoices" | "bank";
type SortDir = "asc" | "desc";
type InvoiceSort = "label" | "amount" | "status" | "updatedAt";

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return iso;
  }
}

function SortIcon({ col, current, dir }: { col: string; current: string; dir: SortDir }) {
  if (col !== current) return <ArrowUpDown className="ml-1 inline size-3 opacity-40" />;
  return dir === "asc" ? (
    <ArrowUp className="ml-1 inline size-3" />
  ) : (
    <ArrowDown className="ml-1 inline size-3" />
  );
}

function SortTh({
  col,
  current,
  dir,
  onSort,
  children,
  className,
}: {
  col: InvoiceSort;
  current: InvoiceSort;
  dir: SortDir;
  onSort: (col: InvoiceSort) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      className={cn(
        "cursor-pointer select-none px-3 py-2 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground",
        className,
      )}
      onClick={() => onSort(col)}
    >
      {children}
      <SortIcon col={col} current={current} dir={dir} />
    </th>
  );
}

// ─── Invoice tab ─────────────────────────────────────────────────────────────

function InvoiceTab({ selectedTenantIds }: { selectedTenantIds: string[] }) {
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [debouncedSearch, setDebouncedSearch] = React.useState("");
  const [sortBy, setSortBy] = React.useState<InvoiceSort>("label");
  const [sortDir, setSortDir] = React.useState<SortDir>("asc");
  const [statusFilter, setStatusFilter] = React.useState("");

  // Debounce search
  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  // Reset page on filter change
  React.useEffect(() => {
    setPage(1);
  }, [debouncedSearch, sortBy, sortDir, statusFilter]);

  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");

  const q = useXeroSyncedRecordsQuery({
    resourceType: "Invoices",
    page,
    pageSize: PAGE_SIZE,
    enabled: Boolean(xeroConn),
    q: debouncedSearch || undefined,
    sortBy,
    sortDir,
  });

  const allItems = q.data?.items ?? [];
  const items = statusFilter
    ? allItems.filter((r) => (r.summary.status ?? "").toUpperCase() === statusFilter)
    : allItems;
  const total = statusFilter ? items.length : (q.data?.total ?? 0);
  const totalPages = Math.ceil(total / PAGE_SIZE);
  const netTotal = items.reduce((s, r) => s + (r.summary.amount ?? 0), 0);

  function handleSort(col: InvoiceSort) {
    if (col === sortBy) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(col);
      setSortDir("asc");
    }
  }

  return (
    <div className="space-y-3">
      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search invoices…"
          className="max-w-xs"
        />
        <SelectField
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-36"
        >
          <option value="">All statuses</option>
          {["DRAFT", "SUBMITTED", "AUTHORISED", "PAID", "VOIDED"].map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </SelectField>
        <p className="ml-auto text-xs text-muted-foreground">
          {total.toLocaleString()} invoice{total !== 1 ? "s" : ""} ·{" "}
          Net total:{" "}
          <span className="font-medium text-foreground">
            {netTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </p>
      </div>

      <Card>
        <CardContent className="overflow-auto p-0">
          {q.isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-8 animate-pulse rounded-lg bg-muted/40" />
              ))}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-muted/10">
                  <SortTh col="label" current={sortBy} dir={sortDir} onSort={handleSort} className="text-left">
                    Invoice #
                  </SortTh>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Contact
                  </th>
                  <SortTh col="status" current={sortBy} dir={sortDir} onSort={handleSort}>
                    Status
                  </SortTh>
                  <SortTh col="amount" current={sortBy} dir={sortDir} onSort={handleSort} className="text-right">
                    Total
                  </SortTh>
                  <th className="px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Due Date
                  </th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-sm text-muted-foreground">
                      {q.isError ? "Failed to load invoices." : "No invoices found."}
                    </td>
                  </tr>
                ) : (
                  items.map((row) => (
                    <tr
                      key={row.id}
                      className="border-t border-border/20 hover:bg-muted/5"
                    >
                      <td className="px-3 py-2 font-medium text-foreground">
                        {row.summary.label}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">
                        {row.summary.sublabel ?? row.detail?.xeroInvoice?.contact?.name ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-medium",
                            row.summary.status === "PAID"
                              ? "bg-emerald-500/10 text-emerald-700"
                              : row.summary.status === "AUTHORISED"
                                ? "bg-blue-500/10 text-blue-700"
                                : row.summary.status === "VOIDED"
                                  ? "bg-muted text-muted-foreground"
                                  : "bg-amber-500/10 text-amber-700",
                          )}
                        >
                          {row.summary.status ?? "—"}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-foreground">
                        {row.summary.amount?.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        }) ?? "—"}
                        {row.summary.currency ? (
                          <span className="ml-1 text-xs text-muted-foreground">
                            {row.summary.currency}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-3 py-2 text-right text-muted-foreground">
                        {fmtDate(row.detail?.xeroInvoice?.dueDate)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Pagination */}
      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => p - 1)}
          >
            Previous
          </Button>
          <span className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}

// ─── Bank tab ─────────────────────────────────────────────────────────────────

function BankTab({ selectedTenantIds }: { selectedTenantIds: string[] }) {
  const [page, setPage] = React.useState(1);
  const [search, setSearch] = React.useState("");
  const [reconciledFilter, setReconciledFilter] = React.useState<"" | "yes" | "no">("");
  const [sortCol, setSortCol] = React.useState<"date" | "total" | "reference">("date");
  const [sortDir, setSortDir] = React.useState<SortDir>("desc");

  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");

  const { data: allTx = [], isLoading, isError } = useXeroBankTransactionsQuery(
    selectedTenantIds,
    200,
    { enabled: Boolean(xeroConn) },
  );

  const filtered = React.useMemo(() => {
    let rows: XeroDashboardBankTransaction[] = allTx;
    const term = search.trim().toLowerCase();
    if (term) {
      rows = rows.filter((r) =>
        [r.reference, r.contactName, r.type, r.bankAccountName]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
          .includes(term),
      );
    }
    if (reconciledFilter === "yes") rows = rows.filter((r) => r.isReconciled);
    if (reconciledFilter === "no") rows = rows.filter((r) => !r.isReconciled);
    rows = [...rows].sort((a, b) => {
      const dir = sortDir === "asc" ? 1 : -1;
      if (sortCol === "date") return ((a.date ?? "") > (b.date ?? "") ? 1 : -1) * dir;
      if (sortCol === "total") return ((a.total ?? 0) - (b.total ?? 0)) * dir;
      return ((a.reference ?? "") > (b.reference ?? "") ? 1 : -1) * dir;
    });
    return rows;
  }, [allTx, search, reconciledFilter, sortCol, sortDir]);

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const netTotal = filtered.reduce((s, r) => s + r.total, 0);

  React.useEffect(() => setPage(1), [search, reconciledFilter, sortCol, sortDir]);

  function handleSort(col: typeof sortCol) {
    if (col === sortCol) setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setSortCol(col); setSortDir("desc"); }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search transactions…"
          className="max-w-xs"
        />
        <SelectField
          value={reconciledFilter}
          onChange={(e) => setReconciledFilter(e.target.value as "" | "yes" | "no")}
          className="w-36"
        >
          <option value="">All</option>
          <option value="yes">Reconciled</option>
          <option value="no">Unreconciled</option>
        </SelectField>
        <p className="ml-auto text-xs text-muted-foreground">
          {filtered.length.toLocaleString()} transaction{filtered.length !== 1 ? "s" : ""} ·{" "}
          Net total:{" "}
          <span className="font-medium text-foreground">
            {netTotal.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </span>
        </p>
      </div>

      <Card>
        <CardContent className="overflow-auto p-0">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-8 animate-pulse rounded-lg bg-muted/40" />
              ))}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 bg-muted/10">
                  <th
                    className="cursor-pointer select-none px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground"
                    onClick={() => handleSort("date")}
                  >
                    Date <SortIcon col="date" current={sortCol} dir={sortDir} />
                  </th>
                  <th
                    className="cursor-pointer select-none px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground"
                    onClick={() => handleSort("reference")}
                  >
                    Reference <SortIcon col="reference" current={sortCol} dir={sortDir} />
                  </th>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Contact
                  </th>
                  <th className="px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Account
                  </th>
                  <th
                    className="cursor-pointer select-none px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground hover:text-foreground"
                    onClick={() => handleSort("total")}
                  >
                    Amount <SortIcon col="total" current={sortCol} dir={sortDir} />
                  </th>
                  <th className="px-3 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    Reconciled
                  </th>
                </tr>
              </thead>
              <tbody>
                {pageItems.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-6 text-center text-sm text-muted-foreground">
                      {isError
                        ? "Failed to load transactions."
                        : search || reconciledFilter
                          ? "No transactions match this filter."
                          : "No bank transactions found."}
                    </td>
                  </tr>
                ) : (
                  pageItems.map((tx, i) => (
                    <tr key={tx.bankTransactionId ?? i} className="border-t border-border/20 hover:bg-muted/5">
                      <td className="px-3 py-2 text-muted-foreground">{fmtDate(tx.date)}</td>
                      <td className="px-3 py-2 font-medium text-foreground">
                        {tx.reference ?? tx.type ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-muted-foreground">{tx.contactName ?? "—"}</td>
                      <td className="px-3 py-2 text-muted-foreground">{tx.bankAccountName ?? "—"}</td>
                      <td className="px-3 py-2 text-right tabular-nums font-medium text-foreground">
                        {tx.total.toLocaleString(undefined, {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="px-3 py-2 text-center">
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-medium",
                            tx.isReconciled
                              ? "bg-emerald-500/10 text-emerald-700"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          {tx.isReconciled ? "Yes" : "No"}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      ) : null}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function XeroTransactionsReport() {
  const searchParams = useSearchParams();
  const initialTab = searchParams?.get("type") === "invoices" ? "invoices" : "bank";
  const [tab, setTab] = React.useState<Tab>(initialTab);
  const [selectedTenantIds, setSelectedTenantIds] = React.useState<string[]>([]);

  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const connected = Boolean(xeroConn);

  const { data: tenants = [] } = useXeroDashboardTenantsQuery(connected);

  if (!connected) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-8 text-center shadow-sm">
        <p className="text-sm text-muted-foreground">Connect Xero to view transactions.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Back link + tenant selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 text-sm">
          <a href="/marketplace/xero/financial-dashboard" className="text-[#6366F1] hover:underline">
            ← Dashboard
          </a>
          <span className="text-muted-foreground">/</span>
          <span className="font-semibold text-foreground">Transactions</span>
        </div>
        <XeroTenantMultiSelect
          tenants={tenants}
          selected={selectedTenantIds}
          onChange={setSelectedTenantIds}
          disabled={tenants.length === 0}
        />
      </div>

      {/* Tab toggle */}
      <div className="flex gap-1 rounded-xl border border-border/60 bg-muted/10 p-1 w-fit">
        {(["bank", "invoices"] as Tab[]).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              "rounded-lg px-4 py-1.5 text-sm font-medium capitalize transition",
              tab === t
                ? "bg-[#6366F1] text-white shadow-sm"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {t === "bank" ? "Bank Transactions" : "Invoices"}
          </button>
        ))}
      </div>

      {tab === "invoices" ? (
        <InvoiceTab selectedTenantIds={selectedTenantIds} />
      ) : (
        <BankTab selectedTenantIds={selectedTenantIds} />
      )}
    </div>
  );
}
