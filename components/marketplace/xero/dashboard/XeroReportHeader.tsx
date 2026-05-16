"use client";

import * as React from "react";
import Link from "next/link";
import { ChevronLeft, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SelectField } from "@/components/ui/select-field";
import { cn } from "@/lib/utils";
import { XeroTenantMultiSelect } from "./XeroTenantMultiSelect";
import type { XeroDashboardTenant } from "@/lib/xero-dashboard-types";

type DateMode = "range" | "single";

type Props = {
  title: string;
  tenants: XeroDashboardTenant[];
  selectedTenantIds: string[];
  onTenantsChange: (ids: string[]) => void;
  dateMode: DateMode;
  /** range mode */
  fromDate?: string;
  toDate?: string;
  onFromDateChange?: (v: string) => void;
  onToDateChange?: (v: string) => void;
  /** single mode */
  date?: string;
  onDateChange?: (v: string) => void;
  periods: number;
  onPeriodsChange: (v: number) => void;
  timeframe: "MONTH" | "QUARTER" | "YEAR";
  onTimeframeChange: (v: "MONTH" | "QUARTER" | "YEAR") => void;
  paymentsOnly: boolean;
  onPaymentsOnlyChange: (v: boolean) => void;
  isFetching: boolean;
  onRefresh: () => void;
};

export function XeroReportHeader({
  title,
  tenants,
  selectedTenantIds,
  onTenantsChange,
  dateMode,
  fromDate,
  toDate,
  onFromDateChange,
  onToDateChange,
  date,
  onDateChange,
  periods,
  onPeriodsChange,
  timeframe,
  onTimeframeChange,
  paymentsOnly,
  onPaymentsOnlyChange,
  isFetching,
  onRefresh,
}: Props) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/marketplace/xero/financial-dashboard"
            className="inline-flex items-center gap-1 text-sm text-[#6366F1] hover:underline"
          >
            <ChevronLeft className="size-4" />
            Dashboard
          </Link>
          <span className="text-muted-foreground">/</span>
          <span className="text-sm font-semibold text-foreground">{title}</span>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={isFetching}
          onClick={onRefresh}
          className="gap-2"
        >
          <RefreshCw className={cn("size-3.5", isFetching && "animate-spin")} />
          Refresh
        </Button>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border/60 bg-muted/10 px-4 py-3">
        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Organisation
          </span>
          <XeroTenantMultiSelect
            tenants={tenants}
            selected={selectedTenantIds}
            onChange={onTenantsChange}
            disabled={tenants.length === 0}
          />
        </div>

        {dateMode === "range" ? (
          <>
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                From
              </span>
              <Input
                type="date"
                value={fromDate ?? ""}
                onChange={(e) => onFromDateChange?.(e.target.value)}
                className="w-36"
              />
            </div>
            <div className="flex flex-col gap-1">
              <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                To
              </span>
              <Input
                type="date"
                value={toDate ?? ""}
                onChange={(e) => onToDateChange?.(e.target.value)}
                className="w-36"
              />
            </div>
          </>
        ) : (
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              As at date
            </span>
            <Input
              type="date"
              value={date ?? ""}
              onChange={(e) => onDateChange?.(e.target.value)}
              className="w-36"
            />
          </div>
        )}

        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Comparison periods
          </span>
          <SelectField
            value={String(periods)}
            onChange={(e) => onPeriodsChange(Number(e.target.value))}
            className="w-20"
          >
            {Array.from({ length: 12 }, (_, i) => (
              <option key={i} value={i}>
                {i === 0 ? "None" : i}
              </option>
            ))}
          </SelectField>
        </div>

        {periods > 0 ? (
          <div className="flex flex-col gap-1">
            <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Period size
            </span>
            <SelectField
              value={timeframe}
              onChange={(e) => onTimeframeChange(e.target.value as "MONTH" | "QUARTER" | "YEAR")}
              className="w-28"
            >
              <option value="MONTH">Month</option>
              <option value="QUARTER">Quarter</option>
              <option value="YEAR">Year</option>
            </SelectField>
          </div>
        ) : null}

        <div className="flex flex-col gap-1">
          <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Basis
          </span>
          <div className="flex rounded-lg border border-border/60 overflow-hidden text-sm">
            <button
              type="button"
              onClick={() => onPaymentsOnlyChange(false)}
              className={cn(
                "px-3 py-1.5 transition",
                !paymentsOnly
                  ? "bg-[#6366F1] text-white"
                  : "bg-background text-muted-foreground hover:bg-muted",
              )}
            >
              Accrual
            </button>
            <button
              type="button"
              onClick={() => onPaymentsOnlyChange(true)}
              className={cn(
                "px-3 py-1.5 transition border-l border-border/60",
                paymentsOnly
                  ? "bg-[#6366F1] text-white"
                  : "bg-background text-muted-foreground hover:bg-muted",
              )}
            >
              Cash
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
