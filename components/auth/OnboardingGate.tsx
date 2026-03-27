"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { apiGet } from "@/lib/api-client";

type ClientMeResponse = {
  data?: {
    subscription?: {
      plan?: {
        code?: string;
      };
    };
  };
};

export function OnboardingGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const res = await apiGet<ClientMeResponse>("/api/client/me");
        const planCode = res?.data?.subscription?.plan?.code;
        if (cancelled) return;
        const ok = Boolean(planCode);
        setReady(ok);

        if (!ok) {
          router.replace("/get-started");
        }
      } catch {
        if (!cancelled) router.replace("/sign-in");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [router]);

  if (loading) {
    return (
      <main className="relative min-h-screen bg-background px-6 pt-24">
        <div className="mx-auto max-w-2xl">
          <p className="text-sm text-muted-foreground">Preparing your dashboard…</p>
          <div className="mt-6 h-2 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full w-1/3 animate-pulse bg-primary" />
          </div>
        </div>
      </main>
    );
  }

  if (!ready) return null;

  return <>{children}</>;
}

