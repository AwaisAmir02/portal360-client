"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";
import { useSearchParams } from "next/navigation";

import { PortalPageLoader } from "@/components/common/PortalPageLoader";

const TaskManagementView = dynamic(
  () =>
    import("@/components/tasks/TaskManagementView").then((m) => ({
      default: m.TaskManagementView,
    })),
  { loading: () => <PortalPageLoader label="Loading tasks…" />, ssr: false },
);

function TasksPageContent() {
  const searchParams = useSearchParams();
  const worksheetFromUrl = searchParams.get("worksheet")?.trim() || undefined;
  const qFromUrl = searchParams.get("q")?.trim() || undefined;
  const sectionFromUrl = searchParams.get("section")?.trim() || undefined;

  return (
    <TaskManagementView
      initialWorksheetFilter={worksheetFromUrl}
      initialSearchQuery={qFromUrl}
      initialSection={sectionFromUrl}
      initialPanel={searchParams.get("panel")?.trim() || undefined}
      initialStatusFilter={searchParams.get("status")?.trim() || undefined}
      initialAssignedFilter={searchParams.get("assigned")?.trim() || undefined}
      initialScopeFilter={searchParams.get("scope")?.trim() || undefined}
    />
  );
}

export default function TasksPage() {
  return (
    <Suspense fallback={<PortalPageLoader label="Loading tasks…" />}>
      <TasksPageContent />
    </Suspense>
  );
}
