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
  replyToId?: string | null;
  replyTo?: {
    id: string;
    body: string;
    userId: string;
    user?: { id: string; fullName?: string | null; email?: string | null } | null;
  } | null;
  user?: {
    id: string;
    email?: string | null;
    fullName?: string | null;
  };
  fromSupport?: boolean;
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
      replyToId?: string | null;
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
    staleTime: 5_000,
    /** Fallback when socket misses an event — pauses when tab is in background. */
    refetchInterval: 4_000,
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
              ...(input.attachments?.length ? { attachments: input.attachments } : {}),
              ...(input.replyToId ? { replyToId: input.replyToId } : {}),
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

export async function exportChatCsv(roomKey = "general"): Promise<void> {
  const url = `/api/chat/export?roomKey=${encodeURIComponent(roomKey)}&limit=100`;
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error("Export failed");
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `chat-${roomKey}-${Date.now()}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

export async function exportChatPdf(roomKey = "general"): Promise<void> {
  const url = `/api/chat/export/pdf?roomKey=${encodeURIComponent(roomKey)}`;
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) throw new Error("PDF export failed");
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `chat-${roomKey}-${Date.now()}.pdf`;
  a.click();
  URL.revokeObjectURL(a.href);
}
