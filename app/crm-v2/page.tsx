"use client";

import { useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { CrmV2Hub } from "@/components/crm-v2/CrmV2Hub";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

export default function CrmV2Page() {
  const router = useRouter();
  const { data, isPending } = usePortalSession();
  const { displayName, companyName, isClientPortalUser } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );

  useEffect(() => {
    if (isPending || !data) return;
    if (isClientPortalUser) {
      router.replace("/dashboard");
    }
  }, [isPending, data, isClientPortalUser, router]);

  if (isClientPortalUser) {
    return (
      <OnboardingGate>
        <PortalAppShell displayName={displayName} companyName={companyName}>
          <PortalPageLoader label="Redirecting…" />
        </PortalAppShell>
      </OnboardingGate>
    );
  }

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
        <CrmV2Hub />
      </PortalAppShell>
    </OnboardingGate>
  );
}
