"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";

import { apiGet, storePortalTokens } from "@/lib/api-client";
import { unwrapApiData } from "@/lib/api-envelope";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { portalSessionQueryKey } from "@/hooks/use-portal-session";

type XeroSessionPayload = {
  accessToken: string;
  refreshToken?: string;
  user?: unknown;
  isNewUser?: boolean;
};

function safeInternalPath(raw: string | null): string | null {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return null;
  return raw;
}

export function XeroAuthCallbackClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const result = searchParams.get("result");
    const ticket = searchParams.get("ticket");
    const nextPath = safeInternalPath(searchParams.get("next"));
    const errMsg = searchParams.get("error");

    if (result === "error" || errMsg) {
      setError(
        errMsg
          ? decodeURIComponent(errMsg)
          : "Xero sign-in was cancelled or failed.",
      );
      return;
    }

    if (!ticket?.trim()) {
      setError("Missing sign-in ticket. Please try again from the sign-in page.");
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const raw = await apiGet<ApiSuccessEnvelope<XeroSessionPayload>>(
          `/api/auth/xero/session?ticket=${encodeURIComponent(ticket.trim())}`,
        );
        const data = unwrapApiData(raw);
        if (!data?.accessToken) {
          throw new Error("Sign-in did not return a session.");
        }
        if (cancelled) return;
        storePortalTokens(data.accessToken, data.refreshToken);
        queryClient.removeQueries({ queryKey: portalSessionQueryKey });
        router.replace(nextPath ?? "/dashboard");
      } catch (e: unknown) {
        if (!cancelled) {
          setError(
            e instanceof Error ? e.message : "Could not complete Xero sign-in.",
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [router, searchParams, queryClient]);

  if (error) {
    return (
      <div className="mx-auto max-w-md px-6 py-16 text-center">
        <p className="text-sm font-medium text-destructive">{error}</p>
        <button
          type="button"
          className="mt-6 text-sm font-medium text-[#6366F1] hover:underline"
          onClick={() => router.push("/sign-in")}
        >
          Back to sign in
        </button>
      </div>
    );
  }

  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 px-6">
      <Loader2 className="size-8 animate-spin text-[#6366F1]" aria-hidden />
      <p className="text-sm text-muted-foreground">Completing Xero sign-in…</p>
    </div>
  );
}
