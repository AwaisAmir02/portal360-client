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

export type ChatAttachmentInput = {
  fileName: string;
  fileUrl: string;
  mimeType?: string | null;
  sizeBytes?: number | null;
};

export type PostChatMessageInput =
  | string
  | {
      body: string;
      messageType?: "text" | "file" | "voice";
      attachments?: ChatAttachmentInput[];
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
    staleTime: 20_000,
    /** Fallback when socket misses an event — pauses when tab is in background. */
    refetchInterval: 12_000,
    refetchIntervalInBackground: false,
  });
}

export function usePostChatMessageMutation(roomKey = "general") {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: PostChatMessageInput) => {
      const payload =
        typeof input === "string"
          ? { body: input.trim(), roomKey }
          : {
              body: input.body.trim(),
              roomKey,
              messageType: input.messageType ?? "text",
              attachments: input.attachments,
            };
      const raw = await apiPost<ApiSuccessEnvelope<ChatMessageRow>, typeof payload>(
        "/api/chat/messages",
        payload,
      );
      return unwrapApiData(raw);
    },
    onSuccess: (row) => {
      const key = ["chat", "messages", roomKey] as const;
      qc.setQueryData<ChatListResponse>(key, (prev) => {
        if (!prev) {
          return { roomKey, messages: [row] };
        }
        if (prev.messages.some((m) => m.id === row.id)) {
          return prev;
        }
        return { ...prev, messages: [...prev.messages, row] };
      });
      /* Socket + other tabs invalidate; skip immediate refetch to avoid list flicker / full-page spinners. */
    },
  });
}
