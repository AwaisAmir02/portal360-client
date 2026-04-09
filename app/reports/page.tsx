"use client";

import { useMemo } from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalReportsView } from "@/components/reports/PortalReportsView";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

export default function ReportsPage() {
  const { data } = usePortalSession();
  const { displayName, companyName } = useMemo(() => derivePortalLabels(data), [data]);

  return (
    <OnboardingGate>
      <PortalAppShell
        displayName={displayName}
        companyName={companyName}
        aiContext={{
          pageKey: "reports",
          pageTitle: "Reports",
        }}
      >
        <PortalReportsView />
      </PortalAppShell>
    </OnboardingGate>
  );
}
