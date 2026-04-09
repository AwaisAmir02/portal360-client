"use client";

import { useQuery } from "@tanstack/react-query";
import { apiGet } from "@/lib/api-client";
import { type ApiSuccessEnvelope, unwrapApiData } from "@/lib/api-envelope";

export type CrmStats = {
  totalLeads: number;
  uniqueCompanies: number;
  scoreSum: number;
  winRate: number;
  byStatus: Record<string, number>;
};

async function fetchCrmStats() {
  const raw = await apiGet<ApiSuccessEnvelope<CrmStats>>("/api/crm/stats");
  return unwrapApiData(raw);
}

export function useCrmStatsQuery(enabled = true) {
  return useQuery({
    queryKey: ["crm", "stats"],
    queryFn: fetchCrmStats,
    enabled,
  });
}
