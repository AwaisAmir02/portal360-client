"use client";
import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { ApprovalsView } from "@/components/approvals/ApprovalsView";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useMemo } from "react";

export default function ApprovalsPage() {
  const { data } = usePortalSession();
  const { displayName, companyName } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );

  return (
    <OnboardingGate>
      <PortalAppShell displayName={displayName} companyName={companyName}>
        <ApprovalsView />
      </PortalAppShell>
    </OnboardingGate>
  );
}