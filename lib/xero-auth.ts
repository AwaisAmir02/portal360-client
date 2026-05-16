"use client";

import { apiGet, apiErrorMessage } from "@/lib/api-client";
import { unwrapApiData } from "@/lib/api-envelope";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";

export const XERO_AUTH_ENABLED =
  process.env.NEXT_PUBLIC_ENABLE_XERO_AUTH !== "false" &&
  process.env.NEXT_PUBLIC_ENABLE_XERO_AUTH !== "0";

export type StartXeroAuthOptions = {
  mode: "login" | "signup";
  next?: string | null;
  planId?: string | null;
  clientName?: string | null;
};

function safeInternalPath(raw: string | null | undefined): string | undefined {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return undefined;
  return raw;
}

/**
 * Redirects the browser to Xero for Sign in with Xero (PKCE flow via backend).
 */
export async function startXeroAuth(opts: StartXeroAuthOptions): Promise<void> {
  const params = new URLSearchParams({ mode: opts.mode });
  const next = safeInternalPath(opts.next ?? undefined);
  if (next) params.set("next", next);
  if (opts.planId?.trim()) params.set("planId", opts.planId.trim());
  if (opts.clientName?.trim()) params.set("clientName", opts.clientName.trim());

  const raw = await apiGet<ApiSuccessEnvelope<{ url: string }>>(
    `/api/auth/xero/authorize?${params.toString()}`,
  );
  const data = unwrapApiData(raw);
  if (!data?.url) {
    throw new Error("Xero sign-in URL was not returned");
  }
  window.location.href = data.url;
}

export function xeroAuthErrorMessage(err: unknown): string {
  const msg = apiErrorMessage(err);
  if (/not configured/i.test(msg)) {
    return "Sign in with Xero is not configured on the server.";
  }
  if (/temporarily disabled/i.test(msg)) {
    return "Sign in with Xero will be available soon.";
  }
  return msg;
}
