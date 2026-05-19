"use client";

import { useState } from "react";
import Link from "next/link";
import { BarChart3, Building2 } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useEntityFinancialsQuery } from "@/hooks/use-finance-dashboard";
import { FinanceReconnectBanner } from "@/components/marketplace/FinanceReconnectBanner";
import { ManageAccountingFilesModal } from "@/components/marketplace/ManageAccountingFilesModal";
import type { IntegrationProvider, ResolvedFile } from "@/lib/finance-types";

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
    return iso ?? "—";
  }
}

function relativeTime(iso: string | null | undefined): string {
  if (!iso) return "unknown";
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-muted/40", className)} />;
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card>
      <CardHeader className="pb-1">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{label}</p>
      </CardHeader>
      <CardContent>
        <p className="text-2xl font-bold text-foreground">{value}</p>
        {sub ? <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p> : null}
      </CardContent>
    </Card>
  );
}

function SectionHeader({ title, href }: { title: string; href?: string }) {
  return (
    <div className="flex items-center justify-between">
      <p className="text-sm font-semibold text-foreground">{title}</p>
      {href ? (
        <Link href={href} className="text-xs text-indigo-600 hover:underline dark:text-indigo-400">
          View report →
        </Link>
      ) : null}
    </div>
  );
}

function ProviderProvenanceFooter({ files }: { files: ResolvedFile[] }) {
  if (!files.length) return null;
  const providerLabels: Record<IntegrationProvider, string> = {
    XERO: "Xero",
    QUICKBOOKS: "QuickBooks",
    MYOB: "MYOB",
  };
  const oldest = files
    .filter((f) => f.lastSyncAt)
    .sort((a, b) => new Date(a.lastSyncAt!).getTime() - new Date(b.lastSyncAt!).getTime())[0];

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border/40 bg-muted/20 px-3.5 py-2.5 text-xs text-muted-foreground">
      <span className="font-medium text-foreground">Data from</span>
      {files.map((f) => (
        <span
          key={`${f.provider}-${f.externalId}`}
          className="inline-flex items-center gap-1 rounded-md border border-border/50 bg-background px-2 py-0.5 text-[11px] font-medium"
        >
          {providerLabels[f.provider]}
          {f.displayName ? ` (${f.displayName})` : ""}
        </span>
      ))}
      {oldest?.lastSyncAt && (
        <span className="ml-auto text-[11px]">Last synced {relativeTime(oldest.lastSyncAt)}</span>
      )}
    </div>
  );
}

type PeriodPreset = "last30" | "quarter" | "fytd" | "trailing12";

function getDateRange(preset: PeriodPreset): { fromDate: string; toDate: string } {
  const now = new Date();
  const toDate = now.toISOString().split("T")[0]!;
  const from = new Date(now);

  if (preset === "last30") {
    from.setDate(from.getDate() - 30);
  } else if (preset === "quarter") {
    const q = Math.floor(now.getMonth() / 3);
    from.setMonth(q * 3, 1);
  } else if (preset === "fytd") {
    const fyStart = now.getMonth() >= 6 ? new Date(now.getFullYear(), 6, 1) : new Date(now.getFullYear() - 1, 6, 1);
    return { fromDate: fyStart.toISOString().split("T")[0]!, toDate };
  } else {
    from.setFullYear(from.getFullYear() - 1);
  }

  return { fromDate: from.toISOString().split("T")[0]!, toDate };
}

interface CrmEntityFinancialsTabProps {
  entityId: string;
}

export function CrmEntityFinancialsTab({ entityId }: CrmEntityFinancialsTabProps) {
  const [period, setPeriod] = useState<PeriodPreset>("trailing12");
  const [manageOpen, setManageOpen] = useState(false);

  const { fromDate, toDate } = getDateRange(period);

  const { data, isLoading } = useEntityFinancialsQuery(
    entityId,
    { fromDate, toDate },
    { enabled: Boolean(entityId) },
  );

  const needsAttentionStatuses = (data?.primaryStatuses ?? []).filter(
    (s) => s.status !== "ok" && s.status !== "no_primary",
  );

  if (!isLoading && data && !data.hasMappedFiles) {
    return (
      <>
        <div className="flex flex-col items-center justify-center gap-5 rounded-2xl border border-dashed border-border/60 bg-muted/10 py-20 text-center">
          <div className="flex size-16 items-center justify-center rounded-2xl bg-muted/30 text-muted-foreground/40">
            <BarChart3 className="size-9" />
          </div>
          <div>
            <p className="text-base font-semibold text-foreground">No accounting file mapped</p>
            <p className="mt-1 max-w-xs text-sm text-muted-foreground">
              Connect and map an accounting file to this entity to see financial data here.
            </p>
          </div>
          <Button
            variant="outline"
            onClick={() => setManageOpen(true)}
            className="gap-2 font-semibold"
          >
            <Building2 className="size-4" />
            Map an accounting file
          </Button>
        </div>
        <ManageAccountingFilesModal
          open={manageOpen}
          onClose={() => setManageOpen(false)}
          prefilteredEntityId={entityId}
        />
      </>
    );
  }

  const currency = data?.summary.currencyCode;

  const periodOptions: { key: PeriodPreset; label: string }[] = [
    { key: "last30", label: "Last 30 days" },
    { key: "quarter", label: "This quarter" },
    { key: "fytd", label: "FY-to-date" },
    { key: "trailing12", label: "Trailing 12 months" },
  ];

  return (
    <div className="space-y-5">
      {/* Period selector */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Period:</span>
        {periodOptions.map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => setPeriod(opt.key)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
              period === opt.key
                ? "border-indigo-600 bg-indigo-600 text-white"
                : "border-border/60 bg-background text-muted-foreground hover:text-foreground hover:border-border",
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {/* Reconnect banner — inline, only for this entity's providers */}
      {needsAttentionStatuses.length > 0 && (
        <FinanceReconnectBanner
          statuses={needsAttentionStatuses}
          cacheOnly
          lastSyncAt={data?.resolvedFiles[0]?.lastSyncAt}
        />
      )}

      {/* KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)
        ) : (
          <>
            <KpiCard label="Cash & Bank" value={fmt(data?.summary.cashAndBank, currency)} sub="Total bank balance" />
            <KpiCard label="Total Income" value={fmt(data?.summary.totalIncome, currency)} sub={`${fromDate} – ${toDate}`} />
            <KpiCard label="Total Expenses" value={fmt(data?.summary.totalExpenses, currency)} sub={`${fromDate} – ${toDate}`} />
            <KpiCard label="Net Profit" value={fmt(data?.summary.netProfit, currency)} />
          </>
        )}
      </div>

      {/* Balance Sheet + P&L */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader className="border-b border-border/40 py-3 px-5">
            <SectionHeader
              title="Balance Sheet"
              href={`/marketplace/finance/reports/balance-sheet?scope=entity&entityIds=${entityId}`}
            />
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <Skeleton className="h-20" />
            ) : (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Assets</span>
                  <span className="font-medium">{fmt(data?.balanceSheet.totalAssets, currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Liabilities</span>
                  <span className="font-medium">{fmt(data?.balanceSheet.totalLiabilities, currency)}</span>
                </div>
                <div className="flex justify-between border-t border-border/40 pt-2">
                  <span className="font-semibold text-foreground">Equity</span>
                  <span className="font-bold text-foreground">{fmt(data?.balanceSheet.equity, currency)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="border-b border-border/40 py-3 px-5">
            <SectionHeader
              title="Profit & Loss"
              href={`/marketplace/finance/reports/profit-and-loss?scope=entity&entityIds=${entityId}`}
            />
          </CardHeader>
          <CardContent className="pt-4">
            {isLoading ? (
              <Skeleton className="h-20" />
            ) : (
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Income</span>
                  <span className="font-medium">{fmt(data?.profitAndLoss.totalIncome, currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Expenses</span>
                  <span className="font-medium">{fmt(data?.profitAndLoss.totalExpenses, currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gross Profit</span>
                  <span className="font-medium">{fmt(data?.profitAndLoss.grossProfit, currency)}</span>
                </div>
                <div className="flex justify-between border-t border-border/40 pt-2">
                  <span className="font-semibold text-foreground">Net Profit</span>
                  <span className="font-bold text-foreground">{fmt(data?.profitAndLoss.netProfit, currency)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick Stats */}
      {!isLoading && data?.quickStats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: "Outstanding Quotes", value: data.quickStats.outstandingQuotesCount },
            { label: "Quotes Value", value: fmt(data.quickStats.outstandingQuotesValue, currency) },
            { label: "Repeating Due", value: data.quickStats.repeatingInvoicesDue },
            { label: "Total Payments", value: fmt(data.quickStats.totalPayments, currency) },
            { label: "Bank Balance", value: fmt(data.quickStats.currentBalance, currency) },
            { label: "Net Cash Flow", value: fmt(data.quickStats.netCashFlow, currency) },
          ].map((s) => (
            <div
              key={s.label}
              className="rounded-xl border border-border/60 bg-muted/10 px-4 py-3 text-center"
            >
              <p className="text-base font-bold text-foreground">{s.value}</p>
              <p className="mt-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Recent Invoices */}
      <Card>
        <CardHeader className="border-b border-border/40 py-3 px-5">
          <SectionHeader
            title="Recent Invoices"
            href={`/marketplace/finance/reports/transactions?scope=entity&entityIds=${entityId}`}
          />
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-5">
              <Skeleton className="h-40" />
            </div>
          ) : !data?.recentInvoices.length ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No recent invoices.</p>
          ) : (
            <div className="divide-y divide-border/40">
              {data.recentInvoices.slice(0, 10).map((inv, i) => (
                <div key={inv.invoiceId ?? i} className="flex items-center justify-between px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">
                      {inv.contactName ?? inv.invoiceNumber ?? "—"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {fmtDate(inv.date)}
                      {inv.status ? ` · ${inv.status}` : ""}
                    </p>
                  </div>
                  <div className="text-right shrink-0 ml-4">
                    <p className="font-semibold text-foreground">{fmt(inv.total, inv.currencyCode)}</p>
                    {inv.amountDue > 0 && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400">
                        Due {fmt(inv.amountDue, inv.currencyCode)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Bank Transactions */}
      <Card>
        <CardHeader className="border-b border-border/40 py-3 px-5">
          <SectionHeader title="Recent Bank Transactions" />
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="p-5">
              <Skeleton className="h-40" />
            </div>
          ) : !data?.recentBankTransactions.length ? (
            <p className="px-5 py-8 text-center text-sm text-muted-foreground">No recent transactions.</p>
          ) : (
            <div className="divide-y divide-border/40">
              {data.recentBankTransactions.slice(0, 10).map((tx, i) => (
                <div key={tx.bankTransactionId ?? i} className="flex items-center justify-between px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-foreground">
                      {tx.reference ?? tx.contactName ?? "—"}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {fmtDate(tx.date)}
                      {tx.bankAccountName ? ` · ${tx.bankAccountName}` : ""}
                    </p>
                  </div>
                  <p className={cn("shrink-0 ml-4 font-semibold", tx.total < 0 ? "text-red-600 dark:text-red-400" : "text-foreground")}>
                    {fmt(tx.total)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Provenance footer */}
      {!isLoading && data?.resolvedFiles.length ? (
        <ProviderProvenanceFooter files={data.resolvedFiles} />
      ) : null}

      <ManageAccountingFilesModal
        open={manageOpen}
        onClose={() => setManageOpen(false)}
        prefilteredEntityId={entityId}
      />
    </div>
  );
}
