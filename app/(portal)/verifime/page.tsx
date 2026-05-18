"use client";

import dynamic from "next/dynamic";
import { PortalPageLoader } from "@/components/common/PortalPageLoader";

const VerifimeView = dynamic(
  () =>
    import("@/components/verifime/VerifimeView").then((m) => ({
      default: m.VerifimeView,
    })),
  { loading: () => <PortalPageLoader label="Loading Verifime…" />, ssr: false },
);

export default function VerifimePage() {
  return <VerifimeView />;
}
