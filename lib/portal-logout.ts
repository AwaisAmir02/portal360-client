"use client";

import type { QueryClient } from "@tanstack/react-query";

import { apiPost, clearPortalTokens } from "@/lib/api-client";
import { portalSessionQueryKey } from "@/hooks/use-portal-session";

export type PortalLogoutOptions = {
  /** Call POST /api/auth/logout (revokes refresh tokens server-side). Default true. */
  callApi?: boolean;
  queryClient?: QueryClient;
  /** Full page navigation clears stale React state (recommended). */
  redirectTo?: string;
  useHardRedirect?: boolean;
};

/** Drop tokens + React Query session cache without navigation (onboarding fresh start). */
export function clearLocalPortalSession(queryClient?: QueryClient): void {
  clearPortalTokens();
  if (queryClient) {
    queryClient.removeQueries({ queryKey: portalSessionQueryKey });
    queryClient.clear();
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("portal360-auth-changed"));
  }
}

/**
 * End the Portal session everywhere: API revoke, localStorage tokens, React Query cache.
 */
export async function performPortalLogout(
  options: PortalLogoutOptions = {},
): Promise<void> {
  const {
    callApi = true,
    queryClient,
    redirectTo = "/get-started",
    useHardRedirect = true,
  } = options;

  if (callApi) {
    try {
      await apiPost("/api/auth/logout", {});
    } catch {
      /* Still clear local session if token expired or offline */
    }
  }

  clearLocalPortalSession(queryClient);

  if (typeof window === "undefined") return;

  if (useHardRedirect) {
    window.location.assign(redirectTo);
  }
}

export function hasPortalAccessToken(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Boolean(window.localStorage.getItem("portal360-access-token"));
  } catch {
    return false;
  }
}

export function hasPortalRefreshToken(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Boolean(window.localStorage.getItem("portal360-refresh-token"));
  } catch {
    return false;
  }
}

/** True when any stored session credential exists (access or refresh). */
export function hasPortalSessionToken(): boolean {
  return hasPortalAccessToken() || hasPortalRefreshToken();
}
