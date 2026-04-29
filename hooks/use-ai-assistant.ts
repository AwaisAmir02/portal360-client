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
  /** Nested context (matches backend `context.entityId`) */
  entityId?: string;
  taskId?: string;
  worksheetId?: string;
  roomKey?: string;
  selectionLabel?: string;
  recentContext?: string[];
};

export type AiAssistantRelatedRecord = {
  type:
    | "task"
    | "client"
    | "email"
    | "worksheet"
    | "file"
    | "meeting"
    | "reminder"
    | "notification";
  id: string;
  title: string;
  url: string;
  mimeType?: string | null;
  previewUrl?: string | null;
};

export type AiAssistantStatus = {
  configured: boolean;
  provider: string;
  workspace: string;
};

export type AiAssistantReply = {
  answer: string;
  suggestions: string[];
  relatedRecords: AiAssistantRelatedRecord[];
  pendingAction?: {
    kind: "create_task";
    summary: string;
    confirmToken: string;
  };
  context: {
    pageKey: string;
    pageTitle: string;
    workspaceFacts: string[];
    pageFacts: string[];
  };
};

type AiAssistantRequest = AiAssistantPageContext & {
  message: string;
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
      const raw = await apiPost<
        ApiSuccessEnvelope<AiAssistantReply>,
        AiAssistantRequest & { context?: { page?: string; entityId?: string } }
      >("/api/ai-assistant/chat", {
        ...body,
        context: {
          page: body.pathname,
          entityId: body.entityId,
        },
      });
      return unwrapApiData(raw);
    },
  });
}

export function useAiAssistantConfirmTaskMutation() {
  return useMutation({
    mutationFn: async (token: string) => {
      const raw = await apiPost<
        ApiSuccessEnvelope<{ success: boolean; taskId: string; message: string }>,
        { token: string }
      >("/api/ai-assistant/confirm-task", { token });
      return unwrapApiData(raw);
    },
  });
}
