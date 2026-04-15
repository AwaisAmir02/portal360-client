"use client";

import { Suspense, useMemo } from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { AutomationWorkbench } from "@/components/automation/AutomationWorkbench";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

function AutomationPageContent() {
  const { data } = usePortalSession();
  const { displayName, companyName } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );

  return (
    <PortalAppShell
      displayName={displayName}
      companyName={companyName}
      hideAssistantButton
      aiContext={{
        pageKey: "automation",
        pageTitle: "AI Automation",
      }}
    >
      <div className="automation-page flex h-full min-h-0 w-full overflow-hidden">
        <AutomationWorkbench />
      </div>
    </PortalAppShell>
  );
}

export default function AutomationPage() {
  return (
    <OnboardingGate>
      <Suspense fallback={<PortalPageLoader label="Loading automation…" />}>
        <AutomationPageContent />
      </Suspense>
    </OnboardingGate>
  );
}
