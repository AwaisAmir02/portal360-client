"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiGet } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { friendlyXeroError } from "@/lib/xero-oauth-errors";
import { Loader2 } from "lucide-react";

/**
 * Client-side Xero OAuth callback processor.
 *
 * PKCE: reads xero_code_verifier from sessionStorage (written by
 *   getOAuthAuthorizeUrl before the redirect). If absent, the backend is
 *   assumed to manage the verifier server-side via Redis/state.
 *
 * CSRF: compares the `state` URL param against sessionStorage["xero_state"]
 *   to guard against cross-site request forgery — matching the XPM pattern.
 */
function XeroOAuthInner() {
  const router = useRouter();
  const params = useSearchParams();
  const calledRef = React.useRef(false);

  React.useEffect(() => {
    if (calledRef.current) return;
    calledRef.current = true;

    const code = params.get("code");
    const state = params.get("state");

    const clearSession = () => {
      if (typeof sessionStorage === "undefined") return;
      sessionStorage.removeItem("xero_code_verifier");
      sessionStorage.removeItem("xero_state");
    };

    const redirectError = (msg: string) => {
      clearSession();
      router.replace(
        `/marketplace?connect_result=XERO&result=error&error=${encodeURIComponent(msg)}`,
      );
    };

    if (!code || !state) {
      redirectError("Connection failed: missing authorization code or state.");
      return;
    }

    // CSRF validation — compare URL state with what was stored before the redirect
    const storedState =
      typeof sessionStorage !== "undefined"
        ? sessionStorage.getItem("xero_state")
        : null;

    if (storedState && state !== storedState) {
      redirectError("Connection failed: security check failed. Please try again.");
      return;
    }

    // Read PKCE verifier — may be null if backend manages PKCE server-side
    const codeVerifier =
      typeof sessionStorage !== "undefined"
        ? (sessionStorage.getItem("xero_code_verifier") ?? undefined)
        : undefined;

    const qs = new URLSearchParams({ code, state });
    if (codeVerifier) qs.set("codeVerifier", codeVerifier);

    apiGet<ApiSuccessEnvelope<{ provider: string; tenantName?: string }>>(
      `/api/integrations/xero/callback?${qs.toString()}`,
    )
      .then((raw) => {
        unwrapApiData(raw);
        clearSession();
        router.replace("/marketplace?connect_result=XERO&result=success");
      })
      .catch((e: unknown) => {
        const msg = friendlyXeroError(e instanceof Error ? e.message : null);
        redirectError(msg);
      });
  }, [params, router]);

  return (
    <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" />
      Connecting Xero…
    </div>
  );
}

export default function XeroOAuthPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading…
        </div>
      }
    >
      <XeroOAuthInner />
    </React.Suspense>
  );
}
