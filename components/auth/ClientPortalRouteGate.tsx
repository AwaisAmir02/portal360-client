"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

/**
 * Pathname prefixes that are tenant-staff-only. A CLIENT_PORTAL user landing
 * on any of these is redirected back to the dashboard.
 *
 * Mirrors the backend @Roles(UserRole.USER) / assertNotClientPortal checks so
 * the UI does not even render shells for routes the API will reject.
 */
const TENANT_ONLY_PREFIXES = [
  "/approvals",
  "/automation",
  "/reports",
  "/team",
  "/verifime",
  "/pi-intelligence",
];

function isTenantOnlyPath(pathname: string): boolean {
  return TENANT_ONLY_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function ClientPortalRouteGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const { data } = usePortalSession();
  const labels = derivePortalLabels(data);

  useEffect(() => {
    if (!labels.isClientPortalUser) return;
    if (isTenantOnlyPath(pathname)) {
      router.replace("/dashboard");
    }
  }, [labels.isClientPortalUser, pathname, router]);

  if (labels.isClientPortalUser && isTenantOnlyPath(pathname)) {
    return null;
  }

  return <>{children}</>;
}
