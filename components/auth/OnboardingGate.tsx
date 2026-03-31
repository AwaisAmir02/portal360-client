"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { PortalPageLoader } from "@/components/common/PortalPageLoader";
import {
  hasActivePlan,
  usePortalSession,
} from "@/hooks/use-portal-session";

export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { data, isPending, isError } = usePortalSession();

  useEffect(() => {
    if (isPending || !data) return;
    if (!hasActivePlan(data)) {
      router.replace("/get-started");
    }
  }, [isPending, data, router]);

  useEffect(() => {
    if (isError) {
      router.replace("/sign-in");
    }
  }, [isError, router]);

  if (isPending) {
    return <PortalPageLoader label="Verifying your workspace…" />;
  }

  if (isError) {
    return null;
  }

  if (!data || !hasActivePlan(data)) {
    return null;
  }

  return <>{children}</>;
}
