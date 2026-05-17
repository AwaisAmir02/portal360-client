"use client";

import { motion } from "framer-motion";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/utils";
import type { DashboardPeriod } from "@/lib/dashboard-chart-data";

type Row = { name: string; value: number; fill: string };

const PERIOD_LABEL: Record<DashboardPeriod, string> = {
  Daily: "Last 7 days",
  Weekly: "Last 8 weeks",
  Monthly: "Last 6 months",
  All: "All time",
};

export function TaskStatusDistribution({
  counts,
  period,
  className,
}: {
  counts: {
    completed: number;
    inProgress: number;
    review: number;
    pending: number;
    overdue: number;
  };
  period?: DashboardPeriod;
  className?: string;
}) {
  const data: Row[] = [
    { name: "Completed", value: counts.completed, fill: "#22c55e" },
    { name: "In progress", value: counts.inProgress, fill: "#6366F1" },
    { name: "Review", value: counts.review, fill: "#8b5cf6" },
    { name: "Pending", value: counts.pending, fill: "#f59e0b" },
    { name: "Overdue", value: counts.overdue, fill: "#ef4444" },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className={cn(
        "rounded-2xl border border-border/60 bg-white/90 p-4 shadow-sm dark:border-white/10 dark:bg-neutral-900/90",
        className
      )}
    >
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Status mix</p>
      <p className="mt-1 text-sm font-semibold text-foreground dark:text-white">
        {period ? PERIOD_LABEL[period] : "All time"}
      </p>
      <div className="mt-3 h-[160px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ top: 4, right: 12, left: 4, bottom: 0 }} barSize={18}>
            <XAxis type="number" hide />
            <YAxis
              type="category"
              dataKey="name"
              width={88}
              tick={{ fontSize: 11, fill: "#64748b" }}
            />
            <Tooltip
              cursor={{ fill: "rgba(99,102,241,0.08)" }}
              contentStyle={{
                borderRadius: 12,
                fontSize: 12,
                border: "1px solid rgba(148,163,184,0.25)",
                background: "rgba(15,23,42,0.92)",
                color: "#E2E8F0",
              }}
              labelStyle={{ color: "#F8FAFC", fontWeight: 600 }}
              itemStyle={{ color: "#CBD5E1" }}
            />
            <Bar dataKey="value" radius={[0, 8, 8, 0]} isAnimationActive animationDuration={700}>
              {data.map((d) => (
                <Cell key={d.name} fill={d.fill} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </motion.div>
  );
}
