"use client";

import { useMemo } from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { CrmLegacyQueryRedirect } from "@/components/crm/CrmLegacyQueryRedirect";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

export default function CrmPortalLayout({ children }: { children: React.ReactNode }) {
  const { data } = usePortalSession();
  const { displayName, companyName } = useMemo(() => derivePortalLabels(data), [data]);

  return (
    <OnboardingGate>
      <PortalAppShell
        displayName={displayName}
        companyName={companyName}
        aiContext={{
          pageKey: "crm",
          pageTitle: "CRM",
        }}
      >
        <CrmLegacyQueryRedirect />
        {children}
      </PortalAppShell>
    </OnboardingGate>
  );
}
