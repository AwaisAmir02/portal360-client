"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ExternalLink, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useIntegrationsQuery } from "@/hooks/use-integrations-catalog";
import {
  useXeroDashboardTenantsQuery,
  useXeroDashboardQuery,
  useXeroDashboardRefreshMutation,
} from "@/hooks/use-xero-dashboard";
import { XeroBrand, XeroLogo } from "@/components/branding/xero-logo";
import { XeroTenantMultiSelect } from "./XeroTenantMultiSelect";
import { XeroIncomeExpensesChart } from "./XeroIncomeExpensesChart";
import type { XeroDashboardFilters, XeroPrimaryStatus } from "@/lib/xero-dashboard-types";

function fmt(n: number | undefined | null, currency?: string | null): string {
  const v = n ?? 0;
  const prefix = currency ? `${currency} ` : "$";
  if (Math.abs(v) >= 1_000_000) return `${prefix}${(v / 1_000_000).toFixed(2)}M`;
  if (Math.abs(v) >= 1_000) return `${prefix}${(v / 1_000).toFixed(1)}k`;
  return `${prefix}${v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function fmtDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return iso;
  }
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card>
      <CardHeader className="pb-1">
        <CardTitle className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        {sub ? <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p> : null}
      </CardContent>
    </Card>
  );
}

function CountBadge({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-border/60 bg-muted/10 px-4 py-3 text-center">
      <p className="text-xl font-bold text-foreground">{typeof value === "number" ? value.toLocaleString() : value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function SectionHeader({ title, href }: { title: string; href?: string }) {
  return (
    <div className="flex items-center justify-between">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {href ? (
        <Link href={href} className="text-xs text-[#6366F1] hover:underline">
          View Report →
        </Link>
      ) : null}
    </div>
  );
}

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-muted/40", className)} />;
}

function formatRelativeTime(iso: string): string {
  const then = new Date(iso).getTime();
  if (!Number.isFinite(then)) return "earlier";
  const diffMs = Date.now() - then;
  const minutes = Math.floor(diffMs / 60_000);
  if (minutes < 1) return "moments ago";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(iso).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function XeroReconnectBanner(props: {
  primaryStatus: XeroPrimaryStatus;
  cacheOnly: boolean;
  primaryTenantName?: string | null;
  lastSyncAt?: string | null;
}) {
  const { primaryStatus, cacheOnly, primaryTenantName, lastSyncAt } = props;
  if (primaryStatus !== "needs_reauth" && primaryStatus !== "disconnected") return null;

  const title =
    primaryStatus === "disconnected"
      ? "Primary Xero file disconnected"
      : "Primary Xero file needs reconnection";
  const detail =
    primaryStatus === "disconnected"
      ? `${primaryTenantName ?? "Your primary Xero file"} is no longer connected to Portal 360. Reconnect to refresh data.`
      : `The connection to ${primaryTenantName ?? "your primary Xero file"} has expired and needs to be re-authorised.`;

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3",
        "dark:border-amber-500/30 dark:bg-amber-500/15",
      )}
    >
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">{title}</p>
        <p className="text-xs text-amber-800/90 dark:text-amber-200/80">
          {detail}
          {cacheOnly ? (
            <>
              {" "}
              <span className="inline-flex items-center gap-1 font-medium">
                <RefreshCw className="size-3" />
                Showing cached data
              </span>
              {lastSyncAt ? ` from ${formatRelativeTime(lastSyncAt)}.` : "."}
            </>
          ) : null}
        </p>
      </div>
      <Link
        href="/marketplace/xero"
        className={cn(
          "inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition",
          "hover:bg-amber-700",
        )}
      >
        Reconnect <XeroLogo size={16} framed={false} />
        <ExternalLink className="size-3" />
      </Link>
    </div>
  );
}

export function XeroFinancialDashboard() {
  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const connected = Boolean(xeroConn);

  const { data: tenants = [] } = useXeroDashboardTenantsQuery(connected);
  const [selectedTenantIds, setSelectedTenantIds] = React.useState<string[]>([]);
  const userTouchedSelectionRef = React.useRef(false);
  const lastPrimaryTenantIdRef = React.useRef<string | null>(null);

  const handleTenantChange = React.useCallback((ids: string[]) => {
    userTouchedSelectionRef.current = true;
    setSelectedTenantIds(ids);
  }, []);

  const filters: XeroDashboardFilters = {
    tenantIds: selectedTenantIds.length > 0 ? selectedTenantIds : undefined,
  };

  const { data, isLoading, isError, isFetching } = useXeroDashboardQuery(filters, {
    enabled: connected,
  });
  const refresh = useXeroDashboardRefreshMutation();

  if (!connected) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-8 text-center shadow-sm">
        <p className="text-sm font-medium text-foreground">Xero is not connected</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Connect Xero from the{" "}
          <Link href="/marketplace/xero" className="text-[#6366F1] hover:underline">
            Xero overview
          </Link>{" "}
          to see financial data.
        </p>
      </div>
    );
  }

  const isRefreshing = isFetching || refresh.isPending;

  const primaryTenant = tenants.find((t) => t.isPrimary);
  const primaryTenantName =
    primaryTenant?.tenantName ?? data?.tenantsIncluded[0]?.tenantName ?? null;
  const primaryTenantId = primaryTenant?.tenantId ?? null;

  React.useEffect(() => {
    if (!connected) return;
    if (!primaryTenantId) return;

    const lastPrimary = lastPrimaryTenantIdRef.current;

    if (!userTouchedSelectionRef.current && selectedTenantIds.length === 0) {
      setSelectedTenantIds([primaryTenantId]);
    } else if (
      lastPrimary &&
      lastPrimary !== primaryTenantId &&
      selectedTenantIds.length === 1 &&
      selectedTenantIds[0] === lastPrimary
    ) {
      setSelectedTenantIds([primaryTenantId]);
    }

    lastPrimaryTenantIdRef.current = primaryTenantId;
  }, [connected, primaryTenantId, selectedTenantIds]);

  return (
    <div className="space-y-5">
      {data ? (
        <XeroReconnectBanner
          primaryStatus={data.primaryStatus}
          cacheOnly={data.cacheOnly}
          primaryTenantName={primaryTenantName}
          lastSyncAt={primaryTenant?.lastSyncAt ?? null}
        />
      ) : null}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <XeroTenantMultiSelect
          tenants={tenants}
          selected={selectedTenantIds}
          onChange={handleTenantChange}
          disabled={tenants.length === 0}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isRefreshing}
          onClick={() => refresh.mutate(filters)}
          className="gap-2"
        >
          <RefreshCw className={cn("size-3.5", isRefreshing && "animate-spin")} />
          Refresh All
        </Button>
      </div>

      {isError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Failed to load dashboard data. Xero may be temporarily unavailable — try refreshing.
        </div>
      ) : null}

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)
        ) : (
          <>
            <KpiCard
              label="Cash & Bank"
              value={fmt(data?.summary.cashAndBank)}
              sub="Total Bank balance"
            />
            <KpiCard
              label="Total Income (YTD)"
              value={fmt(data?.summary.totalIncome)}
              sub="Trailing 12 months"
            />
            <KpiCard
              label="Total Expenses"
              value={fmt(data?.summary.totalExpenses)}
              sub="Trailing 12 months"
            />
            <KpiCard
              label="Net Profit"
              value={fmt(data?.summary.netProfit)}
              sub={
                data?.profitAndLoss.profitMarginPct !== undefined
                  ? `${data.profitAndLoss.profitMarginPct}% margin`
                  : undefined
              }
            />
          </>
        )}
      </div>

      {/* Balance Sheet + P&L summaries */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="border-b border-border/40">
            <SectionHeader
              title="Balance Sheet"
              href="/marketplace/xero/financial-dashboard/balance-sheet"
            />
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <Skeleton className="h-20" />
            ) : (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Assets</span>
                  <span className="font-medium">{fmt(data?.balanceSheet.totalAssets)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Liabilities</span>
                  <span className="font-medium">{fmt(data?.balanceSheet.totalLiabilities)}</span>
                </div>
                <div className="flex justify-between border-t border-border/40 pt-2">
                  <span className="font-semibold text-foreground">Equity</span>
                  <span className="font-bold text-foreground">{fmt(data?.balanceSheet.equity)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border/40">
            <SectionHeader
              title="Profit & Loss"
              href="/marketplace/xero/financial-dashboard/profit-and-loss"
            />
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <Skeleton className="h-20" />
            ) : (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Income</span>
                  <span className="font-medium">{fmt(data?.profitAndLoss.totalIncome)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Expenses</span>
                  <span className="font-medium">{fmt(data?.profitAndLoss.totalExpenses)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gross Profit</span>
                  <span className="font-medium">{fmt(data?.profitAndLoss.grossProfit)}</span>
                </div>
                <div className="flex justify-between border-t border-border/40 pt-2">
                  <span className="font-semibold text-foreground">Net Profit</span>
                  <span className="font-bold text-foreground">{fmt(data?.profitAndLoss.netProfit)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Counts row */}
      {isLoading ? (
        <Skeleton className="h-20" />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <CountBadge label="Employees" value={data?.counts.employees ?? 0} />
          <CountBadge label="Active Contacts" value={data?.counts.activeContacts ?? 0} />
          <CountBadge label="Accounts Receivable" value={fmt(data?.counts.accountsReceivable)} />
          <CountBadge label="Accounts Payable" value={fmt(data?.counts.accountsPayable)} />
        </div>
      )}

      {/* Trend chart + Recent Invoices */}
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader className="border-b border-border/40">
            <SectionHeader title="Income vs Expenses (12 months)" />
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <Skeleton className="h-56" />
            ) : (
              <XeroIncomeExpensesChart series={data?.trend.series ?? []} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border/40">
            <SectionHeader
              title="Recent Invoices"
              href="/marketplace/xero/billing"
            />
          </CardHeader>
          <CardContent className="pt-3">
            {isLoading ? (
              <Skeleton className="h-52" />
            ) : !data?.recentInvoices.length ? (
              <p className="text-sm text-muted-foreground">No recent invoices.</p>
            ) : (
              <div className="space-y-2">
                {data.recentInvoices.slice(0, 5).map((inv, i) => (
                  <div
                    key={inv.invoiceId ?? i}
                    className="flex items-start justify-between gap-2 rounded-lg border border-border/40 px-3 py-2 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {inv.invoiceNumber ?? inv.invoiceId ?? "—"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {inv.contactName ?? "—"} · {fmtDate(inv.date)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold text-foreground">{fmt(inv.total, inv.currencyCode)}</p>
                      <p
                        className={cn(
                          "text-xs",
                          inv.status === "PAID"
                            ? "text-emerald-600"
                            : inv.status === "OVERDUE"
                              ? "text-destructive"
                              : "text-muted-foreground",
                        )}
                      >
                        {inv.status ?? "—"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Stats + Recent Bank Transactions */}
      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader className="border-b border-border/40">
            <SectionHeader
              title="Recent Bank Transactions"
              href="/marketplace/xero/financial-dashboard/transactions"
            />
          </CardHeader>
          <CardContent className="pt-3">
            {isLoading ? (
              <Skeleton className="h-40" />
            ) : !data?.recentBankTx.length ? (
              <p className="text-sm text-muted-foreground">No recent transactions.</p>
            ) : (
              <div className="space-y-2">
                {data.recentBankTx.slice(0, 5).map((tx, i) => (
                  <div
                    key={tx.bankTransactionId ?? i}
                    className="flex items-start justify-between gap-2 rounded-lg border border-border/40 px-3 py-2 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium text-foreground">
                        {tx.reference ?? tx.contactName ?? tx.type ?? "—"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {tx.bankAccountName ?? "—"} · {fmtDate(tx.date)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold text-foreground">{fmt(tx.total)}</p>
                      <p className={cn("text-xs", tx.isReconciled ? "text-emerald-600" : "text-muted-foreground")}>
                        {tx.isReconciled ? "Reconciled" : "Unreconciled"}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border/40">
            <SectionHeader title="Quick Stats" />
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <Skeleton className="h-40" />
            ) : (
              <div className="space-y-2 text-sm">
                {[
                  {
                    label: "Outstanding Quotes",
                    value: `${data?.quickStats.outstandingQuotesCount ?? 0} (${fmt(data?.quickStats.outstandingQuotesValue)})`,
                  },
                  {
                    label: "Repeating Invoices Due",
                    value: String(data?.quickStats.repeatingInvoicesDue ?? 0),
                  },
                  { label: "Total Payments", value: fmt(data?.quickStats.totalPayments) },
                  { label: "Current Bank Balance", value: fmt(data?.quickStats.currentBalance) },
                  { label: "Net Cash Flow", value: fmt(data?.quickStats.netCashFlow) },
                ].map((row) => (
                  <div key={row.label} className="flex justify-between gap-2">
                    <span className="text-muted-foreground">{row.label}</span>
                    <span className="font-medium text-foreground">{row.value}</span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Status line */}
      <p className="text-center text-xs text-muted-foreground">
        Data from Xero API · Live Data
        {data?.lastUpdatedAt
          ? ` · Updated ${fmtDate(data.lastUpdatedAt)}`
          : null}
        {data?.tenantsIncluded?.length
          ? ` · ${data.tenantsIncluded.length} organisation${data.tenantsIncluded.length > 1 ? "s" : ""}`
          : null}
      </p>
    </div>
  );
}
