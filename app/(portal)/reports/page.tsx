"use client";

import dynamic from "next/dynamic";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

const PortalReportsView = dynamic(
  () =>
    import("@/components/reports/PortalReportsView").then((m) => ({
      default: m.PortalReportsView,
    })),
  { loading: () => <PortalPageLoader label="Loading reports…" />, ssr: false },
);

export default function ReportsPage() {
  return <PortalReportsView />;
}
