"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiPost } from "@/lib/api-client";
import type { ApiSuccessEnvelope } from "@/lib/api-envelope";
import { unwrapApiData } from "@/lib/api-envelope";
import { Loader2 } from "lucide-react";

function XpmCallbackInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = React.useState<string | null>(null);
  const calledRef = React.useRef(false);

  React.useEffect(() => {
    if (calledRef.current) return;
    calledRef.current = true;

    const code = params.get("code");
    const state = params.get("state");
    const storedState = typeof sessionStorage !== "undefined" ? sessionStorage.getItem("xpm_state") : null;
    const codeVerifier = typeof sessionStorage !== "undefined" ? sessionStorage.getItem("xpm_code_verifier") : null;

    if (!code || !state) {
      setError("Missing code or state in callback URL.");
      return;
    }
    if (state !== storedState) {
      setError("State mismatch — possible CSRF. Please try connecting again.");
      return;
    }
    if (!codeVerifier) {
      setError("Code verifier not found. Please try connecting again.");
      return;
    }

    apiPost<ApiSuccessEnvelope<{ connected: boolean }>, { code: string; state: string; codeVerifier: string }>(
      "/api/integrations/xpm/callback",
      { code, state, codeVerifier },
    )
      .then((raw) => {
        unwrapApiData(raw);
        sessionStorage.removeItem("xpm_code_verifier");
        sessionStorage.removeItem("xpm_state");
        router.replace("/marketplace/xpm");
      })
      .catch((e: unknown) => {
        const msg = e instanceof Error ? e.message : "An unexpected error occurred.";
        setError(msg);
      });
  }, [params, router]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center px-4">
        <div className="max-w-sm text-center space-y-4">
          <p className="text-sm font-semibold text-destructive">XPM connection failed</p>
          <p className="text-sm text-muted-foreground">{error}</p>
          <button
            onClick={() => router.replace("/marketplace/xpm")}
            className="text-sm text-primary hover:underline"
          >
            Back to XPM Hub
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
      <Loader2 className="size-4 animate-spin" />
      Connecting Xero Practice Manager…
    </div>
  );
}

export default function XpmCallbackPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          Loading…
        </div>
      }
    >
      <XpmCallbackInner />
    </React.Suspense>
  );
}
