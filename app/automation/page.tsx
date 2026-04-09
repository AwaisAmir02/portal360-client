"use client";

import { useMemo } from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { AutomationWorkbench } from "@/components/automation/AutomationWorkbench";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

export default function AutomationPage() {
  const { data } = usePortalSession();
  const { displayName, companyName } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );

  return (
    <OnboardingGate>
      <PortalAppShell
        displayName={displayName}
        companyName={companyName}
        aiContext={{
          pageKey: "automation",
          pageTitle: "Automation Studio",
        }}
      >
        <AutomationWorkbench />
      </PortalAppShell>
    </OnboardingGate>
  );
}
