"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { PortalPageLoader } from "@/components/common/PortalPageLoader";
import {
  hasActivePlan,
  usePortalSession,
} from "@/hooks/use-portal-session";

export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const { data, isPending, isError } = usePortalSession();

  useEffect(() => {
    setMounted(true);
  }, []);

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

  if (!mounted) {
    return null;
  }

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
