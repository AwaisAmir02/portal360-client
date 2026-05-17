"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiDelete, apiGet, apiPost } from "@/lib/api-client";

export type ChatChannelMember = {
  id: string;
  userId: string;
  role: string;
  user: { id: string; firstName?: string | null; lastName?: string | null; email: string };
};

export type ChatChannelRow = {
  id: string;
  name: string;
  description?: string | null;
  isPrivate: boolean;
  isArchived: boolean;
  createdAt: string;
  members: ChatChannelMember[];
};

const channelQK = {
  all: () => ["chat-channels"] as const,
  list: () => ["chat-channels", "list"] as const,
};

export function useChatChannelsQuery() {
  return useQuery({
    queryKey: channelQK.list(),
    queryFn: () =>
      apiGet<ChatChannelRow[]>("/api/chat-channels").then((r) =>
        Array.isArray(r) ? r : (r as { data?: ChatChannelRow[] }).data ?? [],
      ),
    staleTime: 30_000,
  });
}

export function useCreateChatChannelMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (dto: {
      name: string;
      description?: string;
      isPrivate?: boolean;
      memberUserIds?: string[];
    }) => apiPost<ChatChannelRow>("/api/chat-channels", dto),
    onSuccess: () => qc.invalidateQueries({ queryKey: channelQK.list() }),
  });
}

export function useAddChatChannelMemberMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ channelId, userId }: { channelId: string; userId: string }) =>
      apiPost(`/api/chat-channels/${channelId}/members/${userId}`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: channelQK.list() }),
  });
}

export function useRemoveChatChannelMemberMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ channelId, userId }: { channelId: string; userId: string }) =>
      apiDelete(`/api/chat-channels/${channelId}/members/${userId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: channelQK.list() }),
  });
}

export function useArchiveChatChannelMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (channelId: string) =>
      apiPost(`/api/chat-channels/${channelId}/archive`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: channelQK.list() }),
  });
}
