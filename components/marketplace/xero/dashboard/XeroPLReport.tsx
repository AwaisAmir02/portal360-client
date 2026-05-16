"use client";

import * as React from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useIntegrationsQuery } from "@/hooks/use-integrations-catalog";
import {
  useXeroDashboardTenantsQuery,
  useXeroPLReportQuery,
} from "@/hooks/use-xero-dashboard";
import { XeroReportHeader } from "./XeroReportHeader";
import type { PLSection, PLSectionKind, PLTotals, XeroPLFilters } from "@/lib/xero-dashboard-types";

// ─── Formatting ───────────────────────────────────────────────────────────────

function fmt(n: number | undefined): string {
  const v = n ?? 0;
  if (v === 0) return "—";
  return v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function fmtSign(n: number | undefined): { text: string; cls: string } {
  const v = n ?? 0;
  if (v === 0) return { text: "—", cls: "text-muted-foreground" };
  const text = v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return { text, cls: v < 0 ? "text-destructive" : "text-foreground" };
}

// ─── Section metadata ─────────────────────────────────────────────────────────

const SECTION_ORDER: PLSectionKind[] = [
  "INCOME",
  "COST_OF_SALES",
  "GROSS_PROFIT",
  "OPERATING_EXPENSES",
  "NET_PROFIT",
  "OTHER",
];

function sectionRank(kind: PLSectionKind): number {
  return SECTION_ORDER.indexOf(kind);
}

function isSummarySection(kind: PLSectionKind): boolean {
  return kind === "GROSS_PROFIT" || kind === "NET_PROFIT";
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <th
      className={cn(
        "px-3 py-2 text-right text-[11px] font-semibold uppercase tracking-wide text-muted-foreground",
        className,
      )}
    >
      {children}
    </th>
  );
}

function Td({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <td className={cn("px-3 py-1.5 text-right text-sm tabular-nums", className)}>{children}</td>
  );
}

function SectionBlock({
  section,
  columns,
  colCount,
}: {
  section: PLSection;
  columns: { index: number; label: string }[];
  colCount: number;
}) {
  const [expanded, setExpanded] = React.useState(true);
  const [expandedRows, setExpandedRows] = React.useState<Set<number>>(new Set());
  const isSummary = isSummarySection(section.kind);

  function toggleRow(i: number) {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  return (
    <>
      {/* Section header */}
      <tr
        className={cn(
          "cursor-pointer select-none border-t border-border/40",
          isSummary ? "bg-muted/20" : "bg-muted/5",
        )}
        onClick={() => setExpanded((e) => !e)}
      >
        <td className="px-3 py-2" colSpan={colCount + 1}>
          <div className="flex items-center gap-1.5">
            {isSummary ? null : (
              expanded ? (
                <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
              )
            )}
            <span
              className={cn(
                "text-sm font-semibold",
                isSummary ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {section.title}
            </span>
          </div>
        </td>
      </tr>

      {/* Line items */}
      {!isSummary && expanded
        ? section.lineItems.map((li, idx) => {
            const isRowExpanded = expandedRows.has(idx);
            const hasMultiTenant = li.perTenant.length > 1;
            return (
              <React.Fragment key={`${li.label}-${idx}`}>
                <tr
                  className={cn(
                    "border-t border-border/20 hover:bg-muted/10",
                    hasMultiTenant && "cursor-pointer",
                  )}
                  onClick={() => hasMultiTenant && toggleRow(idx)}
                >
                  <td className="px-3 py-1.5 pl-8 text-sm text-foreground">
                    <span className="flex items-center gap-1">
                      {hasMultiTenant ? (
                        isRowExpanded ? (
                          <ChevronDown className="size-3 shrink-0 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="size-3 shrink-0 text-muted-foreground" />
                        )
                      ) : null}
                      {li.label}
                    </span>
                  </td>
                  {columns.map((col) => {
                    const { text, cls } = fmtSign(li.values[col.index]);
                    return (
                      <Td key={col.index} className={cls}>
                        {text}
                      </Td>
                    );
                  })}
                </tr>
                {/* Per-tenant breakdown */}
                {hasMultiTenant && isRowExpanded
                  ? li.perTenant.map((pt) => (
                      <tr
                        key={pt.tenantId}
                        className="border-t border-border/10 bg-muted/5"
                      >
                        <td className="px-3 py-1 pl-14 text-xs text-muted-foreground">
                          {pt.tenantName}
                        </td>
                        {columns.map((col) => {
                          const { text, cls } = fmtSign(pt.values[col.index]);
                          return (
                            <Td key={col.index} className={cn("text-xs", cls)}>
                              {text}
                            </Td>
                          );
                        })}
                      </tr>
                    ))
                  : null}
              </React.Fragment>
            );
          })
        : null}

      {/* Section total */}
      <tr
        className={cn(
          "border-t border-border/40",
          isSummary ? "bg-muted/20" : "bg-muted/10",
        )}
      >
        <td className="px-3 py-2 text-sm font-semibold text-foreground">
          {isSummary ? section.title : `Total ${section.title}`}
        </td>
        {columns.map((col) => {
          const { text, cls } = fmtSign(section.total[col.index]);
          return (
            <Td key={col.index} className={cn("font-semibold", cls)}>
              {text}
            </Td>
          );
        })}
      </tr>
    </>
  );
}

// ─── Per-tenant summary table ─────────────────────────────────────────────────

function PerTenantTable({
  perTenantSummary,
  columns,
}: {
  perTenantSummary: { tenantId: string; tenantName: string; totals: PLTotals }[];
  columns: { index: number; label: string }[];
}) {
  if (perTenantSummary.length <= 1) return null;

  const rows: { label: string; key: keyof PLTotals }[] = [
    { label: "Total Income", key: "income" },
    { label: "Cost of Sales", key: "costOfSales" },
    { label: "Gross Profit", key: "grossProfit" },
    { label: "Operating Expenses", key: "operatingExpenses" },
    { label: "Net Profit", key: "netProfit" },
  ];

  return (
    <Card>
      <CardHeader className="border-b border-border/40">
        <CardTitle className="text-sm font-semibold">Per-organisation contribution</CardTitle>
      </CardHeader>
      <CardContent className="overflow-auto p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border/40 bg-muted/10">
              <Th className="text-left">Organisation</Th>
              {rows.map((r) => (
                <Th key={r.key}>{r.label}</Th>
              ))}
            </tr>
          </thead>
          <tbody>
            {perTenantSummary.map((t) => (
              <tr key={t.tenantId} className="border-t border-border/20 hover:bg-muted/5">
                <td className="px-3 py-2 text-sm font-medium text-foreground">{t.tenantName}</td>
                {rows.map((r) => {
                  const val = t.totals[r.key][columns[0]?.index ?? 0] ?? 0;
                  const { text, cls } = fmtSign(val);
                  return (
                    <Td key={r.key} className={cls}>
                      {text}
                    </Td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function XeroPLReport() {
  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const connected = Boolean(xeroConn);

  const { data: tenants = [] } = useXeroDashboardTenantsQuery(connected);
  const [selectedTenantIds, setSelectedTenantIds] = React.useState<string[]>([]);
  const [fromDate, setFromDate] = React.useState("");
  const [toDate, setToDate] = React.useState("");
  const [periods, setPeriods] = React.useState(0);
  const [timeframe, setTimeframe] = React.useState<"MONTH" | "QUARTER" | "YEAR">("MONTH");
  const [paymentsOnly, setPaymentsOnly] = React.useState(false);

  const filters: XeroPLFilters = {
    tenantIds: selectedTenantIds.length > 0 ? selectedTenantIds : undefined,
    fromDate: fromDate || undefined,
    toDate: toDate || undefined,
    periods: periods > 0 ? periods : undefined,
    timeframe: periods > 0 ? timeframe : undefined,
    paymentsOnly: paymentsOnly || undefined,
  };

  const { data, isLoading, isError, isFetching, refetch } = useXeroPLReportQuery(filters, {
    enabled: connected,
  });

  const sortedSections = React.useMemo(() => {
    if (!data?.sections) return [];
    return [...data.sections].sort((a, b) => sectionRank(a.kind) - sectionRank(b.kind));
  }, [data?.sections]);

  const columns = data?.columns ?? [];
  const colCount = columns.length;

  if (!connected) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card p-8 text-center shadow-sm">
        <p className="text-sm text-muted-foreground">Connect Xero to view reports.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <XeroReportHeader
        title="Profit & Loss"
        tenants={tenants}
        selectedTenantIds={selectedTenantIds}
        onTenantsChange={setSelectedTenantIds}
        dateMode="range"
        fromDate={fromDate}
        toDate={toDate}
        onFromDateChange={setFromDate}
        onToDateChange={setToDate}
        periods={periods}
        onPeriodsChange={setPeriods}
        timeframe={timeframe}
        onTimeframeChange={setTimeframe}
        paymentsOnly={paymentsOnly}
        onPaymentsOnlyChange={setPaymentsOnly}
        isFetching={isFetching}
        onRefresh={() => void refetch()}
      />

      {isError ? (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          Failed to load report. Xero may be temporarily unavailable.
        </div>
      ) : null}

      {/* KPI strip */}
      {data ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "Total Income", val: data.totals.income[0] },
            { label: "Gross Profit", val: data.totals.grossProfit[0] },
            { label: "Operating Expenses", val: data.totals.operatingExpenses[0] },
            { label: "Net Profit", val: data.totals.netProfit[0] },
          ].map((kpi) => {
            const { text, cls } = fmtSign(kpi.val);
            return (
              <div
                key={kpi.label}
                className="rounded-xl border border-border/60 bg-muted/10 px-4 py-3 text-center"
              >
                <p className={cn("text-xl font-bold", cls)}>{text}</p>
                <p className="mt-0.5 text-xs text-muted-foreground">{kpi.label}</p>
              </div>
            );
          })}
        </div>
      ) : isLoading ? (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-16 animate-pulse rounded-xl bg-muted/40" />
          ))}
        </div>
      ) : null}

      {/* Statement table */}
      <Card>
        <CardContent className="overflow-auto p-0">
          {isLoading ? (
            <div className="space-y-2 p-4">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="h-8 animate-pulse rounded-lg bg-muted/40" />
              ))}
            </div>
          ) : data ? (
            <table className="w-full">
              <thead>
                <tr className="border-b border-border/60 bg-muted/10">
                  <Th className="text-left font-semibold">Account</Th>
                  {columns.map((col) => (
                    <Th key={col.index}>{col.label}</Th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sortedSections.map((section) => (
                  <SectionBlock
                    key={section.kind === "OTHER" ? section.title : section.kind}
                    section={section}
                    columns={columns}
                    colCount={colCount}
                  />
                ))}
              </tbody>
            </table>
          ) : null}
        </CardContent>
      </Card>

      {/* Per-tenant breakdown */}
      {data ? (
        <PerTenantTable perTenantSummary={data.perTenantSummary} columns={columns} />
      ) : null}

      {data ? (
        <p className="text-center text-xs text-muted-foreground">
          {data.basis === "CASH" ? "Cash basis" : "Accrual basis"} ·{" "}
          {data.window.from} to {data.window.to} ·{" "}
          {data.tenantsIncluded.length} organisation{data.tenantsIncluded.length > 1 ? "s" : ""} ·{" "}
          Generated {new Date(data.generatedAt).toLocaleTimeString()}
        </p>
      ) : null}
    </div>
  );
}
