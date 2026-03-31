"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";

export type ChatMessageRow = {
  id: string;
  clientId: string;
  userId: string;
  roomKey: string;
  body: string;
  createdAt: string;
  user?: {
    id: string;
    email?: string | null;
    fullName?: string | null;
  };
};

type ChatListResponse = {
  roomKey: string;
  messages: ChatMessageRow[];
};

async function fetchMessages(roomKey = "general") {
  const raw = await apiGet<ApiSuccessEnvelope<ChatListResponse>>(
    `/api/chat/messages?roomKey=${encodeURIComponent(roomKey)}&limit=80`,
  );
  return unwrapApiData(raw);
}

export function useChatMessagesQuery(roomKey = "general") {
  return useQuery({
    queryKey: ["chat", "messages", roomKey],
    queryFn: () => fetchMessages(roomKey),
    retry: 1,
  });
}

export function usePostChatMessageMutation(roomKey = "general") {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) => {
      const raw = await apiPost<ApiSuccessEnvelope<ChatMessageRow>, { body: string; roomKey?: string }>(
        "/api/chat/messages",
        { body: body.trim(), roomKey },
      );
      return unwrapApiData(raw);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["chat", "messages", roomKey] });
    },
  });
}
