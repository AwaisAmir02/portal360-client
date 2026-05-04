"use client";

import { useMemo } from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { CrmHub } from "@/components/crm/CrmHub";
import {
  derivePortalLabels,
  usePortalSession,
} from "@/hooks/use-portal-session";

export default function CrmPage() {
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
          pageKey: "crm",
          pageTitle: "CRM",
        }}
      >
        <CrmHub />
      </PortalAppShell>
    </OnboardingGate>
  );
}
