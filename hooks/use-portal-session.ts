"use client";

import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";

import { apiErrorMessage, apiGet } from "@/lib/api-client";
import { hasPortalSessionToken } from "@/lib/portal-logout";

export const portalSessionQueryKey = ["portal", "session"] as const;

type ApiEnvelope<T = unknown> = {
  success?: boolean;
  message?: string;
  data?: T;
};

export type PortalSessionPayload = {
  userRes: ApiEnvelope<Record<string, unknown>>;
  clientRes: ApiEnvelope<Record<string, unknown>>;
};

async function fetchPortalSession(): Promise<PortalSessionPayload> {
  const [userSettled, clientSettled] = await Promise.allSettled([
    apiGet<ApiEnvelope<Record<string, unknown>>>("/api/users/me"),
    apiGet<ApiEnvelope<Record<string, unknown>>>("/api/client/me"),
  ]);

  if (userSettled.status === "rejected") {
    throw userSettled.reason;
  }

  const userRes = userSettled.value;
  const clientRes =
    clientSettled.status === "fulfilled"
      ? clientSettled.value
      : ({
          success: false,
          message: (() => {
            const msg = apiErrorMessage(clientSettled.reason);
            if (/socket hang up|ECONNREFUSED|network error/i.test(msg)) {
              return `${msg} — ensure the API is running on port 8080 (npm run start:dev in portal360-backend) and try again.`;
            }
            return msg;
          })(),
          data: undefined,
        } satisfies ApiEnvelope<Record<string, unknown>>);

  return { userRes, clientRes };
}

function subscribePortalAuthChanged(onStoreChange: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("portal360-auth-changed", onStoreChange);
  return () => window.removeEventListener("portal360-auth-changed", onStoreChange);
}

export function useHasPortalSessionToken() {
  return useSyncExternalStore(
    subscribePortalAuthChanged,
    hasPortalSessionToken,
    () => false,
  );
}

export function usePortalSession(options?: { enabled?: boolean }) {
  const hasToken = useHasPortalSessionToken();
  const probeEnabled = options?.enabled ?? true;

  return useQuery({
    queryKey: portalSessionQueryKey,
    queryFn: fetchPortalSession,
    /** No token → skip API (avoids 401 redirect on marketing home after logout). */
    enabled: typeof window !== "undefined" && probeEnabled && hasToken,
    staleTime: 60_000,
    gcTime: 300_000,
    retry: 2,
    retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
    refetchOnWindowFocus: false,
  });
}

export function derivePortalLabels(data: PortalSessionPayload | undefined) {
  const user = (data?.userRes?.data ?? {}) as Record<string, unknown>;
  const org = (data?.clientRes?.data ?? {}) as Record<string, unknown>;
  const sub = org.subscription as { plan?: { code?: string } } | undefined;
  const subscriptionStatus =
    typeof (org.subscription as { status?: string } | undefined)?.status ===
    "string"
      ? ((org.subscription as { status?: string }).status ?? "")
          .trim()
          .toUpperCase()
      : undefined;
  const planLabel =
    typeof sub?.plan?.code === "string" ? sub.plan.code : undefined;

  const fullName = user.fullName;
  const email = user.email;
  const role =
    typeof user.role === "string"
      ? user.role.trim().toUpperCase()
      : undefined;
  const name =
    (typeof fullName === "string" && fullName.trim()) ||
    (typeof email === "string" && email.split("@")[0]) ||
    "Portal 360";

  const companyName =
    (typeof org.tradingName === "string" && org.tradingName.trim()) ||
    (typeof org.companyName === "string" && org.companyName.trim()) ||
    (typeof org.name === "string" && org.name.trim()) ||
    undefined;

  const emailOut = typeof email === "string" ? email : undefined;

  const memberKind =
    typeof user.memberKind === "string" ? user.memberKind.trim() : undefined;

  const userId = typeof user.id === "string" ? user.id : undefined;

  const companyLogo =
    typeof org.logo === "string" && org.logo.trim()
      ? org.logo.trim()
      : undefined;

  const workspaceOwnerId =
    typeof org.ownerId === "string" ? org.ownerId : undefined;

  const isWorkspaceOwner = Boolean(
    userId && workspaceOwnerId && userId === workspaceOwnerId,
  );

  const isClientPortalUser = memberKind === "CLIENT_PORTAL";

  /** Matches backend: PATCH /api/client and POST /api/client/logo/upload (USER + tenant owner). */
  const canManageWorkspaceBranding =
    role === "USER" && !isClientPortalUser && isWorkspaceOwner;

  return {
    displayName: name,
    companyName,
    companyLogo,
    workspaceOwnerId,
    isWorkspaceOwner,
    canManageWorkspaceBranding,
    planLabel,
    role,
    email: emailOut,
    memberKind,
    userId,
    subscriptionStatus,
    /** External client login (portal access) — not internal staff. */
    isClientPortalUser,
  };
}

/**
 * Workspace may use the app when billing is in good standing.
 * - Requires a successful /api/client/me payload (caller should gate on clientRes.success).
 * - Legacy / inconsistent rows: client exists but subscription is missing → allow (avoid trapping users on get-started).
 * - Plan may appear as plan.code or bare planId if the relation is omitted in a response.
 */
export function hasActivePlan(data: PortalSessionPayload | undefined): boolean {
  if (!data?.clientRes?.success || !data.clientRes.data) {
    return false;
  }
  const org = data.clientRes.data as Record<string, unknown>;
  if (typeof org.id !== "string" || !org.id) {
    return false;
  }

  const sub = org.subscription as Record<string, unknown> | null | undefined;
  if (sub == null) {
    return true;
  }

  const plan = sub.plan as { code?: string } | null | undefined;
  const planId = sub.planId;
  const hasPlan =
    (typeof plan?.code === "string" && plan.code.trim().length > 0) ||
    (typeof planId === "string" && planId.trim().length > 0);

  const statusRaw = sub.status;
  const status =
    typeof statusRaw === "string" ? statusRaw.trim().toUpperCase() : undefined;
  const validStatus =
    status === "ACTIVE" ||
    status === "TRIALING" ||
    status === "PAST_DUE";

  return hasPlan && validStatus;
}

/** Paid plan + Stripe configured server-side but Checkout not completed (`requiresStripeCheckout` on /api/client/me). */
export function canUsePortalWorkspace(data: PortalSessionPayload | undefined): boolean {
  if (!hasActivePlan(data)) {
    return false;
  }
  const org = data!.clientRes.data as Record<string, unknown>;
  if (org.requiresStripeCheckout === true) {
    return false;
  }
  return true;
}
