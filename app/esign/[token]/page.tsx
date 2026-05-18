"use client";
import { use, useMemo } from "react";
import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { ESignDetailView } from "@/components/esign/ESignDetailView";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

function DetailShell({ id }: { id: string }) {
  const { data } = usePortalSession();
  const { displayName, companyName } = useMemo(() => derivePortalLabels(data), [data]);

  return (
    <OnboardingGate>
      <PortalAppShell displayName={displayName} companyName={companyName}>
        <ESignDetailView id={id} />
      </PortalAppShell>
    </OnboardingGate>
  );
}

export default function ESignDetailPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  return <DetailShell id={token} />;
}
