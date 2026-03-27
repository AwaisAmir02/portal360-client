"use client";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalDashboard } from "@/components/dashboard/PortalDashboard";
import { useEffect, useMemo, useState } from "react";
import { apiGet } from "@/lib/api-client";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

export default function DashboardPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userRes, setUserRes] = useState<any | null>(null);
  const [clientRes, setClientRes] = useState<any | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [usersMeRes, clientMeRes] = await Promise.all([
          apiGet<any>("/api/users/me"),
          apiGet<any>("/api/client/me"),
        ]);

        if (cancelled) return;
        setUserRes(usersMeRes);
        setClientRes(clientMeRes);
      } catch (e: any) {
        if (cancelled) return;
        setError(e?.message || "Unable to load dashboard.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, []);

  const { displayName, companyName, planLabel } = useMemo(() => {
    const user = userRes?.data ?? {};
    const org = clientRes?.data ?? {};
    const planCode = clientRes?.data?.subscription?.plan?.code;
    const planName = typeof planCode === "string" ? planCode : undefined;

    const name =
      (typeof user.fullName === "string" && user.fullName.trim()) ||
      (typeof user.email === "string" && user.email.split("@")[0]) ||
      "Portal 360";

    const company =
      (typeof org.companyName === "string" && org.companyName) ||
      (typeof org.name === "string" && org.name) ||
      undefined;

    return {
      displayName: name,
      companyName: company,
      planLabel: planName,
    };
  }, [userRes, clientRes]);

  if (loading) {
    return (
      <OnboardingGate>
        <PortalPageLoader label="Loading your workspace..." />
      </OnboardingGate>
    );
  }

  if (error) {
    return (
      <OnboardingGate>
        <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#F9FAFB] px-6 dark:bg-neutral-950">
          <h1 className="text-xl font-semibold text-foreground dark:text-white">Something went wrong</h1>
          <p className="max-w-md text-center text-sm text-muted-foreground">{error}</p>
        </div>
      </OnboardingGate>
    );
  }

  return (
    <OnboardingGate>
      <PortalDashboard displayName={displayName} companyName={companyName} planLabel={planLabel} />
    </OnboardingGate>
  );
}
