"use client";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { UserFileCenterView } from "@/components/file-center/UserFileCenterView";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useMemo } from "react";

export default function FileCenterPage() {
  const { data } = usePortalSession();
  const { displayName, companyName, role } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );
  const canEditCompany = role === "USER";

  return (
    <OnboardingGate>
      <PortalAppShell
        displayName={displayName}
        companyName={companyName}
        aiContext={{
          pageKey: "file-center",
          pageTitle: "File Center",
        }}
      >
        <UserFileCenterView canEditCompany={canEditCompany} />
      </PortalAppShell>
    </OnboardingGate>
  );
}
