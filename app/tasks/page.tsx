"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";

import { OnboardingGate } from "@/components/auth/OnboardingGate";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";
import { PortalAppShell } from "@/components/portal/PortalAppShell";
import { TaskManagementView } from "@/components/tasks/TaskManagementView";
import {
  derivePortalLabels,
  usePortalSession,
} from "@/hooks/use-portal-session";

function TasksPageContent() {
  const { data } = usePortalSession();
  const { displayName, companyName } = useMemo(
    () => derivePortalLabels(data),
    [data],
  );
  const searchParams = useSearchParams();
  const worksheetFromUrl = searchParams.get("worksheet")?.trim() || undefined;
  const qFromUrl = searchParams.get("q")?.trim() || undefined;
  const sectionFromUrl = searchParams.get("section")?.trim() || undefined;

  return (
    <PortalAppShell
      displayName={displayName}
      companyName={companyName}
      aiContext={{
        pageKey: "tasks",
        pageTitle: sectionFromUrl === "automation" ? "Automation Studio" : "Productivity Centre",
        selectionLabel: worksheetFromUrl ?? qFromUrl,
      }}
    >
      <TaskManagementView
        initialWorksheetFilter={worksheetFromUrl}
        initialSearchQuery={qFromUrl}
        initialSection={sectionFromUrl}
        initialPanel={searchParams.get("panel")?.trim() || undefined}
        initialStatusFilter={searchParams.get("status")?.trim() || undefined}
        initialAssignedFilter={searchParams.get("assigned")?.trim() || undefined}
        initialScopeFilter={searchParams.get("scope")?.trim() || undefined}
      />
    </PortalAppShell>
  );
}

export default function TasksPage() {
  return (
    <OnboardingGate>
      <Suspense fallback={<PortalPageLoader label="Loading tasks…" />}>
        <TasksPageContent />
      </Suspense>
    </OnboardingGate>
  );
}
