import { NextRequest, NextResponse } from "next/server";

import { DEFAULT_BACKEND_ORIGIN } from "@/lib/backend-default-origin";

function backendBaseUrl() {
  const raw =
    process.env.NEXT_PUBLIC_BACKEND_URL ||
    process.env.BACKEND_URL ||
    DEFAULT_BACKEND_ORIGIN;
  return raw.replace(/\/$/, "");
}

/**
 * Xero redirects here when `XERO_REDIRECT_URI` is e.g. `http://localhost:8080/xero-callback`.
 * We forward to the Nest handler (same-origin `/api/...` → rewrite to backend) so the
 * authorization code is exchanged with the same `redirect_uri` registered in Xero.
 */
export function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");
  const origin = url.origin;

  if (oauthError) {
    const desc = url.searchParams.get("error_description") ?? oauthError;
    return NextResponse.redirect(
      new URL(
        `/marketplace?connect_result=XERO&result=error&error=${encodeURIComponent(desc)}`,
        origin,
      ),
    );
  }

  if (!code?.trim() || !state?.trim()) {
    return NextResponse.redirect(
      new URL(
        "/marketplace?connect_result=XERO&result=error&error=missing_code_or_state",
        origin,
      ),
    );
  }

  // Don’t bounce the user to a JSON API response. Instead, handle the callback
  // here, then redirect back to Marketplace UI so it doesn’t look “stuck”.
  const qs = new URLSearchParams({ code: code.trim(), state: state.trim() });

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 35_000);

  return (async () => {
    try {
      const res = await fetch(
        `${backendBaseUrl()}/api/integrations/xero/callback?${qs.toString()}`,
        {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        },
      );

      if (!res.ok) {
        const bodyText = await res.text().catch(() => "");
        throw new Error(
          `Xero callback failed (${res.status})${
            bodyText ? `: ${bodyText}` : ""
          }`,
        );
      }

      // Success payload: { provider: 'XERO', tenantName: string }
      await res.json().catch(() => undefined);

      return NextResponse.redirect(
        new URL("/marketplace?connect_result=XERO&result=success", origin),
      );
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "xero_callback_failed";
      return NextResponse.redirect(
        new URL(
          `/marketplace?connect_result=XERO&result=error&error=${encodeURIComponent(
            msg,
          )}`,
          origin,
        ),
      );
    } finally {
      clearTimeout(timeoutId);
    }
  })();
}
