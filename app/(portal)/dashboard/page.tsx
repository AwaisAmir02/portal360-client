"use client";

import dynamic from "next/dynamic";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

const PortalDashboard = dynamic(
  () =>
    import("@/components/dashboard/PortalDashboard").then((m) => ({
      default: m.PortalDashboard,
    })),
  { loading: () => <PortalPageLoader label="Loading dashboard…" />, ssr: false },
);

export default function DashboardPage() {
  return <PortalDashboard />;
}
