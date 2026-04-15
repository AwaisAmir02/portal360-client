"use client";

import * as React from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardPeriod } from "@/lib/dashboard-chart-data";
import type { ApiTaskRow } from "@/hooks/use-tasks-list";
import { cn } from "@/lib/utils";
import { Activity } from "lucide-react";

const OPTIONS: DashboardPeriod[] = ["Daily", "Weekly", "Monthly", "All"];

type AnalyticsPoint = {
  label: string;
  created: number;
  completed: number;
};

function startOfDay(date: Date) {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function startOfWeek(date: Date) {
  const copy = startOfDay(date);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

function formatDayLabel(date: Date) {
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function formatMonthLabel(date: Date) {
  return date.toLocaleDateString(undefined, { month: "short", year: "2-digit" });
}

function buildBuckets(period: DashboardPeriod, tasks: ApiTaskRow[]): { key: string; date: Date; label: string }[] {
  const now = new Date();

  if (period === "Daily") {
    return Array.from({ length: 7 }, (_, index) => {
      const date = startOfDay(new Date(now));
      date.setDate(date.getDate() - (6 - index));
      return {
        key: date.toISOString().slice(0, 10),
        date,
        label: formatDayLabel(date),
      };
    });
  }

  if (period === "Weekly") {
    return Array.from({ length: 8 }, (_, index) => {
      const date = startOfWeek(new Date(now));
      date.setDate(date.getDate() - (7 * (7 - index)));
      return {
        key: date.toISOString().slice(0, 10),
        date,
        label: formatDayLabel(date),
      };
    });
  }

  if (period === "Monthly") {
    return Array.from({ length: 6 }, (_, index) => {
      const date = startOfMonth(new Date(now.getFullYear(), now.getMonth() - (5 - index), 1));
      return {
        key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`,
        date,
        label: formatMonthLabel(date),
      };
    });
  }

  const allDates = tasks.flatMap((task) => {
    const values = [task.createdAt];
    if (task.status === "COMPLETED") values.push(task.updatedAt);
    return values.map((value) => new Date(value)).filter((date) => !Number.isNaN(date.getTime()));
  });
  const earliest = allDates.length
    ? allDates.reduce((min, current) => (current < min ? current : min))
    : now;
  const start = startOfMonth(earliest);
  const end = startOfMonth(now);
  const buckets: { key: string; date: Date; label: string }[] = [];
  const cursor = new Date(start);

  while (cursor <= end) {
    buckets.push({
      key: `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`,
      date: new Date(cursor),
      label: formatMonthLabel(cursor),
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  return buckets.slice(-12);
}

function bucketKey(period: DashboardPeriod, value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  if (period === "Daily") return startOfDay(date).toISOString().slice(0, 10);
  if (period === "Weekly") return startOfWeek(date).toISOString().slice(0, 10);

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function buildAnalyticsSeries(tasks: ApiTaskRow[], period: DashboardPeriod): AnalyticsPoint[] {
  const buckets = buildBuckets(period, tasks);
  const map = new Map<string, AnalyticsPoint>(
    buckets.map((bucket) => [
      bucket.key,
      { label: bucket.label, created: 0, completed: 0 },
    ]),
  );

  for (const task of tasks) {
    const createdKey = bucketKey(period, task.createdAt);
    if (createdKey && map.has(createdKey)) {
      map.get(createdKey)!.created += 1;
    }

    if (task.status === "COMPLETED") {
      const completedKey = bucketKey(period, task.updatedAt);
      if (completedKey && map.has(completedKey)) {
        map.get(completedKey)!.completed += 1;
      }
    }
  }

  return buckets.map((bucket) => map.get(bucket.key) ?? { label: bucket.label, created: 0, completed: 0 });
}

export function SegmentedTaskPeriodChart({
  period,
  onPeriodChange,
  tasks,
}: {
  period: DashboardPeriod;
  onPeriodChange: (p: DashboardPeriod) => void;
  tasks: ApiTaskRow[];
}) {
  const data = React.useMemo(() => buildAnalyticsSeries(tasks, period), [tasks, period]);
  const hasData = data.some((point) => point.created > 0 || point.completed > 0);

  return (
    <div className="rounded-2xl border border-border/60 bg-white/95 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/95">
      <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <div className="flex size-9 items-center justify-center rounded-xl bg-[#6366F1]/10 text-[#6366F1]">
            <Activity className="size-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground dark:text-white">Throughput trend</p>
            <p className="text-xs text-muted-foreground">Created vs completed tasks over time.</p>
          </div>
        </div>
        <div className="inline-flex flex-wrap rounded-xl border border-border/80 bg-muted/40 p-1 dark:border-white/10 dark:bg-white/5">
          {OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onPeriodChange(opt)}
              className={cn(
                "rounded-lg px-3 py-1.5 text-xs font-semibold uppercase tracking-wide transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6366F1]/35",
                period === opt
                  ? "bg-background text-foreground shadow-sm ring-1 ring-black/[0.04] dark:bg-neutral-800 dark:text-white dark:ring-white/10"
                  : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
              )}
            >
              {opt}
            </button>
          ))}
        </div>
      </div>
      <div className="rounded-xl border border-border/50 bg-[#FAFBFC] p-2 dark:border-white/10 dark:bg-white/[0.03]">
        <div className="h-[320px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="task-created-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#6366F1" stopOpacity={0.32} />
                  <stop offset="100%" stopColor="#6366F1" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="task-completed-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#22c55e" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="#22c55e" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" className="text-border/70" vertical={false} />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} />
              <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#64748b" }} width={28} />
              <Tooltip
                contentStyle={{
                  borderRadius: 12,
                  fontSize: 12,
                  border: "1px solid rgba(148,163,184,0.25)",
                  background: "rgba(15,23,42,0.92)",
                  color: "#E2E8F0",
                }}
              />
              <Legend
                verticalAlign="top"
                align="right"
                iconType="circle"
                wrapperStyle={{ fontSize: 11, paddingBottom: 8 }}
              />
              <Area
                type="monotone"
                dataKey="created"
                name="Created"
                stroke="#6366F1"
                strokeWidth={2.5}
                fill="url(#task-created-fill)"
                isAnimationActive
                animationDuration={700}
              />
              <Area
                type="monotone"
                dataKey="completed"
                name="Completed"
                stroke="#22c55e"
                strokeWidth={2.5}
                fill="url(#task-completed-fill)"
                isAnimationActive
                animationDuration={700}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        {!hasData ? (
          <p className="-mt-10 pb-3 text-center text-sm text-muted-foreground">
            No task history found for this selection yet.
          </p>
        ) : null}
      </div>
    </div>
  );
}
