"use client";

import { Suspense, useMemo } from "react";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { NotificationsCenterView } from "@/components/notifications/NotificationsCenterView";
import { derivePortalLabels, usePortalSession } from "@/hooks/use-portal-session";

function NotificationsPageContent() {
  const { data } = usePortalSession();
  const { displayName, companyName } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );

  return (
    <PortalAppShell
      displayName={displayName}
      companyName={companyName}
      aiContext={{
        pageKey: "notifications",
        pageTitle: "Notifications",
      }}
    >
      <NotificationsCenterView />
    </PortalAppShell>
  );
}

export default function NotificationsPage() {
  return (
    <OnboardingGate>
      <Suspense fallback={<PortalPageLoader label="Loading notifications…" />}>
        <NotificationsPageContent />
      </Suspense>
    </OnboardingGate>
  );
}
