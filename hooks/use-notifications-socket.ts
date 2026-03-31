"use client";

import { useQueryClient } from "@tanstack/react-query";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";

import { DEFAULT_BACKEND_ORIGIN } from "@/lib/backend-default-origin";

import { qk } from "@/lib/query-keys";
import { portalSessionQueryKey } from "@/hooks/use-portal-session";

const NOTIFICATIONS_ENABLED_KEY = "portal360.notifications.socketEnabled";

/** Socket.IO must connect to the real backend (Next rewrites do not upgrade WebSockets reliably). */
function socketBaseUrl() {
  const explicit =
    process.env.NEXT_PUBLIC_SOCKET_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  return DEFAULT_BACKEND_ORIGIN;
}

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
  meta?: Record<string, unknown>;
};

function shouldInvalidateTasks(p: NotifPayload): boolean {
  const ev = (p.event ?? "").toString();
  const taskId = p.meta?.taskId;
  if (ev.startsWith("task_") || ev === "new_comment") return true;
  if (ev === "notification" && taskId) return true;
  return false;
}

/**
 * Subscribes to `/notifications` Socket.IO namespace (same JWT as REST).
 * - In-app badge + last payload
 * - Refetches tasks / dashboard when task-related events arrive
 * - Optional OS notifications if user granted permission ({@link requestNotificationPermission})
 */
export function useNotificationInbox() {
  const qc = useQueryClient();
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);
  const [last, setLast] = useState<NotifPayload | null>(null);
  const [notificationsEnabled, setNotificationsEnabledState] = useState(true);
  const [socketStatus, setSocketStatus] =
    useState<NotificationSocketStatus>("idle");
  const [socketError, setSocketError] = useState<string | null>(null);
  const [reconnectNonce, setReconnectNonce] = useState(0);
  const socketRef = useRef<Socket | undefined>(undefined);

  const clearUnread = useCallback(() => setUnread(0), []);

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
    setNotificationsEnabledState(readNotificationsEnabled());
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

    const onPayload = (payload: unknown) => {
      if (!readNotificationsEnabled()) return;
      const p = (payload ?? {}) as NotifPayload;
      setLast(p);
      setUnread((n) => n + 1);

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
      setSocketStatus("disconnected");
      setSocketError(null);
      return;
    }

    const token = window.localStorage.getItem("portal360-access-token");
    if (!token) {
      socketRef.current?.disconnect();
      socketRef.current = undefined;
      setSocketStatus("disconnected");
      setSocketError("Sign in required for live notifications");
      return;
    }

    socketRef.current?.disconnect();
    socketRef.current = undefined;
    setSocketStatus("connecting");
    setSocketError(null);

    const base = socketBaseUrl();
    const socket = io(`${base}/notifications`, {
      auth: { token },
      transports: ["websocket", "polling"],
      reconnectionAttempts: 12,
      reconnectionDelay: 1500,
      timeout: 20000,
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      setSocketStatus("connected");
      setSocketError(null);
    });
    socket.on("disconnect", () => {
      setSocketStatus("disconnected");
    });
    socket.on("connect_error", (err: Error) => {
      setSocketStatus("error");
      setSocketError(err?.message || "Connection failed");
    });

    socket.on("notification", onPayload);
    socket.on("task_assigned", onPayload);
    socket.on("task_updated", onPayload);
    socket.on("task_completed", onPayload);
    socket.on("task_deleted", onPayload);
    socket.on("new_comment", onPayload);
    socket.on("invite_sent", onPayload);
    socket.on("dashboard:stats_updated", () => {
      void qc.invalidateQueries({ queryKey: ["dashboard"] });
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      void qc.invalidateQueries({ queryKey: qk.tasks() });
      /* Do not bump unread — stats refresh is not a user notification. */
    });

    return () => {
      socket.disconnect();
      socketRef.current = undefined;
    };
  }, [pathname, qc, notificationsEnabled, reconnectNonce]);

  return {
    unread,
    last,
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
