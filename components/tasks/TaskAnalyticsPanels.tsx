"use client";

import * as React from "react";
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
import type { ApiTaskRow } from "@/hooks/use-tasks-list";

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

  const items = [
    { label: "Total tasks", value: stats.total, tone: "text-foreground dark:text-white" },
    { label: "Active tasks", value: stats.active, tone: "text-foreground dark:text-white" },
    { label: "Completion rate", value: `${stats.completionRate}%`, tone: "text-emerald-600 dark:text-emerald-400" },
    { label: "On-track rate", value: `${stats.onTrackRate}%`, tone: "text-sky-600 dark:text-sky-400" },
    { label: "Assigned members", value: stats.assigneeCount, tone: "text-violet-600 dark:text-violet-400" },
  ];

  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
      {items.map((item) => (
        <div key={item.label} className={cardClassName()}>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">{item.label}</p>
          <p className={`mt-2 text-3xl font-bold ${item.tone}`}>{item.value}</p>
        </div>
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
        name: name.length > 26 ? `${name.slice(0, 26)}…` : name,
        value,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [tasks]);

  return (
    <div className={cardClassName()}>
      <p className="text-sm font-semibold text-foreground dark:text-white">Worksheet load</p>
      <p className="mt-1 text-xs text-muted-foreground">Top worksheets by task volume.</p>
      <div className="mt-3 h-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 8, left: 4, bottom: 0 }}>
            <XAxis type="number" allowDecimals={false} hide />
            <YAxis type="category" dataKey="name" width={130} tick={{ fontSize: 11, fill: "#64748b" }} />
            <Tooltip cursor={{ fill: "rgba(99,102,241,0.08)" }} contentStyle={chartTooltipStyle()} />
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
        name: name.length > 24 ? `${name.slice(0, 24)}…` : name,
        value,
      }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 6);
  }, [tasks]);

  return (
    <div className={cardClassName()}>
      <p className="text-sm font-semibold text-foreground dark:text-white">Team workload</p>
      <p className="mt-1 text-xs text-muted-foreground">Tasks grouped by assignee.</p>
      <div className="mt-3 h-[260px]">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 8, left: 4, bottom: 0 }}>
            <XAxis type="number" allowDecimals={false} hide />
            <YAxis type="category" dataKey="name" width={126} tick={{ fontSize: 11, fill: "#64748b" }} />
            <Tooltip cursor={{ fill: "rgba(99,102,241,0.08)" }} contentStyle={chartTooltipStyle()} />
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
      <div className="mt-3 grid gap-3 lg:grid-cols-[180px_1fr]">
        <div className="h-[190px]">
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
