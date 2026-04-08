"use client";

import { useQuery } from "@tanstack/react-query";

import { apiGet } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type ChecklistTemplateRow = {
  id: string;
  name: string;
  items: unknown;
  createdAt: string;
  updatedAt: string;
};

export function templateItemsAsStrings(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  return items.filter((x): x is string => typeof x === "string" && x.trim().length > 0);
}

export function useChecklistTemplatesQuery(enabled = true) {
  return useQuery({
    queryKey: qk.checklistTemplates,
    enabled,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<ChecklistTemplateRow[]>>("/api/checklist-templates");
      return unwrapApiData(raw);
    },
  });
}
