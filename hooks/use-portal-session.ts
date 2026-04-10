"use client";

import { useQuery } from "@tanstack/react-query";

import { apiGet } from "@/lib/api-client";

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
          message: "Client profile unavailable",
          data: undefined,
        } satisfies ApiEnvelope<Record<string, unknown>>);

  return { userRes, clientRes };
}

export function usePortalSession() {
  return useQuery({
    queryKey: portalSessionQueryKey,
    queryFn: fetchPortalSession,
    /** Avoid SSR: `getAccessToken()` is undefined on the server → 401 and cached error → sign-in loop after login. */
    enabled: typeof window !== "undefined",
    staleTime: 60_000,
    gcTime: 300_000,
    retry: 1,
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
    (typeof org.companyName === "string" && org.companyName) ||
    (typeof org.name === "string" && org.name) ||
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

export function hasActivePlan(data: PortalSessionPayload | undefined): boolean {
  const labels = derivePortalLabels(data);
  const hasPlan = Boolean(labels.planLabel);
  const status = labels.subscriptionStatus;
  const validStatus =
    status === "ACTIVE" || status === "TRIALING" || status === "PAST_DUE";
  return hasPlan && validStatus;
}
