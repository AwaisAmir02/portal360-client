"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { apiPost } from "@/lib/api-client";

const SESSION_KEY = "portal360.page-tracker.session-id";

function getSessionId() {
  if (typeof window === "undefined") return "";
  try {
    const existing = window.sessionStorage.getItem(SESSION_KEY);
    if (existing) return existing;
    const next = `pv_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    window.sessionStorage.setItem(SESSION_KEY, next);
    return next;
  } catch {
    return "";
  }
}

function routeKeyFromPath(pathname: string) {
  const clean = pathname.replace(/^\/+|\/+$/g, "");
  return clean.split("/")[0] || "dashboard";
}

export function PortalPageTracker() {
  const pathname = usePathname() ?? "/";
  const searchParams = useSearchParams();
  const lastSentRef = useRef<string>("");

  useEffect(() => {
    const search = searchParams?.toString().trim() ?? "";
    const key = `${pathname}?${search}`;
    if (lastSentRef.current === key) return;
    lastSentRef.current = key;

    const timer = window.setTimeout(() => {
      void apiPost("/api/portal-analytics/page-view", {
        path: key.endsWith("?") ? pathname : key,
        routeKey: routeKeyFromPath(pathname),
        title: document.title,
        referrer: document.referrer || undefined,
        sessionId: getSessionId() || undefined,
      }).catch(() => {
        // Analytics should never interrupt navigation UX.
      });
    }, 250);

    return () => window.clearTimeout(timer);
  }, [pathname, searchParams]);

  return null;
}
