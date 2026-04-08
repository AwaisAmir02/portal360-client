"use client";

import { Suspense, useMemo } from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { SettingsHub } from "@/components/settings/SettingsHub";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

function SettingsPageContent() {
  const { data } = usePortalSession();
  const { displayName, companyName } = useMemo(() => derivePortalLabels(data), [data]);

  return (
    <PortalAppShell
      displayName={displayName}
      companyName={companyName}
      aiContext={{
        pageKey: "settings",
        pageTitle: "Settings",
      }}
    >
      <SettingsHub />
    </PortalAppShell>
  );
}

export default function SettingsPage() {
  return (
    <OnboardingGate>
      <Suspense fallback={<PortalPageLoader label="Loading settings…" />}>
        <SettingsPageContent />
      </Suspense>
    </OnboardingGate>
  );
}
