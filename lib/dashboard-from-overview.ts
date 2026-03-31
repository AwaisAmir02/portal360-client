import type {
  BarPoint,
  DashboardPeriod,
  LinePoint,
  OpsPoint,
} from "@/lib/dashboard-chart-data";

type TasksBlock = {
  total?: number;
  active?: number;
  completed?: number;
  byStatus?: Record<string, number>;
  overdue?: number;
  dueInNext7Days?: number;
};

/** Build chart rows from GET /api/dashboard/overview — no static demo series. */
export function operationalFromOverview(
  overview: Record<string, unknown> | undefined,
): OpsPoint[] {
  const tasks = overview?.tasks as TasksBlock | undefined;
  const by = tasks?.byStatus;
  if (!by || Object.keys(by).length === 0) {
    return [{ label: "No data", revenue: 0, workload: 0 }];
  }
  return Object.entries(by).map(([k, v]) => ({
    label: k.replace(/_/g, " "),
    revenue: Number(v) * 1000,
    workload: Number(v) * 750,
  }));
}

export function pipelineFromOverview(
  overview: Record<string, unknown> | undefined,
): BarPoint[] {
  const tasks = overview?.tasks as TasksBlock | undefined;
  const by = tasks?.byStatus;
  if (!by || Object.keys(by).length === 0) {
    return [{ label: "—", count: 0 }];
  }
  return Object.entries(by).map(([k, v]) => ({
    label: k.replace(/_/g, " "),
    count: Number(v),
  }));
}

export function deadlinesFromOverview(
  overview: Record<string, unknown> | undefined,
): LinePoint[] {
  const tasks = overview?.tasks as TasksBlock | undefined;
  const o = tasks?.overdue ?? 0;
  const d = tasks?.dueInNext7Days ?? 0;
  const a = tasks?.active ?? 0;
  return [
    { label: "Overdue", due: o },
    { label: "Due 7d", due: d },
    { label: "Active", due: a },
  ];
}

export function activityPctFromOverview(
  overview: Record<string, unknown> | undefined,
): number {
  const tasks = overview?.tasks as TasksBlock | undefined;
  const t = tasks?.total ?? 0;
  const c = tasks?.completed ?? 0;
  if (t <= 0) return 0;
  return Math.min(100, Math.round((c / t) * 100));
}

/** Map UI period to API range param (dashboard already uses range). */
export function periodToApiRange(
  period: DashboardPeriod,
): "daily" | "weekly" | "monthly" | "all" {
  switch (period) {
    case "Daily":
      return "daily";
    case "Weekly":
      return "weekly";
    case "Monthly":
      return "monthly";
    default:
      return "all";
  }
}
