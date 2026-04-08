"use client";

import { useMutation, useQuery } from "@tanstack/react-query";

import { apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";

export type AiAssistantPageContext = {
  pageKey?: string;
  pageTitle?: string;
  pathname?: string;
  entityId?: string;
  taskId?: string;
  worksheetId?: string;
  roomKey?: string;
  selectionLabel?: string;
  recentContext?: string[];
};

export type AiAssistantStatus = {
  configured: boolean;
  provider: string;
  workspace: string;
};

export type AiAssistantReply = {
  answer: string;
  suggestions: string[];
  context: {
    pageKey: string;
    pageTitle: string;
    workspaceFacts: string[];
    pageFacts: string[];
  };
};

type AiAssistantRequest = AiAssistantPageContext & {
  question: string;
};

export function useAiAssistantStatusQuery() {
  return useQuery({
    queryKey: qk.aiAssistantStatus,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<AiAssistantStatus>>(
        "/api/ai-assistant/status",
      );
      return unwrapApiData(raw);
    },
    retry: 1,
    staleTime: 60_000,
  });
}

export function useAiAssistantChatMutation() {
  return useMutation({
    mutationFn: async (body: AiAssistantRequest) => {
      const raw = await apiPost<ApiSuccessEnvelope<AiAssistantReply>, AiAssistantRequest>(
        "/api/ai-assistant/chat",
        body,
      );
      return unwrapApiData(raw);
    },
  });
}
