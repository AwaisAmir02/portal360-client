"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiGet, apiPost, apiPatch, apiDelete } from "@/lib/api-client";
import { type ApiSuccessEnvelope, unwrapApiData } from "@/lib/api-envelope";
import { EmailRule, CreateEmailRuleDto, UpdateEmailRuleDto } from "@/lib/crm-v2/types";

// --- Fetch Hooks ---
export function useEmailRulesQuery() {
  return useQuery({
    queryKey: ["email-rules"],
    queryFn: async () => {
      const res = await apiGet<ApiSuccessEnvelope<EmailRule[]>>("/api/email-center/email-rules/rules");
      return unwrapApiData(res);
    },
  });
}

export function useRuleHistoryQuery(ruleId: string | null) {
  return useQuery({
    queryKey: ["email-rules", "history", ruleId],
    queryFn: async () => {
      if (!ruleId) return [];
      const res = await apiGet<ApiSuccessEnvelope<any[]>>(`/api/email-center/email-rules/rules/${ruleId}/execution-history`);
      return unwrapApiData(res);
    },
    enabled: !!ruleId,
  });
}

// --- Mutation Hooks ---
export function useEmailRuleMutations() {
  const queryClient = useQueryClient();

  const create = useMutation({
    mutationFn: (dto: CreateEmailRuleDto) => apiPost("/api/email-center/email-rules/rules", dto),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["email-rules"] }),
  });

  const update = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdateEmailRuleDto }) =>
      
      apiPatch(`/api/email-center/email-rules/rules/${id}`, dto),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["email-rules"] }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiDelete(`/api/email-center/email-rules/rules/${id}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["email-rules"] }),
  });

  return { create, update, remove };
}