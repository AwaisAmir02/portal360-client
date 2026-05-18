"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

const AutomationWorkbench = dynamic(
  () =>
    import("@/components/automation/AutomationWorkbench").then((m) => ({
      default: m.AutomationWorkbench,
    })),
  { loading: () => <PortalPageLoader label="Loading automation…" />, ssr: false },
);

export default function AutomationPage() {
  return (
    <Suspense fallback={<PortalPageLoader label="Loading automation…" />}>
      <div className="automation-page flex h-full min-h-0 w-full overflow-hidden">
        <AutomationWorkbench />
      </div>
    </Suspense>
  );
}
