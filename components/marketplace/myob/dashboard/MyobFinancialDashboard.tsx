"use client";

import * as React from "react";
import Link from "next/link";
import { AlertTriangle, ExternalLink, RefreshCw, Star, ArrowUpRight, TrendingUp, DollarSign } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import {
  ComposedChart,
  Bar,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip as ChartTooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  useMyobDashboardQuery,
  useMyobDashboardHealthQuery,
  useMyobDashboardRefreshMutation,
  useMyobCompaniesQuery,
  useMyobRecentTransactionsQuery,
  type MYOBTrendSeries,
  type MYOBCompany,
} from "@/hooks/use-myob-dashboard";
import { MarketplaceProviderLogo } from "@/components/marketplace/MarketplaceProviderLogo";

// ─── Format Helpers ──────────────────────────────────────────────────────────

function fmt(n: number | undefined | null): string {
  const v = n ?? 0;
  return new Intl.NumberFormat("en-AU", {
    style: "currency",
    currency: "AUD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(v);
}

function formatCurrencyAbbreviation(value: number) {
  const prefix = "$";
  if (Math.abs(value) >= 1_000_000) return `${prefix}${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${prefix}${(value / 1_000).toFixed(0)}k`;
  return `${prefix}${value.toFixed(0)}`;
}

function formatXAxis(label: string) {
  if (!label) return "";
  const parts = label.split("-");
  if (parts.length < 2) return label;
  const year = parts[0].slice(-2);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const monthIdx = parseInt(parts[1], 10) - 1;
  if (monthIdx >= 0 && monthIdx < 12) {
    return `${months[monthIdx]} ${year}`;
  }
  return label;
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
  return new Date(iso).toLocaleDateString("en-AU", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

// ─── Sub-Components ──────────────────────────────────────────────────────────

function KpiCard({
  label,
  value,
  sub,
  colorClass,
}: {
  label: string;
  value: string;
  sub?: string;
  colorClass?: string;
}) {
  return (
    <Card className="overflow-hidden border-border/50 transition hover:shadow-md dark:border-white/5">
      <CardHeader className="pb-2">
        <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <p className={cn("text-2xl font-bold tracking-tight", colorClass ?? "text-foreground")}>{value}</p>
        {sub ? <p className="mt-1 text-xs text-muted-foreground">{sub}</p> : null}
      </CardContent>
    </Card>
  );
}

function CountBadge({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl border border-border/50 bg-muted/10 px-4 py-3.5 text-center transition hover:bg-muted/15 dark:border-white/5">
      <p className="text-xl font-bold text-foreground">{typeof value === "number" ? value.toLocaleString() : value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

function SectionHeader({ title }: { title: string }) {
  return (
    <div className="flex items-center justify-between">
      <p className="text-sm font-semibold text-foreground tracking-wide">{title}</p>
    </div>
  );
}

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-xl bg-muted/50", className)} />;
}

// ─── MYOB Reconnect Banner ───────────────────────────────────────────────────

function MYOBReconnectBanner(props: {
  primaryStatus: "connected" | "needs_reauth" | "disconnected";
  cacheOnly: boolean;
  primaryTenantName?: string | null;
  lastSyncAt?: string | null;
}) {
  const { primaryStatus, cacheOnly, primaryTenantName, lastSyncAt } = props;
  if (primaryStatus !== "needs_reauth" && primaryStatus !== "disconnected") return null;

  const title =
    primaryStatus === "disconnected"
      ? "Primary MYOB company disconnected"
      : "Primary MYOB connection needs reconnection";
  const detail =
    primaryStatus === "disconnected"
      ? `${primaryTenantName ?? "Your primary MYOB company file"} is no longer connected. Reconnect to resume syncs.`
      : `The connection to ${primaryTenantName ?? "your primary MYOB company file"} has expired and needs to be re-authorised.`;

  return (
    <div
      role="alert"
      className="flex flex-wrap items-start gap-3.5 rounded-xl border border-amber-500/30 bg-amber-500/8 px-4.5 py-4 dark:border-amber-500/20 dark:bg-amber-500/12"
    >
      <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-600 dark:text-amber-400" />
      <div className="min-w-0 flex-1 space-y-1">
        <p className="text-sm font-semibold text-amber-900 dark:text-amber-200">{title}</p>
        <p className="text-xs leading-relaxed text-amber-800/90 dark:text-amber-200/80">
          {detail}
          {cacheOnly ? (
            <>
              {" "}
              <span className="inline-flex items-center gap-1 font-semibold text-amber-950 dark:text-amber-200">
                <RefreshCw className="size-3" />
                Showing cached data
              </span>
              {lastSyncAt ? ` from ${formatRelativeTime(lastSyncAt)}.` : "."}
            </>
          ) : null}
        </p>
      </div>
      <Link
        href="/marketplace"
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-700"
      >
        Reconnect <MarketplaceProviderLogo id="MYOB" size={16} className="bg-transparent border-none shadow-none p-0" />
        <ExternalLink className="size-3" />
      </Link>
    </div>
  );
}

// ─── Multi-Select Filter Component ───────────────────────────────────────────

function MYOBOrgSelect({
  companies,
  selected,
  onChange,
  disabled,
}: {
  companies: MYOBCompany[];
  selected: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const [search, setSearch] = React.useState("");
  const ref = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const activeCompanies = companies.filter((c) => !c.isIgnored);
  const filtered = activeCompanies.filter((c) => {
    const name = c.companyFileName ?? "Unknown Company File";
    return name.toLowerCase().includes(search.toLowerCase());
  });

  const label =
    selected.length === 0
      ? "All company files"
      : selected.length === 1
        ? (companies.find((c) => c.companyFileId === selected[0])?.companyFileName || "1 company file")
        : `${selected.length} company files`;

  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  }

  return (
    <div ref={ref} className="relative w-64">
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-lg border border-border/60 bg-background px-3 py-2 text-sm text-foreground shadow-sm transition",
          "hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          disabled && "cursor-not-allowed opacity-50",
        )}
      >
        <span className="truncate">{label}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-180")} />
      </button>

      {open ? (
        <div className="absolute left-0 top-full z-50 mt-1 w-full rounded-xl border border-border/60 bg-card shadow-xl">
          <div className="flex items-center gap-1 border-b border-border/40 px-3 py-2">
            <input
              autoFocus
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search..."
              className="flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            />
            {search ? (
              <button type="button" onClick={() => setSearch("")}>
                <X className="size-3.5 text-muted-foreground" />
              </button>
            ) : null}
          </div>
          <div className="max-h-56 overflow-y-auto py-1">
            {filtered.length === 0 ? (
              <p className="px-3 py-2 text-xs text-muted-foreground">No company files found</p>
            ) : (
              filtered.map((c) => (
                <button
                  key={c.companyFileId}
                  type="button"
                  onClick={() => toggle(c.companyFileId)}
                  className={cn(
                    "flex w-full items-center gap-2 px-3 py-2 text-sm transition hover:bg-muted",
                    selected.includes(c.companyFileId) && "font-medium text-[#6A1B9A]",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded border border-border/60",
                      selected.includes(c.companyFileId) && "border-[#6A1B9A] bg-[#6A1B9A]",
                    )}
                  >
                    {selected.includes(c.companyFileId) ? (
                      <svg viewBox="0 0 10 10" className="size-2.5 text-white" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="1.5,5 4,8 8.5,2" />
                      </svg>
                    ) : null}
                  </span>
                  <span className="truncate">{c.companyFileName ?? "Unknown Company File"}</span>
                </button>
              ))
            )}
          </div>
          {selected.length > 0 ? (
            <div className="border-t border-border/40 px-3 py-2">
              <button
                type="button"
                onClick={() => onChange([])}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Clear selection (show all)
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function ChevronDown({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="m6 9 6 6 6-6"/>
    </svg>
  );
}

function X({ className }: { className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M18 6 6 18"/><path d="m6 6 12 12"/>
    </svg>
  );
}

// ─── Composed Income & Expenses Trend Chart ───────────────────────────────────

function MYOBComposedTrendChart({ series }: { series: MYOBTrendSeries[] }) {
  if (series.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
        No trend data available for the selected company files.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <ComposedChart data={series} margin={{ top: 8, right: 8, left: -10, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border) / 0.5)" />
        <XAxis
          dataKey="label"
          tickFormatter={formatXAxis}
          tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          tickFormatter={formatCurrencyAbbreviation}
          tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
          tickLine={false}
          axisLine={false}
          width={58}
        />
        <CustomTooltip />
        <Legend
          iconType="circle"
          iconSize={8}
          formatter={(value) =>
            value === "income" ? "Income" : value === "expenses" ? "Expenses" : "Net Profit"
          }
          wrapperStyle={{ fontSize: 12, paddingTop: 12 }}
        />
        <Bar dataKey="income" fill="#6A1B9A" radius={[4, 4, 0, 0]} name="income" />
        <Bar dataKey="expenses" fill="#F59E0B" radius={[4, 4, 0, 0]} name="expenses" />
        <Line type="monotone" dataKey="netProfit" stroke="#10B981" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} name="netProfit" />
      </ComposedChart>
    </ResponsiveContainer>
  );
}

function CustomTooltip({ active, payload, label }: any) {
  if (active && payload && payload.length) {
    return (
      <div className="rounded-xl border border-border/70 bg-card p-3 shadow-xl text-xs space-y-1.5">
        <p className="font-bold text-foreground">Period: {formatXAxis(label)}</p>
        {payload.map((p: any, idx: number) => {
          const name = p.name === "income" ? "Income" : p.name === "expenses" ? "Expenses" : "Net Profit";
          const color = p.color;
          return (
            <div key={idx} className="flex items-center gap-4 justify-between">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <span className="size-2 rounded-full" style={{ backgroundColor: color }} />
                {name}
              </span>
              <span className="font-bold text-foreground">{fmt(p.value)}</span>
            </div>
          );
        })}
      </div>
    );
  }
  return null;
}

// ─── Main MYOB Financial Dashboard ───────────────────────────────────────────

export function MyobFinancialDashboard() {
  const { data: companies = [], refetch: refetchCompanies } = useMyobCompaniesQuery();
  const [selectedTenantIds, setSelectedTenantIds] = React.useState<string[]>([]);
  const userTouchedRef = React.useRef(false);

  const activeCompanies = companies.filter((c) => !c.isIgnored);
  const primaryCompany = activeCompanies.find((c) => c.isPrimary);
  const primaryCompanyFileId = primaryCompany?.companyFileId ?? null;

  React.useEffect(() => {
    if (!primaryCompanyFileId) return;
    if (!userTouchedRef.current && selectedTenantIds.length === 0) {
      setSelectedTenantIds([primaryCompanyFileId]);
    }
  }, [primaryCompanyFileId, selectedTenantIds]);

  const handleTenantChange = React.useCallback((ids: string[]) => {
    userTouchedRef.current = true;
    setSelectedTenantIds(ids);
  }, []);

  const filters = {
    tenantIds: selectedTenantIds.length > 0 ? selectedTenantIds : undefined,
  } as any;

  const { data, isLoading, isError, isFetching, refetch: refetchDashboard } = useMyobDashboardQuery(filters);
  const { data: healthData, refetch: refetchHealth } = useMyobDashboardHealthQuery();
  const refresh = useMyobDashboardRefreshMutation();

  const { data: recentTransactions = [], isLoading: txLoading } = useMyobRecentTransactionsQuery(selectedTenantIds, 20);

  // Active sync polling: check every 5s up to 60s
  React.useEffect(() => {
    const timer = setInterval(() => {
      void refetchHealth();
      void refetchDashboard();
      void refetchCompanies();
    }, 5000);
    const timeout = setTimeout(() => clearInterval(timer), 60000);
    return () => {
      clearInterval(timer);
      clearTimeout(timeout);
    };
  }, [refetchHealth, refetchDashboard, refetchCompanies]);

  const isRefreshing = isFetching || refresh.isPending;
  const showReconnectBanner = data && (data.primaryStatus === "needs_reauth" || data.primaryStatus === "disconnected");

  return (
    <div className="space-y-6">
      {/* Reconnect Banner */}
      {showReconnectBanner && (
        <MYOBReconnectBanner
          primaryStatus={data.primaryStatus}
          cacheOnly={data.cacheOnly}
          primaryTenantName={primaryCompany?.companyFileName ?? data.tenantsIncluded[0]?.tenantName}
          lastSyncAt={healthData?.lastSyncAt}
        />
      )}

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-card border border-border/40 p-4 rounded-2xl dark:border-white/5 shadow-sm">
        <div className="flex items-center gap-3">
          <MarketplaceProviderLogo id="MYOB" size={32} />
          <MYOBOrgSelect
            companies={companies}
            selected={selectedTenantIds}
            onChange={handleTenantChange}
            disabled={activeCompanies.length === 0}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isRefreshing}
          onClick={() => refresh.mutate(filters)}
          className="gap-2 rounded-xl text-xs font-semibold"
        >
          <RefreshCw className={cn("size-3.5", isRefreshing && "animate-spin")} />
          Sync financials
        </Button>
      </div>

      {isError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4.5 py-3.5 text-xs text-destructive">
          Failed to load MYOB dashboard data. MYOB may be syncing or temporarily unavailable.
        </div>
      )}

      {/* KPI Cards Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isLoading ? (
          Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-28" />)
        ) : (
          <>
            <KpiCard
              label="Cash & Bank"
              value={fmt(data?.summary.cashAndBank)}
              sub="Total balance across linked accounts"
              colorClass="text-blue-600 dark:text-blue-400"
            />
            <KpiCard
              label="Total Income (YTD)"
              value={fmt(data?.summary.totalIncome)}
              sub="Year-to-date total earnings"
              colorClass="text-emerald-600 dark:text-emerald-400"
            />
            <KpiCard
              label="Total Expenses"
              value={fmt(data?.summary.totalExpenses)}
              sub="YTD operational cost"
              colorClass="text-amber-600 dark:text-amber-400"
            />
            <KpiCard
              label="Net Profit"
              value={fmt(data?.summary.netProfit)}
              sub={
                data?.profitAndLoss.profitMarginPct !== undefined
                  ? `${data.profitAndLoss.profitMarginPct.toFixed(1)}% profit margin`
                  : "Earnings after all expenses"
              }
              colorClass={
                (data?.summary.netProfit ?? 0) >= 0
                  ? "text-teal-600 dark:text-teal-400"
                  : "text-rose-600 dark:text-rose-400"
              }
            />
          </>
        )}
      </div>

      {/* Balance Sheet + P&L Segment */}
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="border-border/50 dark:border-white/5 rounded-2xl overflow-hidden">
          <CardHeader className="border-b border-border/40 bg-muted/5 py-4">
            <SectionHeader title="Balance Sheet Summary" />
          </CardHeader>
          <CardContent className="pt-5">
            {isLoading ? (
              <div className="space-y-3.5">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/5" />
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Assets</span>
                  <span className="font-semibold text-foreground">{fmt(data?.balanceSheet.totalAssets)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Liabilities</span>
                  <span className="font-semibold text-foreground">{fmt(data?.balanceSheet.totalLiabilities)}</span>
                </div>
                <div className="flex justify-between border-t border-border/40 pt-3 mt-1">
                  <span className="font-bold text-foreground">Equity</span>
                  <span className="font-extrabold text-[#6A1B9A]">{fmt(data?.balanceSheet.equity)}</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/50 dark:border-white/5 rounded-2xl overflow-hidden">
          <CardHeader className="border-b border-border/40 bg-muted/5 py-4">
            <SectionHeader title="Profit & Loss Summary" />
          </CardHeader>
          <CardContent className="pt-5">
            {isLoading ? (
              <div className="space-y-3.5">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-4/5" />
              </div>
            ) : (
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Income</span>
                  <span className="font-semibold text-foreground">{fmt(data?.profitAndLoss.totalIncome)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Expenses</span>
                  <span className="font-semibold text-foreground">{fmt(data?.profitAndLoss.totalExpenses)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gross Profit</span>
                  <span className="font-semibold text-foreground">{fmt(data?.profitAndLoss.grossProfit)}</span>
                </div>
                <div className="flex justify-between border-t border-border/40 pt-3 mt-1">
                  <span className="font-bold text-foreground">Net Profit</span>
                  <span className={cn("font-extrabold", (data?.profitAndLoss.netProfit ?? 0) >= 0 ? "text-teal-600 dark:text-teal-400" : "text-rose-600 dark:text-rose-400")}>
                    {fmt(data?.profitAndLoss.netProfit)}
                  </span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Sync Badges Row */}
      {isLoading ? (
        <Skeleton className="h-20" />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <CountBadge label="Customers" value={data?.counts.customers ?? 0} />
          <CountBadge label="Vendors" value={data?.counts.vendors ?? 0} />
          <CountBadge label="Accounts Receivable" value={fmt(data?.counts.accountsReceivable)} />
          <CountBadge label="Accounts Payable" value={fmt(data?.counts.accountsPayable)} />
        </div>
      )}

      {/* Trend chart + Recent Invoices Table */}
      <div className="grid gap-5 lg:grid-cols-[1fr_380px]">
        <Card className="border-border/50 dark:border-white/5 rounded-2xl overflow-hidden">
          <CardHeader className="border-b border-border/40 bg-muted/5 py-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="size-4 text-[#6A1B9A]" />
              <SectionHeader title="Income vs Expenses (12 months)" />
            </div>
          </CardHeader>
          <CardContent className="pt-5">
            {isLoading ? (
              <Skeleton className="h-64" />
            ) : (
              <MYOBComposedTrendChart series={data?.trend.series ?? []} />
            )}
          </CardContent>
        </Card>

        <Card className="border-border/50 dark:border-white/5 rounded-2xl overflow-hidden">
          <CardHeader className="border-b border-border/40 bg-muted/5 py-4">
            <SectionHeader title="Recent Invoices" />
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-4 space-y-3">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : !data?.recentInvoices.length ? (
              <p className="p-5 text-sm text-muted-foreground text-center">No recent invoices.</p>
            ) : (
              <div className="divide-y divide-border/40 max-h-[300px] overflow-y-auto">
                {data.recentInvoices.slice(0, 7).map((inv, i) => (
                  <div key={inv.invoiceId ?? i} className="flex items-center justify-between gap-3 p-4 hover:bg-muted/10 transition">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-foreground truncate">{inv.invoiceNumber}</p>
                      <p className="text-[10px] text-muted-foreground truncate mt-0.5">{inv.contactName}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-semibold text-foreground">{fmt(inv.total)}</p>
                      <span className={cn(
                        "mt-1 inline-block rounded-full px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider",
                        inv.status === "PAID"
                          ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                          : inv.status === "OVERDUE"
                            ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                            : "bg-muted text-muted-foreground"
                      )}>
                        {inv.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* MYOB Extra: Recent Transactions Section */}
      <Card className="border-border/50 dark:border-white/5 rounded-2xl overflow-hidden">
        <CardHeader className="border-b border-border/40 bg-muted/5 py-4">
          <div className="flex items-center gap-2">
            <DollarSign className="size-4 text-[#6A1B9A]" />
            <SectionHeader title="Recent Transactions (Spend/Receive Money)" />
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {txLoading ? (
            <div className="p-5 space-y-3">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : !recentTransactions.length ? (
            <p className="p-6 text-sm text-muted-foreground text-center">No spend/receive money transactions recorded.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-foreground border-collapse">
                <thead>
                  <tr className="bg-muted/10 text-xs font-bold text-muted-foreground border-b border-border/40 uppercase tracking-wider">
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Memo</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/40">
                  {recentTransactions.map((tx, idx) => (
                    <tr key={idx} className="hover:bg-muted/5 transition-colors">
                      <td className="px-5 py-3 text-xs">{new Date(tx.date).toLocaleDateString("en-AU")}</td>
                      <td className="px-5 py-3">
                        <span className={cn(
                          "inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider",
                          tx.type === "Receive"
                            ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                            : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
                        )}>
                          {tx.type} Money
                        </span>
                      </td>
                      <td className="px-5 py-3 text-xs truncate max-w-xs text-muted-foreground" title={tx.memo}>{tx.memo ?? "—"}</td>
                      <td className={cn(
                        "px-5 py-3 text-right font-semibold text-xs",
                        tx.type === "Receive" ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"
                      )}>
                        {tx.type === "Receive" ? "+" : "-"}{fmt(tx.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
