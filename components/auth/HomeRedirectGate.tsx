"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { useHasPortalSessionToken, usePortalSession } from "@/hooks/use-portal-session";

/**
 * Redirects authenticated users from the marketing home page to /dashboard.
 * Renders nothing — token checks run only after mount to avoid hydration mismatch.
 */
export function HomeRedirectGate() {
  const router = useRouter();
  const hasToken = useHasPortalSessionToken();
  const { data } = usePortalSession();

  useEffect(() => {
    if (hasToken && data?.userRes?.data) {
      router.replace("/dashboard");
    }
  }, [hasToken, data, router]);

  return null;
}
