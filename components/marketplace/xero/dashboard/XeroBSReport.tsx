"use client";

import * as React from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useIntegrationsQuery } from "@/hooks/use-integrations-catalog";
import {
  useXeroBSReportQuery,
  useXeroDashboardTenantsQuery,
} from "@/hooks/use-xero-dashboard";
import { XeroReportHeader } from "./XeroReportHeader";
import type {
  BSGroupKind,
  BSSection,
  BSTotals,
  XeroBSFilters,
} from "@/lib/xero-dashboard-types";

function fmtSign(n: number | undefined): { text: string; cls: string } {
  const v = n ?? 0;
  if (v === 0) return { text: "—", cls: "text-muted-foreground" };
  return {
    text: v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    cls: v < 0 ? "text-destructive" : "text-foreground",
  };
}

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

function Td({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <td className={cn("px-3 py-1.5 text-right text-sm tabular-nums", className)}>{children}</td>
  );
}

const GROUP_LABELS: Record<string, string> = {
  ASSETS: "Assets",
  LIABILITIES: "Liabilities",
  EQUITY: "Equity",
  OTHER: "Other",
};

function GroupHeader({ group }: { group: BSGroupKind }) {
  return (
    <tr className="bg-[#6366F1]/5 border-t-2 border-[#6366F1]/20">
      <td className="px-3 py-2 text-xs font-bold uppercase tracking-widest text-[#6366F1]" colSpan={99}>
        {GROUP_LABELS[group ?? "OTHER"] ?? group ?? "—"}
      </td>
    </tr>
  );
}

function SectionBlock({
  section,
  columns,
}: {
  section: BSSection;
  columns: { index: number; label: string }[];
}) {
  const [expanded, setExpanded] = React.useState(true);
  const [expandedRows, setExpandedRows] = React.useState<Set<number>>(new Set());
  const isGroupTotal = section.role === "GROUP_TOTAL";

  function toggleRow(i: number) {
    setExpandedRows((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }

  if (isGroupTotal) {
    return (
      <tr className="border-t-2 border-border/60 bg-muted/20">
        <td className="px-3 py-2 text-sm font-bold text-foreground">{section.title}</td>
        {columns.map((col) => {
          const { text, cls } = fmtSign(section.total[col.index]);
          return (
            <Td key={col.index} className={cn("font-bold", cls)}>
              {text}
            </Td>
          );
        })}
      </tr>
    );
  }

  return (
    <>
      <tr
        className="cursor-pointer select-none border-t border-border/40 bg-muted/5 hover:bg-muted/10"
        onClick={() => setExpanded((e) => !e)}
      >
        <td className="px-3 py-2" colSpan={columns.length + 1}>
          <div className="flex items-center gap-1.5">
            {expanded ? (
              <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />
            ) : (
              <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
            )}
            <span className="text-sm font-medium text-muted-foreground">{section.title}</span>
          </div>
        </td>
      </tr>

      {expanded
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
                          <ChevronDown className="size-3 text-muted-foreground" />
                        ) : (
                          <ChevronRight className="size-3 text-muted-foreground" />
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
                {hasMultiTenant && isRowExpanded
                  ? li.perTenant.map((pt) => (
                      <tr key={pt.tenantId} className="border-t border-border/10 bg-muted/5">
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

      <tr className="border-t border-border/40 bg-muted/10">
        <td className="px-3 py-2 text-sm font-semibold text-foreground">
          Total {section.title}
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

function PerTenantTable({
  perTenantSummary,
  columns,
}: {
  perTenantSummary: { tenantId: string; tenantName: string; totals: BSTotals }[];
  columns: { index: number; label: string }[];
}) {
  if (perTenantSummary.length <= 1) return null;
  const rows: { label: string; key: keyof BSTotals }[] = [
    { label: "Total Assets", key: "totalAssets" },
    { label: "Total Liabilities", key: "totalLiabilities" },
    { label: "Total Equity", key: "totalEquity" },
    { label: "Net Assets", key: "netAssets" },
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

// ─── Group sections together ─────────────────────────────────────────────────

function groupSections(
  sections: BSSection[],
): Array<{ group: BSGroupKind; sections: BSSection[] }> {
  const map = new Map<string, { group: BSGroupKind; sections: BSSection[] }>();
  const order: string[] = [];
  for (const sec of sections) {
    const key = sec.group ?? "OTHER";
    if (!map.has(key)) {
      map.set(key, { group: sec.group, sections: [] });
      order.push(key);
    }
    map.get(key)!.sections.push(sec);
  }
  return order.map((k) => map.get(k)!);
}

// ─── Main component ───────────────────────────────────────────────────────────

export function XeroBSReport() {
  const { data: connections = [] } = useIntegrationsQuery();
  const xeroConn = connections.find((c) => c.provider === "XERO");
  const connected = Boolean(xeroConn);

  const { data: tenants = [] } = useXeroDashboardTenantsQuery(connected);
  const [selectedTenantIds, setSelectedTenantIds] = React.useState<string[]>([]);
  const [date, setDate] = React.useState("");
  const [periods, setPeriods] = React.useState(0);
  const [timeframe, setTimeframe] = React.useState<"MONTH" | "QUARTER" | "YEAR">("MONTH");
  const [paymentsOnly, setPaymentsOnly] = React.useState(false);

  const filters: XeroBSFilters = {
    tenantIds: selectedTenantIds.length > 0 ? selectedTenantIds : undefined,
    date: date || undefined,
    periods: periods > 0 ? periods : undefined,
    timeframe: periods > 0 ? timeframe : undefined,
    paymentsOnly: paymentsOnly || undefined,
  };

  const { data, isLoading, isError, isFetching, refetch } = useXeroBSReportQuery(filters, {
    enabled: connected,
  });

  const columns = data?.columns ?? [];
  const grouped = React.useMemo(() => groupSections(data?.sections ?? []), [data?.sections]);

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
        title="Balance Sheet"
        tenants={tenants}
        selectedTenantIds={selectedTenantIds}
        onTenantsChange={setSelectedTenantIds}
        dateMode="single"
        date={date}
        onDateChange={setDate}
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
            { label: "Total Assets", val: data.totals.totalAssets[0] },
            { label: "Total Liabilities", val: data.totals.totalLiabilities[0] },
            { label: "Total Equity", val: data.totals.totalEquity[0] },
            { label: "Net Assets", val: data.totals.netAssets[0] },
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
              {Array.from({ length: 10 }).map((_, i) => (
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
                {grouped.map(({ group, sections }) => (
                  <React.Fragment key={group ?? "OTHER"}>
                    <GroupHeader group={group} />
                    {sections.map((sec, i) => (
                      <SectionBlock
                        key={`${group}-${sec.subgroup}-${i}`}
                        section={sec}
                        columns={columns}
                      />
                    ))}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          ) : null}
        </CardContent>
      </Card>

      {data ? (
        <PerTenantTable perTenantSummary={data.perTenantSummary} columns={columns} />
      ) : null}

      {data ? (
        <p className="text-center text-xs text-muted-foreground">
          {data.basis === "CASH" ? "Cash basis" : "Accrual basis"} · As at {data.asOfDate} ·{" "}
          {data.tenantsIncluded.length} organisation{data.tenantsIncluded.length > 1 ? "s" : ""} ·{" "}
          Generated {new Date(data.generatedAt).toLocaleTimeString()}
        </p>
      ) : null}
    </div>
  );
}
