"use client";

import { io, type Socket } from "socket.io-client";

import { getSocketBaseUrl } from "@/lib/socket-base-url";

let sharedSocket: Socket | null = null;
let refCount = 0;

/**
 * Single `/chat` Socket.IO connection per tab (messages + typing).
 */
export function acquireChatSocket(): Socket | null {
  if (typeof window === "undefined") return null;
  const token = window.localStorage.getItem("portal360-access-token");
  if (!token) return null;

  refCount += 1;

  if (sharedSocket) {
    if (!sharedSocket.connected) {
      sharedSocket.auth = { token };
      sharedSocket.connect();
    }
    return sharedSocket;
  }

  const base = getSocketBaseUrl();
  sharedSocket = io(`${base}/chat`, {
    auth: { token },
    transports: ["websocket", "polling"],
    reconnectionAttempts: 12,
    reconnectionDelay: 1500,
    timeout: 20000,
    path: "/socket.io",
    withCredentials: true,
  });
  const refreshAuth = () => {
    const latest = window.localStorage.getItem("portal360-access-token");
    if (latest) {
      sharedSocket!.auth = { token: latest };
    }
  };
  sharedSocket.io.on("reconnect_attempt", refreshAuth);
  sharedSocket.on("connect_error", refreshAuth);

  return sharedSocket;
}

export function releaseChatSocket(): void {
  refCount = Math.max(0, refCount - 1);
  if (refCount > 0) return;
  try {
    sharedSocket?.disconnect();
  } catch {
    /* ignore */
  }
  sharedSocket = null;
}

export function getChatSocketIfAny(): Socket | null {
  return sharedSocket;
}
