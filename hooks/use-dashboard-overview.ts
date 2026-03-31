"use client";

import { useQuery } from "@tanstack/react-query";

import { apiGet } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type DashboardOverview = Record<string, unknown>;

export function useDashboardOverviewQuery(
  range: "daily" | "weekly" | "monthly" | "all" = "weekly",
  metrics: "standard" | "full" = "full",
) {
  return useQuery({
    queryKey: qk.dashboardOverview(range, metrics),
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<DashboardOverview>>(
        `/api/dashboard/overview?range=${range}&metrics=${metrics}`,
      );
      return unwrapApiData(raw);
    },
  });
}
