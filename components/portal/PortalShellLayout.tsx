"use client";

import { useMemo } from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { PortalPageTracker } from "@/components/portal/PortalPageTracker";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

/**
 * Single shell for all authenticated portal routes — avoids remounting sidebar,
 * websockets, and session bootstrap on every tab navigation.
 */
export function PortalShellLayout({ children }: { children: React.ReactNode }) {
  const { data } = usePortalSession();
  const { displayName, companyName } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );

  return (
    <OnboardingGate>
      <PortalPageTracker />
      <PortalAppShell displayName={displayName} companyName={companyName}>
        {children}
      </PortalAppShell>
    </OnboardingGate>
  );
}
