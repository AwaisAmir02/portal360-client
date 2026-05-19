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
 * We forward code + state to the backend via POST (JSON callback),
 * then redirect to the Marketplace UI for company selection or success.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const businessId = url.searchParams.get("businessId");
  const oauthError = url.searchParams.get("error");
  const origin = url.origin;

  // ── MYOB returned an error directly ──────────────────────────────────────
  if (oauthError) {
    const desc = url.searchParams.get("error_description") ?? oauthError;
    return NextResponse.redirect(
      new URL(
        `/marketplace?connect_result=MYOB&result=error&error=${encodeURIComponent(desc)}`,
        origin,
      ),
    );
  }

  // ── Missing code or state ─────────────────────────────────────────────────
  if (!code?.trim() || !state?.trim()) {
    return NextResponse.redirect(
      new URL(
        "/marketplace?connect_result=MYOB&result=error&error=missing_code_or_state",
        origin,
      ),
    );
  }

  // ── Call backend POST /callback — returns JSON, no redirects ─────────────
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 35_000);

  try {
    const body: Record<string, string> = {
      code: code.trim(),
      state: state.trim(),
    };
    if (businessId?.trim()) body.businessId = businessId.trim();

    const res = await fetch(
      `${backendBaseUrl()}/api/integrations/myob/callback`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal,
      },
    );

    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      // Try to parse as JSON error envelope first
      let errMsg = `myob_callback_failed_${res.status}`;
      try {
        const parsed = JSON.parse(bodyText) as { message?: string };
        if (parsed?.message) errMsg = parsed.message;
      } catch {
        if (bodyText) errMsg = bodyText.slice(0, 200);
      }
      return NextResponse.redirect(
        new URL(
          `/marketplace?connect_result=MYOB&result=error&error=${encodeURIComponent(errMsg)}`,
          origin,
        ),
      );
    }

    const payload = (await res.json()) as {
      companyFiles?: Array<{ Id: string; Name: string; Uri: string }>;
    };

    // Multiple company files → let user pick in the marketplace UI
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
}