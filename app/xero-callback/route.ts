import { NextRequest, NextResponse } from "next/server";

/**
 * Xero OAuth redirects here after the user grants/denies access.
 *
 * We forward code + state to the client-side page at /marketplace/xero-oauth
 * so that:
 *   1. CSRF state validation can be done via sessionStorage (client-only API).
 *   2. The PKCE code_verifier stored in sessionStorage["xero_code_verifier"]
 *      by getOAuthAuthorizeUrl() can be read and forwarded to the backend.
 *
 * If the backend manages the PKCE verifier server-side (e.g. Redis keyed by
 * the OAuth state value), the codeVerifier query param is simply ignored.
 */
export function GET(request: NextRequest) {
  const url = request.nextUrl;
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const oauthError = url.searchParams.get("error");
  const origin = url.origin;

  if (oauthError) {
    // Surface Xero's own error immediately — no sessionStorage needed for this path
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

  // Pass code + state to the client-side page for CSRF check and PKCE exchange
  const qs = new URLSearchParams({ code: code.trim(), state: state.trim() });
  return NextResponse.redirect(
    new URL(`/marketplace/xero-oauth?${qs.toString()}`, origin),
  );
}
