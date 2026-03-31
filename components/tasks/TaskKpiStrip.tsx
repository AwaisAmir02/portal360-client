"use client";

import { motion } from "framer-motion";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { TaskSparkline } from "@/components/tasks/TaskSparkline";
import { CheckCircle2, CircleAlert, CircleDot, Eye, Flame, ListChecks } from "lucide-react";

const spark = {
  total: [12, 14, 13, 18, 17, 20, 20],
  progress: [4, 5, 6, 7, 6, 7, 7],
  done: [1, 2, 2, 3, 3, 3, 3],
  pending: [5, 5, 4, 4, 4, 4, 4],
  overdue: [2, 3, 4, 6, 7, 7, 7],
};

type Kpi = {
  key: string;
  label: string;
  value: number;
  sub?: string;
  icon: React.ElementType;
  accent: string;
  spark: number[];
  sparkColor: string;
};

export function TaskKpiStrip({
  total,
  inProgress,
  review,
  completed,
  pending,
  overdue,
}: {
  total: number;
  inProgress: number;
  review: number;
  completed: number;
  pending: number;
  overdue: number;
}) {
  const items: Kpi[] = [
    {
      key: "total",
      label: "Total tasks",
      value: total,
      sub: "All workspaces",
      icon: ListChecks,
      accent: "from-blue-500/15 to-transparent text-blue-600 dark:text-blue-400",
      spark: spark.total,
      sparkColor: "#3b82f6",
    },
    {
      key: "ip",
      label: "In progress",
      value: inProgress,
      sub: "Active owners",
      icon: CircleDot,
      accent: "from-amber-500/15 to-transparent text-amber-600 dark:text-amber-400",
      spark: spark.progress,
      sparkColor: "#f59e0b",
    },
    {
      key: "review",
      label: "In review",
      value: review,
      sub: "Awaiting sign-off",
      icon: Eye,
      accent: "from-violet-500/15 to-transparent text-violet-600 dark:text-violet-400",
      spark: spark.progress,
      sparkColor: "#8b5cf6",
    },
    {
      key: "done",
      label: "Completed",
      value: completed,
      sub: "Shipped",
      icon: CheckCircle2,
      accent: "from-emerald-500/15 to-transparent text-emerald-600 dark:text-emerald-400",
      spark: spark.done,
      sparkColor: "#22c55e",
    },
    {
      key: "pend",
      label: "Pending",
      value: pending,
      sub: "Queued",
      icon: Flame,
      accent: "from-orange-500/15 to-transparent text-orange-600 dark:text-orange-400",
      spark: spark.pending,
      sparkColor: "#f97316",
    },
    {
      key: "late",
      label: "Overdue",
      value: overdue,
      sub: "Needs attention",
      icon: CircleAlert,
      accent: "from-red-500/15 to-transparent text-red-600 dark:text-red-400",
      spark: spark.overdue,
      sparkColor: "#ef4444",
    },
  ];

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {items.map((m, i) => (
        <motion.div
          key={m.key}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.05, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        >
          <Card
            className={cn(
              "group relative overflow-hidden border-border/60 bg-gradient-to-br p-4 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md dark:border-white/10 dark:bg-neutral-900/90",
              m.accent
            )}
          >
            <div className="pointer-events-none absolute -right-6 -top-6 size-24 rounded-full bg-white/40 blur-2xl dark:bg-white/5" />
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">{m.label}</p>
                <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight text-foreground dark:text-white">
                  {m.value}
                </p>
                {m.sub ? <p className="mt-0.5 text-[11px] text-muted-foreground">{m.sub}</p> : null}
              </div>
              <div className="flex size-10 items-center justify-center rounded-xl bg-white/80 shadow-sm ring-1 ring-black/[0.04] dark:bg-white/10 dark:ring-white/10">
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
