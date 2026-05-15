"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { usePortalSession } from "@/hooks/use-portal-session";

export function HomeRedirectGate() {
  const router = useRouter();
  const { data, isPending } = usePortalSession();
  const [hasToken] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return Boolean(window.localStorage.getItem("portal360-access-token"));
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (data?.userRes?.data) {
      router.replace("/dashboard");
    }
  }, [data, router]);

  if (hasToken && isPending) {
    return <div className="sr-only">Redirecting to dashboard…</div>;
  }

  return null;
}
