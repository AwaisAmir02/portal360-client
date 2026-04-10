"use client";

import * as React from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

export default function MarketplaceLayout({ children }: { children: React.ReactNode }) {
  const { data } = usePortalSession();
  const { displayName, companyName } = React.useMemo(() => derivePortalLabels(data), [data]);

  return (
    <OnboardingGate>
      <PortalAppShell displayName={displayName} companyName={companyName}>
        {children}
      </PortalAppShell>
    </OnboardingGate>
  );
}
