/** Home dashboard chart slices — swap with API by period later */

export type DashboardPeriod = "Daily" | "Weekly" | "Monthly" | "All";

export type OpsPoint = { label: string; revenue: number; workload: number };
export type BarPoint = { label: string; count: number };
export type LinePoint = { label: string; due: number };

export function operationalSeries(period: DashboardPeriod): OpsPoint[] {
  switch (period) {
    case "Daily":
      return [
        { label: "6a", revenue: 800, workload: 400 },
        { label: "9a", revenue: 1200, workload: 700 },
        { label: "12p", revenue: 2100, workload: 1100 },
        { label: "3p", revenue: 1800, workload: 900 },
        { label: "6p", revenue: 2400, workload: 1200 },
        { label: "9p", revenue: 1600, workload: 800 },
      ];
    case "Weekly":
      return [
        { label: "Mon", revenue: 4200, workload: 2100 },
        { label: "Tue", revenue: 5100, workload: 2600 },
        { label: "Wed", revenue: 4800, workload: 2400 },
        { label: "Thu", revenue: 6200, workload: 3100 },
        { label: "Fri", revenue: 5900, workload: 3000 },
        { label: "Sat", revenue: 3200, workload: 1600 },
        { label: "Sun", revenue: 2800, workload: 1400 },
      ];
    case "Monthly":
      return [
        { label: "W1", revenue: 18000, workload: 9200 },
        { label: "W2", revenue: 21000, workload: 10500 },
        { label: "W3", revenue: 19500, workload: 9800 },
        { label: "W4", revenue: 24000, workload: 12100 },
      ];
    case "All":
    default:
      return [
        { label: "Jan", revenue: 42000, workload: 21000 },
        { label: "Feb", revenue: 38000, workload: 24000 },
        { label: "Mar", revenue: 51000, workload: 28000 },
        { label: "Apr", revenue: 47000, workload: 26000 },
        { label: "May", revenue: 62000, workload: 32000 },
        { label: "Jun", revenue: 59000, workload: 31000 },
      ];
  }
}

export function taskPipelineSeries(period: DashboardPeriod): BarPoint[] {
  switch (period) {
    case "Daily":
      return [
        { label: "T1", count: 3 },
        { label: "T2", count: 5 },
        { label: "T3", count: 4 },
        { label: "T4", count: 7 },
        { label: "T5", count: 6 },
      ];
    case "Weekly":
      return [
        { label: "Mon", count: 12 },
        { label: "Tue", count: 18 },
        { label: "Wed", count: 15 },
        { label: "Thu", count: 22 },
        { label: "Fri", count: 19 },
      ];
    case "Monthly":
      return [
        { label: "W1", count: 45 },
        { label: "W2", count: 52 },
        { label: "W3", count: 48 },
        { label: "W4", count: 61 },
      ];
    case "All":
    default:
      return [
        { label: "Q1", count: 180 },
        { label: "Q2", count: 210 },
        { label: "Q3", count: 195 },
        { label: "Q4", count: 240 },
      ];
  }
}

export function deadlinesSeries(period: DashboardPeriod): LinePoint[] {
  switch (period) {
    case "Daily":
      return [
        { label: "8h", due: 2 },
        { label: "10h", due: 3 },
        { label: "12h", due: 5 },
        { label: "14h", due: 4 },
        { label: "16h", due: 6 },
      ];
    case "Weekly":
      return [
        { label: "Mon", due: 4 },
        { label: "Tue", due: 6 },
        { label: "Wed", due: 5 },
        { label: "Thu", due: 8 },
        { label: "Fri", due: 7 },
      ];
    case "Monthly":
      return [
        { label: "W1", due: 12 },
        { label: "W2", due: 18 },
        { label: "W3", due: 15 },
        { label: "W4", due: 22 },
      ];
    case "All":
    default:
      return [
        { label: "Q1", due: 28 },
        { label: "Q2", due: 35 },
        { label: "Q3", due: 31 },
        { label: "Q4", due: 40 },
      ];
  }
}

export function snapshotActivityPct(period: DashboardPeriod): number {
  const map: Record<DashboardPeriod, number> = {
    Daily: 42,
    Weekly: 58,
    Monthly: 71,
    All: 84,
  };
  return map[period];
}
