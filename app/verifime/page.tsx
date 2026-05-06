"use client";
import { useMemo } from "react";
import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { VerifimeView } from "@/components/verifime/VerifimeView";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

export default function VerifimePage() {
  const { data } = usePortalSession();
  const { displayName, companyName } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );

  return (
    <OnboardingGate>
      <PortalAppShell displayName={displayName} companyName={companyName}>
        <VerifimeView />
      </PortalAppShell>
    </OnboardingGate>
  );
}
