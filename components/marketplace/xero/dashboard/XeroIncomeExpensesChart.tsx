"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { XeroDashboardTrendPoint } from "@/lib/xero-dashboard-types";

type Props = {
  series: XeroDashboardTrendPoint[];
};

function formatCurrency(value: number) {
  if (Math.abs(value) >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `$${(value / 1_000).toFixed(0)}k`;
  return `$${value.toFixed(0)}`;
}

export function XeroIncomeExpensesChart({ series }: Props) {
  if (series.length === 0) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
        No trend data available for the selected period.
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={series} margin={{ top: 4, right: 8, left: 0, bottom: 0 }} barCategoryGap="30%">
        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border) / 0.5)" />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
          tickLine={false}
          axisLine={false}
        />
        <YAxis
          tickFormatter={formatCurrency}
          tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
          tickLine={false}
          axisLine={false}
          width={52}
        />
        <Tooltip
          formatter={(value: number, name: string) => [
            `$${value.toLocaleString()}`,
            name === "income" ? "Income" : name === "expenses" ? "Expenses" : "Net Profit",
          ]}
          contentStyle={{
            borderRadius: "8px",
            border: "1px solid hsl(var(--border) / 0.6)",
            background: "hsl(var(--card))",
            fontSize: 12,
          }}
          cursor={{ fill: "hsl(var(--muted) / 0.4)" }}
        />
        <Legend
          iconType="square"
          iconSize={10}
          formatter={(value) =>
            value === "income" ? "Income" : value === "expenses" ? "Expenses" : "Net Profit"
          }
          wrapperStyle={{ fontSize: 12, paddingTop: 8 }}
        />
        <Bar dataKey="income" fill="#6366F1" radius={[3, 3, 0, 0]} />
        <Bar dataKey="expenses" fill="#F59E0B" radius={[3, 3, 0, 0]} />
        <Bar dataKey="netProfit" fill="#10B981" radius={[3, 3, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  );
}
