"use client";

import { useMemo } from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { TeamManagementView } from "@/components/team/TeamManagementView";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

export default function TeamPage() {
  const { data } = usePortalSession();
  const { displayName, companyName, role } = useMemo(() => derivePortalLabels(data), [data]);
  const canManage = role === "USER";

  return (
    <OnboardingGate>
      <PortalAppShell displayName={displayName} companyName={companyName}>
        <TeamManagementView canManage={canManage} />
      </PortalAppShell>
    </OnboardingGate>
  );
}
