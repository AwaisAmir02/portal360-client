"use client";

import { useEffect, useMemo } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

/** Legacy URL — forwards to `/crm` (same UI). */
export default function CrmLegacyRouteRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data, isPending } = usePortalSession();
  const { isClientPortalUser } = useMemo(() => derivePortalLabels(data), [data]);

  useEffect(() => {
    if (isPending || !data) return;
    if (isClientPortalUser) {
      router.replace("/dashboard");
      return;
    }
    const q = searchParams.toString();
    router.replace(`/crm${q ? `?${q}` : ""}`);
  }, [isPending, data, isClientPortalUser, router, searchParams]);

  return <PortalPageLoader label="Opening CRM…" />;
}
