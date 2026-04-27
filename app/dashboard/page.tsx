"use client";

import { useMemo } from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalDashboard } from "@/components/dashboard/PortalDashboard";
import {
  derivePortalLabels,
  usePortalSession,
} from "@/hooks/use-portal-session";

export default function DashboardPage() {
  const { data } = usePortalSession();
  const { displayName, companyName, planLabel } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );

  return (
    <OnboardingGate>
      <PortalDashboard
      
        displayName={displayName}
        companyName={companyName}
        planLabel={planLabel}
      />
    </OnboardingGate>
  );
}
