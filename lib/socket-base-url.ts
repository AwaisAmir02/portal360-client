import { resolveMainApiOrigin } from "@/lib/portal-domains";

/**
 * Socket.IO must hit the Nest origin directly (Next rewrites do not upgrade WebSockets reliably).
 */
export function getSocketBaseUrl(): string {
  return resolveMainApiOrigin();
}
