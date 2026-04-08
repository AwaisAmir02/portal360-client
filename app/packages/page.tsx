"use client";

import { useMemo } from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PackagesPlansShowcase } from "@/components/packages-plans-showcase";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { PortalHeader } from "@/components/portal-header";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

export default function PackagesPage() {
  const { data, status } = usePortalSession();
  const { displayName, companyName, role, isClientPortalUser } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );
  const inPortal = status === "success" && Boolean(data?.userRes?.data);

  if (status === "pending") {
    return (
      <main className="relative min-h-screen bg-background">
        <PortalHeader />
        <div className="flex min-h-[50vh] items-center justify-center pt-24 text-sm text-muted-foreground">
          Loading…
        </div>
      </main>
    );
  }

  if (!inPortal) {
    return (
      <main className="relative min-h-screen bg-background">
        <PortalHeader />
        <div className="pt-24">
          <PackagesPlansShowcase upgradeMode={false} />
        </div>
      </main>
    );
  }

  return (
    <OnboardingGate>
      <PortalAppShell displayName={displayName} companyName={companyName}>
        <PackagesPlansShowcase
          upgradeMode={role === "USER" && !isClientPortalUser}
          canUpgrade={role === "USER" && !isClientPortalUser}
          billingBrowseOnly={Boolean(isClientPortalUser || role !== "USER")}
        />
      </PortalAppShell>
    </OnboardingGate>
  );
}
