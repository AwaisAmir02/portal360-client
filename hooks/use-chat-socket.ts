"use client";

import * as React from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";

import {
  acquireChatSocket,
  getChatSocketIfAny,
  releaseChatSocket,
} from "@/lib/chat-socket-shared";
import { teamMembersQueryKey } from "@/hooks/use-team-members";
import type { ChatMessageRow } from "@/hooks/use-chat-messages";

type LocalChatListResponse = { roomKey: string; messages: ChatMessageRow[] };

type SocketChatPayload = {
  id?: string;
  userId?: string;
  text?: string;
  roomKey?: string;
  sentAt?: string;
  clientId?: string;
  user?: { id: string; email?: string | null; fullName?: string | null };
};

/** True WebSocket state for `/chat` — not user presence (avoid “Live” = people online). */
export type ChatFeedUplink = "connected" | "connecting" | "disconnected";

export function useChatFeedUplink(enabled = true): ChatFeedUplink {
  const [uplink, setUplink] = React.useState<ChatFeedUplink>("disconnected");

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const socket = acquireChatSocket();
    if (!socket) return;

    const sync = () => {
      setUplink(socket.connected ? "connected" : "connecting");
    };

    const onDisconnect = () => setUplink("disconnected");

    sync();
    socket.on("connect", sync);
    socket.on("disconnect", onDisconnect);

    return () => {
      socket.off("connect", sync);
      socket.off("disconnect", onDisconnect);
      releaseChatSocket();
    };
  }, [enabled]);

  return uplink;
}

/**
 * Subscribes to `/chat` Socket.IO namespace so new messages appear without manual refresh.
 */
export function useChatSocketConnection(enabled = true) {
  const qc = useQueryClient();
  const qcRef = useRef(qc);

  useEffect(() => {
    qcRef.current = qc;
  }, [qc]);

  useEffect(() => {
    if (typeof window === "undefined" || !enabled) return;

    const socket = acquireChatSocket();
    if (!socket) return;

    const onMessage = (payload: unknown) => {
      const p = (payload ?? {}) as SocketChatPayload;
      const room = (p.roomKey ?? "general").trim() || "general";

      // Push the new message directly into the cache so it appears instantly
      if (p.id && p.userId) {
        const row: ChatMessageRow = {
          id: p.id,
          clientId: p.clientId ?? "",
          userId: p.userId,
          roomKey: room,
          body: p.text ?? "",
          createdAt: p.sentAt ?? new Date().toISOString(),
          user: p.user,
        };
        qcRef.current.setQueryData<LocalChatListResponse>(
          ["chat", "messages", room],
          (prev) => {
            if (!prev) return { roomKey: room, messages: [row] };
            if (prev.messages.some((m) => m.id === row.id)) return prev;
            return { ...prev, messages: [...prev.messages, row] };
          },
        );
      }

      void qcRef.current.invalidateQueries({ queryKey: ["chat", "messages", room] });
    };
    const onPresence = () => {
      void qcRef.current.invalidateQueries({ queryKey: teamMembersQueryKey });
    };

    socket.on("chat:message", onMessage);
    socket.on("chat:presence", onPresence);

    return () => {
      socket.off("chat:message", onMessage);
      socket.off("chat:presence", onPresence);
      releaseChatSocket();
    };
  }, [enabled]);
}

export type ChatTypingPayload = {
  userId: string;
  typing: boolean;
  roomKey?: string;
  displayName?: string;
};

const TYPING_IDLE_MS = 2400;

/**
 * Typing indicator: emits `chat:typing` when the user starts composing; stops after idle or clear.
 */
export function useChatTypingState(
  roomKey: string,
  options: {
    enabled?: boolean;
    currentUserId?: string;
    displayName: string;
    draft: string;
  },
) {
  const { enabled = true, currentUserId, displayName, draft } = options;
  const [typingPeers, setTypingPeers] = React.useState<Record<string, string>>({});
  const idleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevHadTextRef = useRef(false);

  const emitTyping = useCallback(
    (active: boolean) => {
      const socket = getChatSocketIfAny();
      if (!socket?.connected) return;
      socket.emit("chat:typing", {
        typing: active,
        roomKey,
        displayName: displayName?.trim() || "Teammate",
      });
    },
    [roomKey, displayName],
  );

  useEffect(() => {
    if (typeof window === "undefined" || !enabled) return;
    const socket = acquireChatSocket();
    if (!socket) return;

    const onTyping = (payload: unknown) => {
      const p = (payload ?? {}) as ChatTypingPayload;
      const rk = (p.roomKey ?? "general").trim() || "general";
      if (rk !== roomKey) return;
      if (currentUserId && p.userId === currentUserId) return;
      const label = (p.displayName ?? "Someone").trim() || "Someone";
      setTypingPeers((prev) => {
        const next = { ...prev };
        if (p.typing) {
          next[p.userId] = label;
        } else {
          delete next[p.userId];
        }
        return next;
      });
    };

    socket.on("chat:typing", onTyping);

    return () => {
      socket.off("chat:typing", onTyping);
      releaseChatSocket();
    };
  }, [enabled, roomKey, currentUserId]);

  useEffect(() => {
    if (!enabled) return;

    const hasText = draft.trim().length > 0;
    if (idleTimerRef.current) {
      clearTimeout(idleTimerRef.current);
      idleTimerRef.current = null;
    }

    if (!hasText) {
      if (prevHadTextRef.current) {
        emitTyping(false);
      }
      prevHadTextRef.current = false;
      return;
    }

    if (!prevHadTextRef.current) {
      emitTyping(true);
    }
    prevHadTextRef.current = true;

    idleTimerRef.current = setTimeout(() => {
      emitTyping(false);
      prevHadTextRef.current = false;
      idleTimerRef.current = null;
    }, TYPING_IDLE_MS);

    return () => {
      if (idleTimerRef.current) {
        clearTimeout(idleTimerRef.current);
        idleTimerRef.current = null;
      }
    };
  }, [draft, enabled, emitTyping]);

  const roomKeyRef = useRef(roomKey);
  const displayNameRef = useRef(displayName);

  useEffect(() => {
    roomKeyRef.current = roomKey;
    displayNameRef.current = displayName;
  }, [roomKey, displayName]);

  useEffect(() => {
    return () => {
      const socket = getChatSocketIfAny();
      if (socket?.connected) {
        socket.emit("chat:typing", {
          typing: false,
          roomKey: roomKeyRef.current,
          displayName: displayNameRef.current?.trim() || "Teammate",
        });
      }
    };
  }, []);

  const typingLabel = Object.values(typingPeers).filter(Boolean);
  const typingText =
    typingLabel.length === 0
      ? null
      : typingLabel.length === 1
        ? `${typingLabel[0]} is typing…`
        : `${typingLabel.slice(0, 2).join(", ")}${typingLabel.length > 2 ? ` +${typingLabel.length - 2}` : ""} typing…`;

  return { typingText };
}
