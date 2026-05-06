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
 * Intuit redirects here when the QB callback URI is the frontend.
 * We forward code, state, and realmId to the backend callback handler,
 * then redirect back to the Marketplace UI with a success/error banner.
 */
export function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const realmId = url.searchParams.get("realmId");
  const oauthError = url.searchParams.get("error");
  const origin = url.origin;

  if (oauthError) {
    const desc = url.searchParams.get("error_description") ?? oauthError;
    return NextResponse.redirect(
      new URL(
        `/marketplace?connect_result=QUICKBOOKS&result=error&error=${encodeURIComponent(desc)}`,
        origin,
      ),
    );
  }

  if (!code?.trim() || !state?.trim()) {
    return NextResponse.redirect(
      new URL(
        "/marketplace?connect_result=QUICKBOOKS&result=error&error=missing_code_or_state",
        origin,
      ),
    );
  }

  const qs = new URLSearchParams({ code: code.trim(), state: state.trim() });
  if (realmId?.trim()) qs.set("realmId", realmId.trim());

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 35_000);

  return (async () => {
    try {
      const res = await fetch(
        `${backendBaseUrl()}/api/integrations/quickbooks/callback?${qs.toString()}`,
        {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        },
      );

      if (!res.ok) {
        const bodyText = await res.text().catch(() => "");
        throw new Error(
          `QuickBooks callback failed (${res.status})${bodyText ? `: ${bodyText}` : ""}`,
        );
      }

      await res.json().catch(() => undefined);

      return NextResponse.redirect(
        new URL("/marketplace?connect_result=QUICKBOOKS&result=success", origin),
      );
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "quickbooks_callback_failed";
      return NextResponse.redirect(
        new URL(
          `/marketplace?connect_result=QUICKBOOKS&result=error&error=${encodeURIComponent(msg)}`,
          origin,
        ),
      );
    } finally {
      clearTimeout(timeoutId);
    }
  })();
}
