"use client";

import { useMemo } from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { CommunicationCenterProView } from "@/components/communication/CommunicationCenterProView";
import {
  derivePortalLabels,
  usePortalSession,
} from "@/hooks/use-portal-session";

export default function CommunicationCenterPage() {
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
          pageKey: "communication",
          pageTitle: "Communication Center",
        }}
      >
        <CommunicationCenterProView />
      </PortalAppShell>
    </OnboardingGate>
  );
}
