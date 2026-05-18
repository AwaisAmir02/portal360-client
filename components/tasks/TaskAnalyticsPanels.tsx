"use client";

import * as React from "react";
import { motion } from "framer-motion";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { CheckCircle2, CircleDot, ListChecks, TrendingUp, Users } from "lucide-react";
import type { ApiTaskRow } from "@/hooks/use-tasks-list";
import { TaskSparkline } from "@/components/tasks/TaskSparkline";

function assigneeName(task: ApiTaskRow) {
  const names =
    task.assignees
      ?.map((entry) => {
        const user = entry.user;
        return (
          user.fullName?.trim() ||
          [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
          user.email?.trim() ||
          ""
        );
      })
      .filter(Boolean) ?? [];

  if (names.length > 0) return names.join(", ");
  return "Unassigned";
}

function cardClassName() {
  return "rounded-2xl border border-border/60 bg-card/95 p-4 shadow-sm dark:border-white/10";
}

function chartTooltipStyle() {
  return {
    borderRadius: 12,
    fontSize: 12,
    border: "1px solid rgba(148,163,184,0.25)",
    background: "rgba(15,23,42,0.92)",
    color: "#E2E8F0",
  };
}

function YAxisTickWithTitle({
  x,
  y,
  payload,
  nameMap,
}: {
  x?: number;
  y?: number;
  payload?: { value: string };
  nameMap: Map<string, string>;
}) {
  const display = payload?.value ?? "";
  const full = nameMap.get(display) ?? display;
  return (
    <g transform={`translate(${x},${y})`}>
      <title>{full}</title>
      <text x={-4} y={0} dy={4} textAnchor="end" fill="#64748b" fontSize={11}>
        {display}
      </text>
    </g>
  );
}

function BarTooltipContent({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: { fullName: string; value: number } }>;
}) {
  if (!active || !payload?.length) return null;
  const { fullName, value } = payload[0].payload;
  return (
    <div
      style={{
        borderRadius: 12,
        fontSize: 12,
        border: "1px solid rgba(148,163,184,0.25)",
        background: "rgba(15,23,42,0.92)",
        color: "#E2E8F0",
        padding: "6px 10px",
      }}
    >
      <p style={{ color: "#F8FAFC", fontWeight: 600, marginBottom: 2 }}>{fullName}</p>
      <p style={{ color: "#CBD5E1" }}>Tasks: {value}</p>
    </div>
  );
}

const highlightSpark = {
  total:      [8, 10, 12, 11, 15, 18, 20],
  active:     [5, 6,  5,  7,  6,  8,  7],
  completion: [40, 45, 50, 55, 60, 68, 72],
  onTrack:    [70, 72, 68, 75, 80, 82, 85],
  members:    [3, 4, 4, 5, 5, 6, 6],
};

type HighlightItem = {
  key: string;
  label: string;
  value: number | string;
  sub: string;
  icon: React.ElementType;
  accent: string;
  spark: number[];
  sparkColor: string;
};

export function TaskAnalyticsHighlights({ tasks }: { tasks: ApiTaskRow[] }) {
  const stats = React.useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter((task) => task.status === "COMPLETED").length;
    const overdue = tasks.filter((task) => {
      if (task.status === "COMPLETED" || !task.dueDate) return false;
      return new Date(task.dueDate).getTime() < Date.now();
    }).length;
    const active = tasks.filter((task) => task.status === "TODO" || task.status === "IN_PROGRESS" || task.status === "REVIEW").length;
    const assignees = new Set(
      tasks.flatMap((task) =>
        task.assignees?.map((entry) => entry.user.id).filter(Boolean) ?? [],
      ),
    );
    const completionRate = total ? Math.round((completed / total) * 100) : 0;
    const onTrackRate = total ? Math.max(0, Math.round(((total - overdue) / total) * 100)) : 0;

    return {
      total,
      active,
      completionRate,
      onTrackRate,
      assigneeCount: assignees.size,
    };
  }, [tasks]);

  const items: HighlightItem[] = [
    {
      key: "total",
      label: "Total tasks",
      value: stats.total,
      sub: "All workspaces",
      icon: ListChecks,
      accent: "from-blue-500/15 to-transparent text-blue-600 dark:text-blue-400",
      spark: highlightSpark.total,
      sparkColor: "#3b82f6",
    },
    {
      key: "active",
      label: "Active tasks",
      value: stats.active,
      sub: "In pipeline",
      icon: CircleDot,
      accent: "from-amber-500/15 to-transparent text-amber-600 dark:text-amber-400",
      spark: highlightSpark.active,
      sparkColor: "#f59e0b",
    },
    {
      key: "completion",
      label: "Completion rate",
      value: `${stats.completionRate}%`,
      sub: "Tasks shipped",
      icon: CheckCircle2,
      accent: "from-emerald-500/15 to-transparent text-emerald-600 dark:text-emerald-400",
      spark: highlightSpark.completion,
      sparkColor: "#22c55e",
    },
    {
      key: "ontrack",
      label: "On-track rate",
      value: `${stats.onTrackRate}%`,
      sub: "Healthy tasks",
      icon: TrendingUp,
      accent: "from-red-500/15 to-transparent text-red-600 dark:text-red-400",
      spark: highlightSpark.onTrack,
      sparkColor: "#ef4444",
    },
    {
      key: "members",
      label: "Assigned members",
      value: stats.assigneeCount,
      sub: "Active owners",
      icon: Users,
      accent: "from-violet-500/15 to-transparent text-violet-600 dark:text-violet-400",
      spark: highlightSpark.members,
      sparkColor: "#8b5cf6",
    },
  ];

  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
      {items.map((m, i) => (
        <motion.div
          key={m.key}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="h-full"
        >
          <Card
            className={cn(
              "group relative h-[164px] overflow-hidden border-border/60 bg-gradient-to-br p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-neutral-900/90",
              m.accent,
            )}
          >
            {/* Soft ambient glow */}
            <div className="pointer-events-none absolute -right-6 -top-6 size-24 rounded-full bg-white/40 blur-2xl dark:bg-white/5" />

            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {m.label}
                </p>
                <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-foreground dark:text-white">
                  {m.value}
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">{m.sub}</p>
              </div>
              <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/80 shadow-sm ring-1 ring-black/[0.04] dark:bg-white/10 dark:ring-white/10">
                <m.icon className="size-5" />
              </div>
            </div>

            <div className="mt-3 opacity-90 transition-opacity group-hover:opacity-100">
              <TaskSparkline data={m.spark} color={m.sparkColor} id={m.key} />
            </div>
          </Card>
        </motion.div>
      ))}
    </div>
  );
}

export function TaskWorksheetBreakdown({ tasks }: { tasks: ApiTaskRow[] }) {
  const data = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const task of tasks) {
      const label = task.worksheet?.name?.trim() || "No worksheet";
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, value]) => ({
        name: name.length > 22 ? `${name.slice(0, 22)}…` : name,
        fullName: name,
        value,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [tasks]);

  const nameMap = React.useMemo(
    () => new Map(data.map((d) => [d.name, d.fullName])),
    [data],
  );

  return (
    <div className={cardClassName()}>
      <p className="text-sm font-semibold text-foreground dark:text-white">Worksheet load</p>
      <p className="mt-1 text-xs text-muted-foreground">Top worksheets by task volume.</p>
      <div className="mt-3 h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
            <XAxis type="number" allowDecimals={false} hide />
            <YAxis
              type="category"
              dataKey="name"
              width={150}
              tick={(props: any) => <YAxisTickWithTitle {...props} nameMap={nameMap} />}
            />
            <Tooltip content={<BarTooltipContent />} cursor={{ fill: "rgba(99,102,241,0.08)" }} />
            <Bar dataKey="value" radius={[0, 8, 8, 0]} fill="#6366F1" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function TaskTeamBreakdown({ tasks }: { tasks: ApiTaskRow[] }) {
  const data = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const task of tasks) {
      const label = assigneeName(task);
      counts.set(label, (counts.get(label) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([name, value]) => ({
        name: name.length > 22 ? `${name.slice(0, 22)}…` : name,
        fullName: name,
        value,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [tasks]);

  const nameMap = React.useMemo(
    () => new Map(data.map((d) => [d.name, d.fullName])),
    [data],
  );

  return (
    <div className={cardClassName()}>
      <p className="text-sm font-semibold text-foreground dark:text-white">Team workload</p>
      <p className="mt-1 text-xs text-muted-foreground">Tasks grouped by assignee.</p>
      <div className="mt-3 h-[280px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 0 }}>
            <XAxis type="number" allowDecimals={false} hide />
            <YAxis
              type="category"
              dataKey="name"
              width={150}
              tick={(props: any) => <YAxisTickWithTitle {...props} nameMap={nameMap} />}
            />
            <Tooltip content={<BarTooltipContent />} cursor={{ fill: "rgba(99,102,241,0.08)" }} />
            <Bar dataKey="value" radius={[0, 8, 8, 0]} fill="#22c55e" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function TaskPriorityDistribution({ tasks }: { tasks: ApiTaskRow[] }) {
  const data = React.useMemo(() => {
    const counts = {
      urgent: 0,
      high: 0,
      medium: 0,
      low: 0,
    };

    for (const task of tasks) {
      if (task.priority === "URGENT") counts.urgent += 1;
      else if (task.priority === "HIGH") counts.high += 1;
      else if (task.priority === "MEDIUM") counts.medium += 1;
      else counts.low += 1;
    }

    return [
      { name: "Urgent", value: counts.urgent, fill: "#ef4444" },
      { name: "High", value: counts.high, fill: "#f97316" },
      { name: "Medium", value: counts.medium, fill: "#0ea5e9" },
      { name: "Low", value: counts.low, fill: "#64748b" },
    ].filter((item) => item.value > 0);
  }, [tasks]);

  return (
    <div className={cardClassName()}>
      <p className="text-sm font-semibold text-foreground dark:text-white">Priority mix</p>
      <p className="mt-1 text-xs text-muted-foreground">How urgent the current workload is.</p>
      <div className="mt-3 grid gap-4 lg:grid-cols-[200px_1fr] xl:grid-cols-[240px_1fr]">
        <div className="h-[210px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="value"
                nameKey="name"
                innerRadius={46}
                outerRadius={72}
                paddingAngle={3}
                strokeWidth={0}
              >
                {data.map((entry) => (
                  <Cell key={entry.name} fill={entry.fill} />
                ))}
              </Pie>
              <Tooltip contentStyle={chartTooltipStyle()} />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="space-y-2">
          {data.length ? (
            data.map((item) => (
              <div key={item.name} className="flex items-center justify-between rounded-xl border border-border/50 px-3 py-2 dark:border-white/10">
                <div className="flex items-center gap-2">
                  <span className="size-2.5 rounded-full" style={{ backgroundColor: item.fill }} />
                  <span className="text-sm font-medium text-foreground dark:text-white">{item.name}</span>
                </div>
                <span className="text-sm font-semibold text-muted-foreground">{item.value}</span>
              </div>
            ))
          ) : (
            <div className="rounded-xl border border-dashed border-border/70 px-3 py-6 text-sm text-muted-foreground dark:border-white/10">
              No priority data available yet.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
