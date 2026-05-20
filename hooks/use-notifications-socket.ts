"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";

import { apiGet, apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { qk } from "@/lib/query-keys";
import { portalSessionQueryKey, usePortalSession } from "@/hooks/use-portal-session";
import { getSocketBaseUrl } from "@/lib/socket-base-url";

const NOTIFICATIONS_ENABLED_KEY = "portal360.notifications.socketEnabled";

export type NotificationSocketStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "disconnected"
  | "error";

function readNotificationsEnabled(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const v = window.localStorage.getItem(NOTIFICATIONS_ENABLED_KEY);
    if (v === "0") return false;
    if (v === "1") return true;
  } catch {
    /* ignore */
  }
  return true;
}

export type NotifPayload = {
  title?: string;
  body?: string;
  event?: string;
  type?: string;
  meta?: Record<string, unknown>;
};

type AnySocketPayload = NotifPayload | Record<string, unknown>;

type NotificationsInboxRow = {
  id: string;
  event: string;
  title: string;
  body: string;
  type?: string;
  meta?: Record<string, unknown> | null;
  readAt: string | null;
  createdAt: string;
};

type NotificationsInboxResponse = {
  items: NotificationsInboxRow[];
  unread: number;
};

function playChatTone() {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 1046;
    osc.connect(gain);
    gain.connect(ctx.destination);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.07, ctx.currentTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.2);
    window.setTimeout(() => void ctx.close().catch(() => undefined), 400);
  } catch {
    /* ignore audio failures */
  }
}

function shouldPlayAttentionTone(p: NotifPayload): boolean {
  const ev = (p.event ?? "").toString();
  return (
    p.type === "reminder" ||
    p.type === "meeting" ||
    ev.startsWith("reminder.") ||
    ev.startsWith("meeting.")
  );
}

function playAttentionTone() {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const play = (freq: number, delayMs: number, durationMs: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      osc.connect(gain);
      gain.connect(ctx.destination);
      gain.gain.setValueAtTime(0.0001, ctx.currentTime + delayMs / 1000);
      gain.gain.exponentialRampToValueAtTime(
        0.05,
        ctx.currentTime + delayMs / 1000 + 0.02,
      );
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        ctx.currentTime + (delayMs + durationMs) / 1000,
      );
      osc.start(ctx.currentTime + delayMs / 1000);
      osc.stop(ctx.currentTime + (delayMs + durationMs) / 1000 + 0.02);
    };
    play(784, 0, 180);
    play(988, 220, 240);
    window.setTimeout(() => {
      void ctx.close().catch(() => undefined);
    }, 700);
  } catch {
    /* ignore audio failures */
  }
}

function shouldInvalidateTasks(p: NotifPayload): boolean {
  const ev = (p.event ?? "").toString();
  const taskId = p.meta?.taskId;
  if (ev.startsWith("task_") || ev === "new_comment") return true;
  if (ev === "notification" && taskId) return true;
  return false;
}

/**
 * Subscribes to `/notifications` Socket.IO namespace (same JWT as REST).
 * - In-app badge + last payload (REST inbox + live socket)
 * - Refetches tasks / dashboard when task-related events arrive
 * - Optional OS notifications if user granted permission ({@link requestNotificationPermission})
 */
export function useNotificationInbox() {
  const qc = useQueryClient();
  const pathname = usePathname();
  const { data: portalSession, isSuccess: sessionOk } = usePortalSession();
  const hasUserSession = sessionOk && portalSession?.userRes?.data != null;

  const { data: inbox } = useQuery({
    queryKey: qk.notificationsInbox,
    queryFn: async () => {
      const raw = await apiGet<ApiSuccessEnvelope<NotificationsInboxResponse>>("/api/notifications");
      return unwrapApiData(raw);
    },
    enabled: !!hasUserSession,
    staleTime: 20_000,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  });

  const unread = inbox?.unread ?? 0;

  const [last, setLast] = useState<NotifPayload | null>(null);
  const [notificationsEnabled, setNotificationsEnabledState] = useState(
    readNotificationsEnabled,
  );
  const [socketStatus, setSocketStatus] =
    useState<NotificationSocketStatus>("idle");
  const [socketError, setSocketError] = useState<string | null>(null);
  const [reconnectNonce, setReconnectNonce] = useState(0);
  const socketRef = useRef<Socket | undefined>(undefined);

  const lastDisplay = useMemo((): NotifPayload | null => {
    if (last) return last;
    const row = inbox?.items?.[0];
    if (!row) return null;
    return {
      title: row.title,
      body: row.body,
      event: row.event,
      meta: (row.meta ?? {}) as Record<string, unknown>,
    };
  }, [last, inbox]);

  const clearUnread = useCallback(async () => {
    try {
      await apiPost("/api/notifications/read-all", {});
    } catch {
      /* still refresh local state */
    }
    await qc.invalidateQueries({ queryKey: qk.notificationsInbox });
    await qc.invalidateQueries({ queryKey: ["dashboard"] });
  }, [qc]);

  const setNotificationsEnabled = useCallback((enabled: boolean) => {
    setNotificationsEnabledState(enabled);
    try {
      window.localStorage.setItem(NOTIFICATIONS_ENABLED_KEY, enabled ? "1" : "0");
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event("portal360-notifications-enabled"));
  }, []);

  const reconnect = useCallback(() => {
    setReconnectNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onCustom = () => setNotificationsEnabledState(readNotificationsEnabled());
    window.addEventListener("storage", onCustom);
    window.addEventListener("portal360-notifications-enabled", onCustom);
    return () => {
      window.removeEventListener("storage", onCustom);
      window.removeEventListener("portal360-notifications-enabled", onCustom);
    };
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const updateSocketState = (
      status: NotificationSocketStatus,
      error: string | null,
    ) => {
      window.setTimeout(() => {
        setSocketStatus(status);
        setSocketError(error);
      }, 0);
    };

    const onPayload = (payload: unknown, socketEvent?: string) => {
      if (!readNotificationsEnabled()) return;
      const raw = (payload ?? {}) as AnySocketPayload;
      const rawEvent =
        typeof (raw as NotifPayload).event === "string"
          ? (raw as NotifPayload).event
          : undefined;
      const p: NotifPayload = {
        ...(raw as Record<string, unknown>),
        event: rawEvent?.trim() ? rawEvent : socketEvent,
      };
      const ev = (p.event ?? socketEvent ?? "").toString();
      if (ev === "chat_message" || p.meta?.roomKey) {
        void qc.invalidateQueries({ queryKey: ["chat", "messages"] });
        if (!pathname.startsWith("/communicationcenter")) {
          playChatTone();
        }
      }
      setLast(p);
      void qc.invalidateQueries({ queryKey: qk.notificationsInbox });

      const taskId = typeof p.meta?.taskId === "string" ? p.meta.taskId : undefined;
      if (shouldInvalidateTasks(p)) {
        void qc.invalidateQueries({ queryKey: ["tasks"] });
        void qc.invalidateQueries({ queryKey: qk.tasks() });
        if (taskId) {
          void qc.invalidateQueries({ queryKey: ["tasks", "detail", taskId] });
        }
      }
      void qc.invalidateQueries({ queryKey: portalSessionQueryKey });
      void qc.invalidateQueries({ queryKey: ["dashboard"] });

      if (
        !pathname.startsWith("/communicationcenter") &&
        shouldPlayAttentionTone(p)
      ) {
        playAttentionTone();
      }

      if (Notification.permission === "granted") {
        const t = p.title?.trim();
        if (t) {
          try {
            new Notification(t, {
              body: p.body ?? undefined,
              tag: `portal360-${taskId ?? p.event ?? "general"}`,
            });
          } catch {
            /* ignore */
          }
        }
      }
    };

    if (!notificationsEnabled) {
      socketRef.current?.disconnect();
      socketRef.current = undefined;
      updateSocketState("disconnected", null);
      return;
    }

    const token = window.localStorage.getItem("portal360-access-token");
    if (!token) {
      socketRef.current?.disconnect();
      socketRef.current = undefined;
      updateSocketState("disconnected", "Sign in required for live notifications");
      return;
    }

    socketRef.current?.disconnect();
    socketRef.current = undefined;
    updateSocketState("connecting", null);

    const base = getSocketBaseUrl();
    const socket = io(`${base}/notifications`, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnectionAttempts: 12,
      reconnectionDelay: 1500,
      timeout: 20000,
      path: "/socket.io",
      withCredentials: true,
    });
    socketRef.current = socket;
    const refreshAuth = () => {
      const latest = window.localStorage.getItem("portal360-access-token");
      if (latest) {
        socket.auth = { token: latest };
      }
    };
    socket.io.on("reconnect_attempt", refreshAuth);

    socket.on("connect", () => {
      setSocketStatus("connected");
      setSocketError(null);
      void qc.invalidateQueries({ queryKey: qk.notificationsInbox });
    });
    socket.on("disconnect", () => {
      setSocketStatus("disconnected");
    });
    socket.on("connect_error", (err: Error) => {
      refreshAuth();
      setSocketStatus("error");
      setSocketError(err?.message || "Connection failed");
    });

    const onAnyEvent = (eventName: string, payload: unknown) => {
      if (eventName === "connect" || eventName === "disconnect") return;
      if (eventName === "dashboard:stats_updated") {
        void qc.invalidateQueries({ queryKey: ["dashboard"] });
        void qc.invalidateQueries({ queryKey: ["tasks"] });
        void qc.invalidateQueries({ queryKey: qk.tasks() });
        return;
      }
      onPayload(payload, eventName);
    };

    socket.onAny(onAnyEvent);
    socket.on("dashboard:stats_updated", () => {
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });
      /* Do not bump unread — stats refresh is not a user notification. */
    });

    return () => {
      socket.io.off("reconnect_attempt", refreshAuth);
      socket.offAny(onAnyEvent);
      socket.disconnect();
      socketRef.current = undefined;
    };
  }, [pathname, qc, notificationsEnabled, reconnectNonce]);

  return {
    inbox,
    unread,
    last: lastDisplay,
    clearUnread,
    notificationsEnabled,
    setNotificationsEnabled,
    socketStatus,
    socketError,
    reconnect,
  };
}

/** Call from a button (must be a user gesture) to enable OS-level notifications. */
export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "denied";
  }
  if (Notification.permission === "granted") return "granted";
  return Notification.requestPermission();
}
