"use client";

import dynamic from "next/dynamic";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

const ApprovalsView = dynamic(
  () =>
    import("@/components/esign/ApprovalsView").then((m) => ({
      default: m.ApprovalsView,
    })),
  { loading: () => <PortalPageLoader label="Loading approvals…" />, ssr: false },
);

export default function ApprovalsPage() {
  return <ApprovalsView />;
}
