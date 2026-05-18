"use client";

import { useQuery } from "@tanstack/react-query";

import { apiGet } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type WorksheetRow = {
  id: string;
  name: string;
  description?: string | null;
  clientId: string;
  createdAt: string;
};

async function fetchWorksheets() {
  const raw = await apiGet<ApiSuccessEnvelope<WorksheetRow[]>>("/api/worksheets");
  return unwrapApiData(raw);
}

export function useWorksheetsListQuery() {
  return useQuery({
    queryKey: qk.worksheetsList,
    queryFn: fetchWorksheets,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
  });
}
