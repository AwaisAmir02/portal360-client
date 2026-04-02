import { DEFAULT_BACKEND_ORIGIN } from "@/lib/backend-default-origin";

/**
 * Socket.IO must hit the Nest origin directly (Next rewrites do not upgrade WebSockets reliably).
 */
export function getSocketBaseUrl(): string {
  const explicit =
    process.env.NEXT_PUBLIC_SOCKET_URL ||
    process.env.NEXT_PUBLIC_API_BASE_URL ||
    process.env.NEXT_PUBLIC_BACKEND_URL;
  if (explicit) return explicit.replace(/\/$/, "");
  return DEFAULT_BACKEND_ORIGIN;
}
