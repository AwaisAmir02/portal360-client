"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiPatch } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export function useUpdateWorksheetMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<{ name: string; description: string }>;
    }) => {
      const raw = await apiPatch<ApiSuccessEnvelope<unknown>, typeof patch>(
        `/api/worksheets/${encodeURIComponent(id)}`,
        patch,
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.worksheetsList });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
