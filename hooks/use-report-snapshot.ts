"use client";

import { useQuery } from "@tanstack/react-query";

import { apiGet } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type ReportSnapshot = {
  generatedAt: string;
  client: { id: string; name: string; slug: string } | null;
  overview: Record<string, unknown>;
};

export function useReportSnapshotQuery(
  range: "daily" | "weekly" | "monthly" | "all" = "monthly",
) {
  return useQuery({
    queryKey: qk.reportSnapshot(range),
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<ReportSnapshot>>(
        `/api/reports/snapshot?range=${range}&metrics=full`,
      );
      return unwrapApiData(raw);
    },
  });
}
