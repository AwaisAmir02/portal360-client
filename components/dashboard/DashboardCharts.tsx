"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardPeriod } from "@/lib/dashboard-chart-data";
import {
  deadlinesFromOverview,
  operationalFromOverview,
  pipelineFromOverview,
} from "@/lib/dashboard-from-overview";

function formatSeriesValue(seriesName: string | undefined, v: number) {
  const n = (seriesName || "").toLowerCase();
  if (n.includes("revenue")) {
    if (v >= 1000) return `$${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k`;
    return `$${v.toLocaleString()}`;
  }
  if (v >= 1000) return `${(v / 1000).toFixed(1)}k`;
  return v.toLocaleString();
}

function ChartTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string; stroke?: string }>;
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-border/80 bg-popover/95 px-3 py-2.5 text-xs shadow-xl shadow-black/5 backdrop-blur-md dark:border-white/10 dark:bg-neutral-900/95 dark:shadow-black/30">
      <p className="mb-2 font-semibold tracking-tight text-foreground">{label}</p>
      <ul className="space-y-1.5">
        {payload.map((p) => (
          <li key={String(p.name)} className="flex items-center justify-between gap-6">
            <span className="flex items-center gap-2 text-muted-foreground">
              <span
                className="size-2 shrink-0 rounded-full shadow-sm"
                style={{ background: p.color || p.stroke }}
              />
              {p.name}
            </span>
            <span className="font-medium tabular-nums text-foreground">
              {typeof p.value === "number" ? formatSeriesValue(p.name, p.value) : p.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const chartMotion = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.4, ease: [0.22, 1, 0.36, 1] as const },
};

function yAxisTick(v: number) {
  if (v >= 1000) return `$${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k`;
  return `$${v}`;
}

export function OperationalAreaChart({
  period,
  overview,
}: {
  period: DashboardPeriod;
  overview?: Record<string, unknown> | null;
}) {
  const id = React.useId().replace(/:/g, "");
  const g1 = `rev-${id}`;
  const g2 = `wl-${id}`;
  const data = React.useMemo(
    () => operationalFromOverview(overview ?? undefined),
    [overview],
  );

  return (
    <motion.div key={period} className="h-[280px] w-full min-h-[240px]" {...chartMotion}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 12, left: 4, bottom: 0 }}>
          <defs>
            <linearGradient id={g1} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#6366F1" stopOpacity={0.5} />
              <stop offset="55%" stopColor="#6366F1" stopOpacity={0.12} />
              <stop offset="100%" stopColor="#6366F1" stopOpacity={0} />
            </linearGradient>
            <linearGradient id={g2} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#22c55e" stopOpacity={0.42} />
              <stop offset="55%" stopColor="#22c55e" stopOpacity={0.1} />
              <stop offset="100%" stopColor="#22c55e" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/70" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} dy={4} />
          <YAxis
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickFormatter={yAxisTick}
            width={48}
          />
          <Tooltip content={<ChartTooltip />} cursor={{ stroke: "#6366F1", strokeWidth: 1, strokeDasharray: "4 4" }} />
          <Legend
            verticalAlign="top"
            align="right"
            iconType="circle"
            wrapperStyle={{ fontSize: 11, paddingBottom: 8 }}
            formatter={(value) => value as string}
          />
          <Area
            type="monotone"
            dataKey="revenue"
            name="Revenue"
            stroke="#6366F1"
            strokeWidth={2.5}
            fill={`url(#${g1})`}
            isAnimationActive
            animationDuration={900}
            animationEasing="ease-out"
          />
          <Area
            type="monotone"
            dataKey="workload"
            name="Workload"
            stroke="#22c55e"
            strokeWidth={2.5}
            fill={`url(#${g2})`}
            isAnimationActive
            animationDuration={900}
            animationEasing="ease-out"
          />
        </AreaChart>
      </ResponsiveContainer>
      <p className="mt-2 text-center text-[10px] text-muted-foreground">
        Live preview · <span className="font-semibold text-[#6366F1]">{period}</span> view
      </p>
    </motion.div>
  );
}

export function TaskPipelineBarChart({
  period,
  overview,
}: {
  period: DashboardPeriod;
  overview?: Record<string, unknown> | null;
}) {
  const id = React.useId().replace(/:/g, "");
  const colors = ["#6366F1", "#818cf8", "#a5b4fc", "#6366F1", "#4f46e5", "#8b5cf6", "#7c3aed"];
  const data = React.useMemo(
    () => pipelineFromOverview(overview ?? undefined),
    [overview],
  );

  return (
    <motion.div
      key={period}
      className="h-[200px] w-full"
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }} barCategoryGap="18%">
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/60" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
          <YAxis hide />
          <Tooltip content={<ChartTooltip />} cursor={{ fill: "rgba(99, 102, 241, 0.08)" }} />
          <Bar dataKey="count" name="Tasks" radius={[10, 10, 4, 4]} isAnimationActive animationDuration={750}>
            {data.map((_, i) => (
              <Cell key={`bar-${id}-${i}`} fill={colors[i % colors.length]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </motion.div>
  );
}

export function DeadlinesLineChart({
  period,
  overview,
}: {
  period: DashboardPeriod;
  overview?: Record<string, unknown> | null;
}) {
  const data = React.useMemo(
    () => deadlinesFromOverview(overview ?? undefined),
    [overview],
  );

  return (
    <motion.div
      key={period}
      className="h-[200px] w-full"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.06, duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 12, right: 12, left: 4, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/60" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
          <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} width={28} />
          <Tooltip content={<ChartTooltip />} />
          <Line
            type="monotone"
            dataKey="due"
            name="Due items"
            stroke="#f97316"
            strokeWidth={3}
            dot={{ fill: "#f97316", strokeWidth: 2, stroke: "#fff", r: 5 }}
            activeDot={{ r: 7, strokeWidth: 2, stroke: "#fff" }}
            isAnimationActive
            animationDuration={850}
          />
        </LineChart>
      </ResponsiveContainer>
    </motion.div>
  );
}
