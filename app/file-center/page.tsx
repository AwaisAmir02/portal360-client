"use client";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { FileCenterView } from "@/components/file-center/FileCenterView";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";
import { useMemo } from "react";

export default function FileCenterPage() {
  const { data } = usePortalSession();
  const { displayName, companyName } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );

  return (
    <OnboardingGate>
      <PortalAppShell displayName={displayName} companyName={companyName}>
        <div className="mx-auto max-w-[1400px] space-y-6 p-3 md:p-6 lg:p-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#6366F1]">
              File Center
            </p>
            <h1 className="mt-1 text-3xl font-black tracking-tight">Shared folders</h1>
            <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
              Tenant-scoped folders from the communication module — same backend as Communication Center.
            </p>
          </div>
          <FileCenterView />
        </div>
      </PortalAppShell>
    </OnboardingGate>
  );
}
