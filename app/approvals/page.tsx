"use client";

import { useMemo } from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { ApprovalsView } from "@/components/approvals/ApprovalsView";
import {
  derivePortalLabels,
  usePortalSession,
} from "@/hooks/use-portal-session";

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
