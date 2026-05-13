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
 * MYOB redirects here after OAuth.
 * We forward code, state, and businessId (MYOB Business) to the backend,
 * then redirect to the Marketplace UI for company selection or success.
 */
export function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const businessId = url.searchParams.get("businessId");
  const oauthError = url.searchParams.get("error");
  const origin = url.origin;

  if (oauthError) {
    const desc = url.searchParams.get("error_description") ?? oauthError;
    return NextResponse.redirect(
      new URL(
        `/marketplace?connect_result=MYOB&result=error&error=${encodeURIComponent(desc)}`,
        origin,
      ),
    );
  }

  if (!code?.trim() || !state?.trim()) {
    return NextResponse.redirect(
      new URL(
        "/marketplace?connect_result=MYOB&result=error&error=missing_code_or_state",
        origin,
      ),
    );
  }

  const qs = new URLSearchParams({ code: code.trim(), state: state.trim() });
  if (businessId?.trim()) qs.set("businessId", businessId.trim());

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 35_000);

  return (async () => {
    try {
      const res = await fetch(
        `${backendBaseUrl()}/api/integrations/myob/callback?${qs.toString()}`,
        {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: controller.signal,
        },
      );

      if (!res.ok) {
        const bodyText = await res.text().catch(() => "");
        throw new Error(
          `MYOB callback failed (${res.status})${bodyText ? `: ${bodyText}` : ""}`,
        );
      }

      const payload = await res.json().catch(() => undefined) as {
        companyFiles?: Array<{ Id: string; Name: string; Uri: string }>;
      } | undefined;

      // If multiple company files need selection, redirect to MYOB hub setup page
      if (payload?.companyFiles && payload.companyFiles.length > 1) {
        return NextResponse.redirect(
          new URL(
            "/marketplace?connect_result=MYOB&result=success&needs_company=true",
            origin,
          ),
        );
      }

      return NextResponse.redirect(
        new URL("/marketplace?connect_result=MYOB&result=success", origin),
      );
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : "myob_callback_failed";
      return NextResponse.redirect(
        new URL(
          `/marketplace?connect_result=MYOB&result=error&error=${encodeURIComponent(msg)}`,
          origin,
        ),
      );
    } finally {
      clearTimeout(timeoutId);
    }
  })();
}
