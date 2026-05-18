"use client";

import dynamic from "next/dynamic";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

const CommunicationCenterProView = dynamic(
  () =>
    import("@/components/communication/CommunicationCenterProView").then((m) => ({
      default: m.CommunicationCenterProView,
    })),
  { loading: () => <PortalPageLoader label="Loading communication…" />, ssr: false },
);

export default function CommunicationCenterPage() {
  return <CommunicationCenterProView />;
}
