"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { usePortalSession } from "@/hooks/use-portal-session";

/**
 * Redirects authenticated users from the marketing home page to /dashboard.
 * Renders nothing — token checks run only after mount to avoid hydration mismatch.
 */
export function HomeRedirectGate() {
  const router = useRouter();
  const { data } = usePortalSession();

  useEffect(() => {
    if (data?.userRes?.data) {
      router.replace("/dashboard");
    }
  }, [data, router]);

  return null;
}
